/**
 * Multi-page scanning.
 *
 * Fixes carried here:
 *  - The readiness probe sent `{action:'ping'}`, which no listener handled, so
 *    every URL burned 20 retries and then threw "Content script failed to
 *    initialize". Readiness is now established by injecting the script.
 *  - The page-load wait had no timeout and missed tabs that were already
 *    complete, so it could hang forever.
 *  - Failed pages were saved with `viewports: []` and rendered as clean pages.
 *  - Results were not scoped to a run, and `clearResults()` on entry destroyed
 *    the previous crawl's data.
 *  - The user's window was resized and never restored.
 */

import { savePageResult, getAllResults, pruneOldRuns } from '../utils/scanStorage.js';
import { ensureContentScript } from '../background/inject.js';
import { renderMultiPageReport } from './reportTemplate.js';

const VIEWPORTS = [
    { name: 'Mobile', width: 375, height: 667 },
    { name: 'Tablet', width: 768, height: 1024 },
    { name: 'Desktop', width: 1440, height: 900 },
];

const PAGE_LOAD_TIMEOUT_MS = 30_000;
const SCAN_TIMEOUT_MS = 60_000;
const REFLOW_DELAY_MS = 400;

/** Live progress, readable by the popup while a crawl runs. */
let progress = null;
let cancelRequested = false;
let activeRunId = null;

export function getScanProgress() {
    return progress
        ? { ...progress, running: true }
        : { running: false };
}

/** Ask the crawl to stop after the current page. */
export function cancelScan() {
    if (!progress) return { running: false, cancelled: false };
    cancelRequested = true;
    return { running: true, cancelled: true };
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reject if `promise` does not settle in time, so nothing waits forever. */
function withTimeout(promise, ms, message) {
    let timer;
    return Promise.race([
        promise.finally(() => clearTimeout(timer)),
        new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(message)), ms);
        }),
    ]);
}

/**
 * Wait for a tab to finish loading.
 *
 * Checks the current status *before* attaching a listener — if the tab is
 * already 'complete' the event will never fire again — and always removes the
 * listener and gives up after a timeout.
 *
 * @param {number} tabId
 * @returns {Promise<void>}
 */
async function waitForTabLoad(tabId) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === 'complete') return;

    let listener;
    try {
        await withTimeout(
            new Promise((resolve) => {
                listener = (updatedId, changeInfo) => {
                    if (updatedId === tabId && changeInfo.status === 'complete') resolve();
                };
                chrome.tabs.onUpdated.addListener(listener);
            }),
            PAGE_LOAD_TIMEOUT_MS,
            `Page did not finish loading within ${PAGE_LOAD_TIMEOUT_MS / 1000}s.`
        );
    } finally {
        if (listener) chrome.tabs.onUpdated.removeListener(listener);
    }
}

/**
 * Make sure the audit script is running in a tab.
 *
 * Delegates to the shared injector. This function previously inlined its own
 * copy of the injection logic and passed the *source* path
 * `src/content/index.jsx`, which Chrome refuses to load — so every page in
 * every crawl failed with "content scripts can only be loaded from supported
 * JavaScript files".
 *
 * @param {number} tabId
 */
async function prepareTab(tabId) {
    const result = await ensureContentScript(tabId);
    if (!result.ok) throw new Error(result.error);
}

/** Normalise and validate a user-entered URL. */
export function normaliseUrl(input) {
    const raw = String(input || '').trim();
    if (!raw) return { ok: false, reason: 'Empty URL.' };

    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;

    let url;
    try {
        url = new URL(withScheme);
    } catch {
        return { ok: false, reason: `"${raw}" is not a valid URL.` };
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return { ok: false, reason: `Only http and https URLs can be scanned (got "${url.protocol}").` };
    }

    return { ok: true, url: url.toString() };
}

/**
 * Scan a list of URLs across three viewports.
 *
 * @param {string[]} urls
 * @param {Object} [options]
 * @param {boolean} [options.includeScreenshots=false]
 * @param {boolean} [options.runAI=true]
 * @param {Object} [options.wcag] - Scan configuration passed to each page
 * @returns {Promise<{runId: string, scanned: number, errors: Array, cancelled: boolean, invalid: Array}>}
 */
