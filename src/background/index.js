/**
 * Service worker: one message router, one listener.
 *
 * Previously two `chrome.runtime.onMessage` listeners were registered — one in
 * this file and one in unifiedAIService.js. ES module imports are hoisted, so
 * the AI service's listener registered first, and it answered every action it
 * did not own with `{error: "Unknown action: ..."}`. Chrome delivers only the
 * first response, so the popup's multi-page scan always reported failure while
 * the scan ran on regardless — and `setScanning(false)` fired immediately,
 * letting the user queue overlapping scans over shared storage.
 *
 * Now: a single listener, an explicit handler table, and an unknown action
 * returns `false` without responding so another context can answer it.
 */

import {
    getExplanationAndFix,
    getAltTextSuggestion,
    analyzePageAccessibility,
    setApiKey,
    setProviderPreference,
    getProviderStatus,
} from './aiService.js';
import { saveTextFile, buildFilename } from './download.js';
import { ensureContentScript } from './inject.js';
import { scanMultiplePages, generateMultiPageReport, getScanProgress, cancelScan } from '../components/MultiPageScanner.js';

console.log('AccessiSense service worker ready');

/**
 * Handlers, keyed by action. Each receives (request, sender) and returns the
 * response, or a promise of it.
 */
const handlers = {
    // ---------- AI ----------
    analyze_issue: ({ issue, html }) => {
        if (!issue || !html) return { error: 'An issue and its HTML context are both required.' };
        return getExplanationAndFix(issue, html);
    },

    generate_alt_text: ({ imageBase64 }) => {
        if (!imageBase64) return { error: 'Image data is required.' };
        return getAltTextSuggestion(imageBase64);
    },

    analyze_page: ({ violations, pageContext, keyboardResults }) => {
        if (!violations || !pageContext) return { error: 'Findings and page context are both required.' };
        return analyzePageAccessibility(violations, pageContext, keyboardResults);
    },

    // ---------- Settings ----------
    set_api_key: ({ provider, apiKey }) => setApiKey(provider, apiKey),
    set_ai_provider: ({ provider }) => setProviderPreference(provider),
    get_provider_status: () => getProviderStatus(),

    // ---------- Screenshots ----------
    capture_screenshot: async ({ rect, devicePixelRatio }, sender) => {
        if (!sender?.tab?.id) return { error: 'No tab is available to capture.' };
        try {
            const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' });
            // The caller passes the element's bounding box; return it alongside
            // the capture so the content script can crop precisely. The old
            // handler accepted `rect` and ignored it, sending the whole visible
            // tab to the vision model — which then described the page, not the
            // element.
            return { imageBase64: dataUrl, rect: rect || null, devicePixelRatio: devicePixelRatio || 1 };
        } catch (error) {
            return { error: `Could not capture the tab: ${error.message}` };
        }
    },

    // ---------- Exports ----------
    download_file: async ({ content, filename, mimeType }) => {
        return saveTextFile({
            content,
            filename: filename || buildFilename('accessisense-export', 'html'),
            mimeType: mimeType || 'text/html',
        });
    },

    // ---------- Multi-page scanning ----------
    scan_multiple_pages: async ({ urls, options }) => {
        const summary = await scanMultiplePages(urls, options);

        // Generate and download the report even when some pages failed — the
        // report now renders failures explicitly rather than showing failed
        // pages as clean.
        let download = { success: false, error: 'No pages were scanned.' };
        if (summary.scanned > 0 || summary.errors.length > 0) {
            try {
                const html = await generateMultiPageReport();
                download = await saveTextFile({
                    content: html,
                    filename: buildFilename('accessisense-audit', 'html'),
                    mimeType: 'text/html',
                });
            } catch (error) {
                download = { success: false, error: `Report generation failed: ${error.message}` };
            }
        }

        return {
            // Honest: succeeded means every requested page was scanned.
            success: summary.errors.length === 0 && summary.scanned > 0,
            partial: summary.scanned > 0 && summary.errors.length > 0,
            summary,
            download,
        };
    },

    scan_progress: () => getScanProgress(),
    cancel_scan: () => cancelScan(),

    // ---------- Window control ----------
    resize_window: async ({ width, height }, sender) => {
        try {
            // Resize the window the request came from, not "the current window",
            // which is ambiguous in a service worker.
            const windowId = sender?.tab?.windowId ?? (await chrome.windows.getCurrent()).id;
            const current = await chrome.windows.get(windowId);
            await chrome.windows.update(windowId, { width, height, state: 'normal' });
            const updated = await chrome.windows.get(windowId);
            return {
                success: true,
                // Report what actually happened: the OS enforces a minimum
                // window width, so a request for 375px does not produce a
                // 375px viewport.
                requested: { width, height },
                actual: { width: updated.width, height: updated.height },
                previous: { width: current.width, height: current.height },
                clamped: updated.width !== width || updated.height !== height,
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    restore_window: async ({ width, height }, sender) => {
        try {
            const windowId = sender?.tab?.windowId ?? (await chrome.windows.getCurrent()).id;
            await chrome.windows.update(windowId, { width, height, state: 'normal' });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (!request || typeof request !== 'object' || typeof request.action !== 'string') {
        return false;
    }

    const handler = handlers[request.action];
    // Not ours. Return false without responding, so a listener in another
    // context (the content script) can answer instead.
    if (!handler) return false;

    Promise.resolve()
        .then(() => handler(request, sender))
        .then((response) => sendResponse(response ?? { success: true }))
        .catch((error) => {
            console.error(`AccessiSense: handler "${request.action}" threw`, error);
            sendResponse({ error: error?.message || 'The request failed.' });
        });

    return true; // async response
});

/**
 * Toolbar keyboard shortcut. The manifest declares a `commands` entry, so the
 * panel can be opened without a pointer.
 */
if (chrome.commands?.onCommand) {
    chrome.commands.onCommand.addListener(async (command) => {
        if (command !== 'toggle-panel') return;
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id) await ensureContentScript(tab.id);
            if (tab?.id) await chrome.tabs.sendMessage(tab.id, { action: 'toggle_sidebar' });
        } catch (error) {
            console.warn('AccessiSense: could not toggle the panel', error);
        }
    });
}

handlers.ensure_content_script = async ({ tabId }, sender) => {
    const id = tabId ?? sender?.tab?.id;
    if (!id) return { ok: false, error: 'No tab id was supplied.' };
    return ensureContentScript(id);
};