export async function scanMultiplePages(urls, options = {}) {
    if (progress) {
        return {
            runId: activeRunId,
            scanned: 0,
            errors: [{ url: null, error: 'A scan is already running. Wait for it to finish or cancel it.' }],
            cancelled: false,
            invalid: [],
        };
    }

    const { includeScreenshots = false, runAI = true, wcag = null } = options;

    // Validate up front, so a malformed URL is reported rather than crashing
    // report generation later on `new URL(result.url)`.
    const valid = [];
    const invalid = [];
    for (const input of Array.isArray(urls) ? urls : []) {
        const check = normaliseUrl(input);
        if (check.ok) valid.push(check.url);
        else invalid.push({ url: String(input || ''), error: check.reason });
    }

    // De-duplicate while preserving order.
    const targets = Array.from(new Set(valid));

    if (targets.length === 0) {
        return { runId: null, scanned: 0, errors: [], cancelled: false, invalid };
    }

    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    activeRunId = runId;
    cancelRequested = false;
    progress = { runId, total: targets.length, completed: 0, currentUrl: null, phase: 'starting' };

    // A keepalive alarm: the MV3 service worker is terminated when idle, and a
    // crawl spends most of its time awaiting page loads and model responses.
    // This does not make the worker immortal, but it removes the routine
    // 30-second idle kill. Moving orchestration to an offscreen document is the
    // durable fix and is tracked separately.
    const keepAlive = startKeepAlive();

    let scanned = 0;
    const errors = [];
    let originalWindow = null;

    try {
        for (const url of targets) {
            if (cancelRequested) break;

            progress.currentUrl = url;
            progress.phase = 'opening';

            let tabId = null;
            const pageResult = {
                runId,
                url,
                timestamp: new Date().toISOString(),
                viewports: [],
                keyboardResults: null,
                aiInsights: null,
                metrics: null,
                error: null,
                warnings: [],
            };

            try {
                // Open in the background so the crawl does not steal focus for
                // its whole duration.
                const tab = await chrome.tabs.create({ url, active: false });
                tabId = tab.id;

                if (originalWindow === null) {
                    const win = await chrome.windows.get(tab.windowId);
                    originalWindow = { id: win.id, width: win.width, height: win.height, state: win.state };
                }

                progress.phase = 'loading';
                await waitForTabLoad(tabId);
                await prepareTab(tabId);

                for (const viewport of VIEWPORTS) {
                    if (cancelRequested) break;
                    progress.phase = `scanning ${viewport.name}`;

                    const applied = await applyViewport(tab.windowId, viewport);
                    if (applied.clamped) {
                        pageResult.warnings.push(
                            `${viewport.name}: the window could not be sized to ${viewport.width}px (the OS clamped it to ${applied.actual.width}px), so this is an approximation.`
                        );
                    }
                    await delay(REFLOW_DELAY_MS);

                    try {
                        const response = await withTimeout(
                            chrome.tabs.sendMessage(tabId, {
                                action: 'run_scan',
                                includeScreenshots,
                                wcag,
                            }),
                            SCAN_TIMEOUT_MS,
                            `${viewport.name} scan timed out.`
                        );

                        if (response?.error) {
                            pageResult.warnings.push(`${viewport.name}: ${response.error}`);
                            continue;
                        }

                        pageResult.viewports.push({
                            name: viewport.name,
                            dimensions: `${viewport.width}x${viewport.height}`,
                            actualViewport: response?.environment?.viewport || null,
                            issues: response?.issues || [],
                            coverage: response?.coverage || null,
                            environment: response?.environment || null,
                        });

                        if (viewport.name === 'Desktop') pageResult.metrics = response?.metrics || null;
                    } catch (error) {
                        pageResult.warnings.push(`${viewport.name}: ${error.message}`);
                    }
                }

                // A page where no viewport produced a result is a failure, not
                // a clean page.
                if (pageResult.viewports.length === 0) {
                    throw new Error(
                        pageResult.warnings.length
                            ? `No viewport completed. ${pageResult.warnings.join(' ')}`
                            : 'No viewport completed.'
                    );
                }

                await applyViewport(tab.windowId, VIEWPORTS[VIEWPORTS.length - 1]);
                await delay(REFLOW_DELAY_MS);

                progress.phase = 'keyboard test';
                try {
                    const kb = await withTimeout(
                        chrome.tabs.sendMessage(tabId, { action: 'run_keyboard_test' }),
                        SCAN_TIMEOUT_MS,
                        'Keyboard test timed out.'
                    );
                    if (kb?.error) pageResult.warnings.push(`Keyboard test: ${kb.error}`);
                    else pageResult.keyboardResults = kb?.results || null;
                } catch (error) {
                    pageResult.warnings.push(`Keyboard test: ${error.message}`);
                }

                if (runAI) {
                    progress.phase = 'AI analysis';
                    try {
                        // De-duplicate across viewports before sending: the same
                        // rule usually fires at every width.
                        const merged = mergeViewportIssues(pageResult.viewports);
                        const ai = await withTimeout(
                            chrome.tabs.sendMessage(tabId, {
                                action: 'run_ai_analysis',
                                issues: merged,
                                keyboardResults: pageResult.keyboardResults,
                            }),
                            SCAN_TIMEOUT_MS,
                            'AI analysis timed out.'
                        );
                        if (ai?.insights?.error) pageResult.warnings.push(`AI analysis: ${ai.insights.error}`);
                        else pageResult.aiInsights = ai?.insights || null;
                    } catch (error) {
                        pageResult.warnings.push(`AI analysis: ${error.message}`);
                    }
                }

                await savePageResult(pageResult);
                scanned++;
            } catch (error) {
                pageResult.error = error?.message || String(error);
                errors.push({ url, error: pageResult.error });
                // Saved with its error set, so the report renders it as failed.
                try { await savePageResult(pageResult); } catch { /* storage failure */ }
            } finally {
                if (tabId !== null) {
                    try { await chrome.tabs.remove(tabId); } catch { /* already closed */ }
                }
                progress.completed++;
            }
        }
    } finally {
        // Put the user's window back the way they left it.
        if (originalWindow) {
            try {
                await chrome.windows.update(originalWindow.id, {
                    width: originalWindow.width,
                    height: originalWindow.height,
                });
            } catch { /* window closed */ }
        }
        stopKeepAlive(keepAlive);
        try { await pruneOldRuns(3); } catch { /* non-fatal */ }
        progress = null;
    }

    return {
        runId,
        scanned,
        errors,
        invalid,
        cancelled: cancelRequested,
        requested: targets.length,
    };
}

/** Resize and report whether the OS clamped the request. */
async function applyViewport(windowId, viewport) {
    try {
        await chrome.windows.update(windowId, {
            width: viewport.width,
            height: viewport.height,
            state: 'normal',
        });
        const updated = await chrome.windows.get(windowId);
        return {
            actual: { width: updated.width, height: updated.height },
            clamped: updated.width !== viewport.width,
        };
    } catch {
        return { actual: { width: null, height: null }, clamped: false };
    }
}

/** One issue per rule across all viewports, with the widest node set. */
function mergeViewportIssues(viewports) {
    const byId = new Map();
    for (const viewport of viewports) {
        for (const issue of viewport.issues || []) {
            const existing = byId.get(issue.id);
            if (!existing || (issue.nodes?.length || 0) > (existing.nodes?.length || 0)) {
                byId.set(issue.id, issue);
            }
        }
    }
    return Array.from(byId.values());
}

/** Periodic no-op that keeps the service worker from idling out mid-crawl. */
function startKeepAlive() {
    if (typeof chrome === 'undefined' || !chrome.alarms) return null;
    const name = 'accessisense-crawl-keepalive';
    chrome.alarms.create(name, { periodInMinutes: 0.4 });
    const listener = () => { /* waking the worker is the entire point */ };
    chrome.alarms.onAlarm.addListener(listener);
    return { name, listener };
}

function stopKeepAlive(handle) {
    if (!handle) return;
    try {
        chrome.alarms.clear(handle.name);
        chrome.alarms.onAlarm.removeListener(handle.listener);
    } catch { /* ignore */ }
}

/**
 * Build the consolidated HTML report for a run.
 * @param {string} [runId] - Defaults to every stored result
 * @returns {Promise<string>}
 */
export async function generateMultiPageReport(runId) {
    const results = await getAllResults(runId ?? activeRunId ?? undefined);
    return renderMultiPageReport(results);
}

export { mergeViewportIssues };
