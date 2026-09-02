/**
 * Panel shell: state, messaging and layout.
 *
 * Was 1,939 lines holding 25 pieces of state, four panes, two modals and every
 * handler in the product. The panes now live in ./panels and the accessible
 * primitives in ../ui, so a fix to dialog focus management or label wiring
 * happens once rather than in 39 inline places.
 *
 * Behavioural fixes here:
 *  - a `ping` handler, without which multi-page scanning could not start
 *  - the launcher button is visible whenever the script is loaded, instead of
 *    being gated behind a state it could never reach
 *  - the panel toggles open and closed
 *  - Escape closes dialogs, and focus is managed and restored
 *  - every state change is announced
 *  - the panel is resizable
 *  - element markup is redacted before it is sent to a model
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { runScan } from './Scanner';
import { highlightIssues, clearHighlights, revealElement } from './Highlighter';
import { captureNodeScreenshot } from './ScreenshotService';
import { generateReport, exportJson, exportCSV } from '../components/ReportGenerator';
import { runKeyboardTest } from './KeyboardTester.js';
import { ScreenReaderSimulator } from './ScreenReaderSimulator';
import { saveScanToHistory, getScanHistory, clearScanHistory } from '../utils/storage';
import { redactElementHtml } from '../background/ai/redact.js';
import {
    WCAG_LEVELS,
    WCAG_VERSIONS,
    WCAG_LEVEL_INFO,
    WCAG_VERSION_INFO,
} from '../utils/wcagConfig.js';

import {
    Announcer,
    useAnnouncer,
    Toasts,
    useToasts,
    Tabs,
    TabPanel,
    Button,
    IconButton,
    Toggle,
    Disclosure,
} from '../ui/primitives.jsx';
import IssuesPanel from './panels/IssuesPanel.jsx';
import SimulationPanel from './panels/SimulationPanel.jsx';
import ViewportPanel from './panels/ViewportPanel.jsx';
import HistoryPanel from './panels/HistoryPanel.jsx';
import IssueDialog, { AltTextDialog, BatchDialog } from './panels/IssueDialog.jsx';
import Fab, { clampPosition, defaultPosition } from './panels/Fab.jsx';

const TABS = [
    { id: 'issues', label: 'Findings', icon: '☰' },
    { id: 'keyboard', label: 'Keyboard', icon: '⌨' },
    { id: 'simulate', label: 'Simulate', icon: '◐' },
    { id: 'history', label: 'History', icon: '◷' },
];

const DEFAULT_WIDTH = 420;
const BATCH_WARN_THRESHOLD = 8;

export default function Sidebar({ registerControls }) {
    const [isOpen, setIsOpen] = useState(false);
    // Dismissed hides the whole overlay for this page. The panel's own close
    // button only returns you to the launcher; there was previously no way out
    // of the launcher at all.
    const [dismissed, setDismissed] = useState(false);
    const [fabPosition, setFabPosition] = useState(() =>
        defaultPosition({ width: window.innerWidth, height: window.innerHeight })
    );
    const [width, setWidth] = useState(DEFAULT_WIDTH);
    const [tab, setTab] = useState('issues');

    const [issues, setIssues] = useState([]);
    const [metrics, setMetrics] = useState(null);
    const [coverage, setCoverage] = useState(null);
    const [scanError, setScanError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [stale, setStale] = useState(false);
    const [hasScanned, setHasScanned] = useState(false);

    const [highlightsOn, setHighlightsOn] = useState(true);
    const [screenshots, setScreenshots] = useState({});

    const [wcagLevels, setWcagLevels] = useState(['wcag-aa']);
    const [wcagVersion, setWcagVersion] = useState('2.1');
    const [bestPractices, setBestPractices] = useState(true);

    const [keyboardResults, setKeyboardResults] = useState(null);
    const [keyboardLoading, setKeyboardLoading] = useState(false);

    const [aiInsights, setAiInsights] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);

    const [activeSim, setActiveSim] = useState(null);
    const [screenReaderOn, setScreenReaderOn] = useState(false);

    const [history, setHistory] = useState([]);
    const [resizeResult, setResizeResult] = useState(null);
    const [originalSize, setOriginalSize] = useState(null);

    const [dialogIssue, setDialogIssue] = useState(null);
    const [dialogResponse, setDialogResponse] = useState(null);
    const [dialogLoading, setDialogLoading] = useState(false);
    const [dialogKind, setDialogKind] = useState(null); // 'explain' | 'alt'

    const [batchStatus, setBatchStatus] = useState(null);
    const [batchResults, setBatchResults] = useState(null);
    const batchCancelRef = useRef(false);

    const [undoStack, setUndoStack] = useState([]);

    const { status, alert, announce, announceError } = useAnnouncer();
    const { toasts, push, dismiss } = useToasts();

    const simulator = useMemo(() => new ScreenReaderSimulator(), []);
    const scanConfig = useMemo(
        () => ({ levels: wcagLevels, version: wcagVersion, includeBestPractices: bestPractices }),
        [wcagLevels, wcagVersion, bestPractices]
    );

    const activeLevel = wcagLevels.includes('wcag-aaa') ? 'AAA' : wcagLevels.includes('wcag-aa') ? 'AA' : 'A';

    // ---------- SVG filters for the vision simulator ----------
    useEffect(() => {
        if (document.getElementById('accessisense-filters')) return undefined;
        const holder = document.createElement('div');
        holder.id = 'accessisense-filters';
        holder.setAttribute('aria-hidden', 'true');
        holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        holder.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg"><defs>
                <filter id="as-protanopia"><feColorMatrix type="matrix" values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"/></filter>
                <filter id="as-deuteranopia"><feColorMatrix type="matrix" values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0"/></filter>
                <filter id="as-tritanopia"><feColorMatrix type="matrix" values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0"/></filter>
                <filter id="as-achromatopsia"><feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0"/></filter>
                <filter id="as-cataract"><feGaussianBlur stdDeviation="2.2"/><feComponentTransfer><feFuncA type="linear" slope="0.85"/></feComponentTransfer></filter>
            </defs></svg>`;
        document.documentElement.appendChild(holder);
        return () => holder.remove();
    }, []);

    // Filter <body>, never <html>: the panel root is a sibling of body, so the
    // simulation no longer distorts the extension's own interface.
    useEffect(() => {
        const body = document.body;
        if (!body) return undefined;
        const previous = body.style.filter;

        if (activeSim === 'blur') body.style.filter = 'blur(2.5px)';
        else if (activeSim) body.style.filter = `url(#as-${activeSim})`;
        else body.style.filter = previous === '' ? '' : '';

        return () => { body.style.filter = ''; };
    }, [activeSim]);

    // ---------- Screen-reader hover preview ----------
    useEffect(() => {
        if (!screenReaderOn) {
            simulator.cancel();
            return undefined;
        }
        const onOver = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            simulator.speakElement(target);
        };
        document.addEventListener('mouseover', onOver, { passive: true });
        return () => {
            document.removeEventListener('mouseover', onOver);
            simulator.cancel();
        };
    }, [screenReaderOn, simulator]);

    // ---------- Stored preferences ----------
    useEffect(() => {
        if (!chrome?.storage?.local) return;
        chrome.storage.local.get(['wcagPreferences', 'panelWidth', 'fabPosition'], (stored) => {
            const prefs = stored.wcagPreferences;
            if (prefs) {
                setWcagLevels(prefs.levels?.length ? prefs.levels : ['wcag-aa']);
                setWcagVersion(prefs.version || '2.1');
                setBestPractices(prefs.includeBestPractices ?? true);
            }
            if (stored.panelWidth) setWidth(stored.panelWidth);
            if (stored.fabPosition) {
                // Clamp on restore: the window may be a different size than it
                // was when the position was saved.
                setFabPosition(clampPosition(stored.fabPosition, {
                    width: window.innerWidth,
                    height: window.innerHeight,
                }));
            }
        });
    }, []);

    const persistPrefs = useCallback((levels, version, practices) => {
        chrome?.storage?.local?.set({
            wcagPreferences: { levels, version, includeBestPractices: practices },
        });
    }, []);

    useEffect(() => { getScanHistory().then(setHistory); }, []);

    // ---------- AI analysis ----------
    const runAIAnalysis = useCallback(async (found) => {
        setAiLoading(true);
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'analyze_page',
                violations: found,
                pageContext: { url: window.location.href, title: document.title, metrics },
                keyboardResults,
            });
            if (response?.error) {
                setAiInsights(null);
                push(`AI commentary unavailable: ${response.error}`, 'info');
            } else {
                setAiInsights(response);
            }
        } catch {
            setAiInsights(null);
        }
        setAiLoading(false);
    }, [metrics, keyboardResults, push]);

    // ---------- Scanning ----------
    const handleScan = useCallback(async (options = {}) => {
        setLoading(true);
        setScanError(null);
        setStale(false);
        clearHighlights({ immediate: true });
        announce('Scanning the page.');

        const result = await runScan(scanConfig);

        setLoading(false);
        setHasScanned(true);

        if (result.error) {
            setScanError(result.error);
            setIssues([]);
            announceError(`The scan failed: ${result.error}`);
            return result;
        }

        const found = result.issues || [];
        setIssues(found);
        setMetrics(result.metrics);
        setCoverage(result.coverage);

        if (highlightsOn) {
            const { drawn, missing } = highlightIssues(found);
            if (missing > 0) {
                push(`${missing} element${missing === 1 ? '' : 's'} could not be highlighted — the page may have changed.`, 'info');
            }
            void drawn;
        }

        const violations = found.filter((i) => i.resultType !== 'incomplete');
        const review = found.length - violations.length;
        announce(
            violations.length === 0
                ? `Scan complete. No automated violations found${review ? `, ${review} findings need review` : ''}.`
                : `Scan complete. ${violations.length} rule${violations.length === 1 ? '' : 's'} failing across ${violations.reduce((s, i) => s + (i.nodes?.length || 0), 0)} elements${review ? `, plus ${review} needing review` : ''}.`
        );

        saveScanToHistory({ ...result, url: window.location.href, keyboardResults }).then(setHistory);

        if (options.runAI !== false && found.length > 0) runAIAnalysis(found);
        return result;
    }, [scanConfig, highlightsOn, keyboardResults, announce, announceError, push, runAIAnalysis]);

    // ---------- Staleness detection ----------
    useEffect(() => {
        if (!hasScanned || typeof MutationObserver === 'undefined') return undefined;
        let timer = null;
        const observer = new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(() => setStale(true), 1200);
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true });
        return () => { observer.disconnect(); clearTimeout(timer); };
    }, [hasScanned, issues]);

    // Re-scan on SPA navigation, which previously left stale findings on screen.
    useEffect(() => {
        if (!hasScanned) return undefined;
        const onNavigate = () => {
            setStale(true);
            announce('The page navigated. Findings shown are from the previous page.');
        };
        window.addEventListener('popstate', onNavigate);
        return () => window.removeEventListener('popstate', onNavigate);
    }, [hasScanned, announce]);


    const handleKeyboardTest = useCallback(async () => {
        setKeyboardLoading(true);
        announce('Running the keyboard checks.');
        try {
            const results = await runKeyboardTest();
            setKeyboardResults(results);
            announce(`Keyboard checks complete. Score ${results.overallScore} out of 100, ${results.confirmedIssues} confirmed issues.`);
        } catch (error) {
            announceError(`The keyboard checks failed: ${error.message}`);
            push(`Keyboard checks failed: ${error.message}`, 'error');
        }
        setKeyboardLoading(false);
    }, [announce, announceError, push]);

    // ---------- Panel open/close ----------
    const openPanel = useCallback(() => {
        setIsOpen(true);
        if (!hasScanned) handleScan();
    }, [hasScanned, handleScan]);

    const closePanel = useCallback(() => {
        setIsOpen(false);
        announce('Panel closed. The launcher button remains available.');
    }, [announce]);

    // ---------- Launcher ----------
    const moveFab = useCallback((next, options = {}) => {
        setFabPosition(next);
        if (options.persist) chrome?.storage?.local?.set({ fabPosition: next });
        if (options.announce) {
            announce(`Launcher moved to ${Math.round(next.left)}, ${Math.round(next.top)}.`);
        }
    }, [announce]);

    const dismissOverlay = useCallback(() => {
        setDismissed(true);
        setIsOpen(false);
        clearHighlights({ immediate: true });
        setActiveSim(null);
        setScreenReaderOn(false);
        announce('AccessiSense hidden on this page. Reopen it from the toolbar icon, or press Alt+Shift+A.');
    }, [announce]);

    // ---------- Controls exposed to the bootstrap ----------
    // Messaging lives in content/index.jsx, which stays loaded on every page
    // while this component only exists once the panel has been opened. Keeping
    // a second listener here would recreate the duplicate-responder problem
    // that broke multi-page scanning.
    // The controls object handed to the bootstrap must keep a stable identity —
    // it is registered once — while still invoking current state. The handlers
    // are therefore refreshed in an effect and read through a ref at call time.
    const controlsRef = useRef({ toggle: () => {}, open: () => {} });

    useEffect(() => {
        controlsRef.current.toggle = () => {
            // A dismissed overlay comes back on the next toolbar click or
            // shortcut, rather than staying gone until a reload.
            if (dismissed) {
                setDismissed(false);
                setIsOpen(true);
                if (!hasScanned) handleScan();
                return;
            }
            setIsOpen((open) => {
                if (!open && !hasScanned) handleScan();
                return !open;
            });
        };
        controlsRef.current.open = () => {
            setDismissed(false);
            openPanel();
        };
    }, [hasScanned, handleScan, openPanel, dismissed]);

    useEffect(() => {
        registerControls?.({
            toggle: () => controlsRef.current.toggle(),
            open: () => controlsRef.current.open(),
        });
    }, [registerControls]);

    // ---------- Highlights ----------
    const toggleHighlights = useCallback(() => {
        const next = !highlightsOn;
        setHighlightsOn(next);
        if (next) {
            const { drawn } = highlightIssues(issues);
            announce(`Highlights on. ${drawn} element${drawn === 1 ? '' : 's'} outlined.`);
        } else {
            clearHighlights();
            announce('Highlights off.');
        }
    }, [highlightsOn, issues, announce]);

    // ---------- Actions on a finding ----------
    const handleReveal = useCallback((issue) => {
        const selector = issue.nodes?.[0]?.target?.[0];
        const result = revealElement(selector);
        if (result.ok) announce(`Scrolled to the element for ${issue.id}.`);
        else push(result.reason, 'error');
    }, [announce, push]);

    /** Redacted markup for the element behind a finding. */
    const contextFor = useCallback((issue) => {
        const selector = issue.nodes?.[0]?.target?.[0];
        let element = null;
        try { element = selector ? document.querySelector(selector) : null; } catch { /* invalid */ }
        if (!element) return { html: null, element: null };
        // User data is stripped before anything leaves the browser.
        return { html: redactElementHtml(element, { maxLength: 1000 }), element };
    }, []);

    const handleExplain = useCallback(async (issue) => {
        const { html } = contextFor(issue);
        if (!html) {
            push('That element is no longer on the page. Re-run the scan.', 'error');
            return;
        }

        setDialogKind('explain');
        setDialogIssue(issue);
        setDialogResponse(null);
        setDialogLoading(true);

        try {
            const response = await chrome.runtime.sendMessage({ action: 'analyze_issue', issue, html });
            setDialogResponse(response || { error: 'No response from the extension background.' });
        } catch (error) {
            setDialogResponse({ error: error?.message || 'Could not reach the AI service.' });
        }
        setDialogLoading(false);
    }, [contextFor, push]);

    const handleAltText = useCallback(async (issue) => {
        const { element } = contextFor(issue);
        if (!element || element.tagName !== 'IMG') {
            push('This finding is not about an image element.', 'error');
            return;
        }

        setDialogKind('alt');
        setDialogIssue(issue);
        setDialogResponse(null);
        setDialogLoading(true);

        try {
            const imageBase64 = await readImage(element);
            if (!imageBase64) {
                setDialogResponse({ error: 'The image could not be read — it may be blocked by CORS or not yet loaded.' });
                setDialogLoading(false);
                return;
            }
            const response = await chrome.runtime.sendMessage({ action: 'generate_alt_text', imageBase64 });
            setDialogResponse(response || { error: 'No response from the extension background.' });
        } catch (error) {
            setDialogResponse({ error: error?.message || 'Could not generate alt text.' });
        }
        setDialogLoading(false);
    }, [contextFor, push]);

    const handleScreenshot = useCallback(async (issue) => {
        const selector = issue.nodes?.[0]?.target?.[0];
        try {
            const shot = await captureNodeScreenshot(selector);
            if (shot) {
                setScreenshots((prev) => ({ ...prev, [issue.id]: shot }));
                announce(`Captured a screenshot for ${issue.id}.`);
            } else {
                push('The element could not be captured.', 'error');
            }
        } catch (error) {
            push(`Screenshot failed: ${error.message}`, 'error');
        }
    }, [announce, push]);

    const handleHear = useCallback((issue) => {
        const { element } = contextFor(issue);
        if (!element) {
            push('That element is no longer on the page.', 'error');
            return;
        }
        const spoken = simulator.speakElement(element, { force: true });
        if (spoken) announce(`Announced as: ${spoken}`);
    }, [contextFor, simulator, announce, push]);

    const handleCopyPrompt = useCallback(async (issue) => {
        const { html } = contextFor(issue);
        const prompt = [
            `Fix this accessibility issue.`,
            ``,
            `Rule: ${issue.help} (${issue.id})`,
            `Severity: ${issue.impact}`,
            issue.wcagCriteria?.length ? `WCAG criteria: ${issue.wcagCriteria.join(', ')}` : '',
            issue.description ? `Details: ${issue.description}` : '',
            ``,
            `Affected elements: ${issue.nodes?.length || 0}`,
            `Selector: ${issue.nodes?.[0]?.target?.[0] || 'unknown'}`,
            ``,
            `Markup (user data redacted):`,
            '```html',
            html || '(element not found)',
            '```',
            ``,
            `Give a production-ready fix and explain why it works.`,
        ].filter(Boolean).join('\n');

        try {
            await navigator.clipboard.writeText(prompt);
            push('Prompt copied to the clipboard.', 'success');
        } catch {
            push('The clipboard is not available on this page.', 'error');
        }
    }, [contextFor, push]);

    // ---------- Remediation ----------
    const applyRemediation = useCallback((remediation, issue) => {
        const selector = remediation.target || issue.nodes?.[0]?.target?.[0];
        let element = null;
        try { element = selector ? document.querySelector(selector) : null; } catch { /* invalid */ }

        if (!element) {
            push('The element could not be found. It may have moved — re-run the scan.', 'error');
            return false;
        }

        // Snapshot enough to undo, before touching anything.
        const undo = { selector, type: remediation.type, attribute: remediation.attribute };
        try {
            switch (remediation.type) {
                case 'setAttribute':
                    undo.previous = element.getAttribute(remediation.attribute);
                    element.setAttribute(remediation.attribute, remediation.value);
                    break;
                case 'removeAttribute':
                    undo.previous = element.getAttribute(remediation.attribute);
                    element.removeAttribute(remediation.attribute);
                    break;
                case 'setText':
                    undo.previous = element.textContent;
                    element.textContent = remediation.value;
                    break;
                default:
                    push(`"${remediation.type}" changes are not applied automatically.`, 'error');
                    return false;
            }
        } catch (error) {
            push(`The change could not be applied: ${error.message}`, 'error');
            return false;
        }

        setUndoStack((stack) => [...stack, undo]);
        announce(`Applied to the live page. This does not change your source. Use Undo to revert.`);
        push('Applied to the live page only — your source is unchanged.', 'success');
        setStale(true);
        return true;
    }, [announce, push]);

    const undoLast = useCallback(() => {
        setUndoStack((stack) => {
            const entry = stack[stack.length - 1];
            if (!entry) return stack;

            let element = null;
            try { element = document.querySelector(entry.selector); } catch { /* invalid */ }
            if (!element) {
                push('The element is gone, so the change cannot be reverted.', 'error');
                return stack.slice(0, -1);
            }

            if (entry.type === 'setText') element.textContent = entry.previous;
            else if (entry.previous === null || entry.previous === undefined) element.removeAttribute(entry.attribute);
            else element.setAttribute(entry.attribute, entry.previous);

            announce('Change reverted.');
            return stack.slice(0, -1);
        });
    }, [announce, push]);

    const applyAltText = useCallback((text, issue) => {
        applyRemediation({
            type: 'setAttribute',
            target: issue.nodes?.[0]?.target?.[0],
            attribute: 'alt',
            value: text,
        }, issue);
    }, [applyRemediation]);

    // ---------- Batch ----------
    const handleBatchFix = useCallback(async (group) => {
        const list = group.issues;

        // The previous version fired one request per finding with no cap, no
        // estimate and no cancel.
        if (list.length >= BATCH_WARN_THRESHOLD) {
            const proceed = window.confirm(
                `This will send ${list.length} separate requests to your AI provider, which counts against your quota. Continue?`
            );
            if (!proceed) return;
        }

        batchCancelRef.current = false;
        setBatchStatus({ name: group.name, current: 0, total: list.length });
        announce(`Analysing ${list.length} findings.`);

        const results = [];
        for (let i = 0; i < list.length; i++) {
            if (batchCancelRef.current) break;
            setBatchStatus({ name: group.name, current: i + 1, total: list.length });

            const issue = list[i];
            const { html } = contextFor(issue);
            if (!html) {
                results.push({ issue, error: 'The element is no longer on the page.' });
                continue;
            }

            try {
                const response = await chrome.runtime.sendMessage({ action: 'analyze_issue', issue, html });
                results.push({ issue, response });
            } catch (error) {
                results.push({ issue, error: error.message });
            }
        }

        setBatchStatus(null);
        setBatchResults(results);
        announce(`Analysis finished for ${results.length} findings.`);
    }, [contextFor, announce]);

    // ---------- Viewport ----------
    const handleResize = useCallback(async (w, h) => {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'resize_window', width: w, height: h });
            if (response?.success) {
                if (!originalSize) setOriginalSize(response.previous);
                setResizeResult(response);
                announce(
                    response.clamped
                        ? `Window resized to ${response.actual.width} by ${response.actual.height}. Your operating system would not allow ${w} pixels.`
                        : `Window resized to ${response.actual.width} by ${response.actual.height}.`
                );
            } else {
                push(`The window could not be resized: ${response?.error || 'unknown reason'}`, 'error');
            }
        } catch (error) {
            push(`The window could not be resized: ${error.message}`, 'error');
        }
    }, [originalSize, announce, push]);

    const handleRestoreWindow = useCallback(async () => {
        if (!originalSize) return;
        await chrome.runtime.sendMessage({ action: 'restore_window', ...originalSize });
        setResizeResult(null);
        announce(`Window restored to ${originalSize.width} by ${originalSize.height}.`);
    }, [originalSize, announce]);

    // ---------- Exports ----------
    const doExport = useCallback(async (kind) => {
        const args = [issues, keyboardResults, aiInsights, metrics, { coverage, level: activeLevel }];
        const result = kind === 'html' ? await generateReport(...args)
            : kind === 'json' ? await exportJson(...args)
                : await exportCSV(issues);

        if (result?.success) {
            push(`${kind.toUpperCase()} export saved to your downloads.`, 'success');
            announce(`${kind.toUpperCase()} export saved.`);
        } else {
            push(`Export failed: ${result?.error || 'unknown reason'}`, 'error');
            announceError(`Export failed: ${result?.error || 'unknown reason'}`);
        }
    }, [issues, keyboardResults, aiInsights, metrics, coverage, activeLevel, push, announce, announceError]);

    // ---------- Resize handle ----------
    const startResize = useCallback((event) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = width;

        const onMove = (moveEvent) => {
            const next = Math.min(Math.max(320, startWidth + (startX - moveEvent.clientX)), window.innerWidth * 0.9);
            setWidth(next);
        };
        const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            setWidth((final) => { chrome?.storage?.local?.set({ panelWidth: final }); return final; });
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }, [width]);

    // Keyboard resizing, since a drag handle alone is not operable by keyboard.
    const resizeByKey = useCallback((event) => {
        const step = event.shiftKey ? 60 : 20;
        let next = null;
        if (event.key === 'ArrowLeft') next = width + step;
        else if (event.key === 'ArrowRight') next = width - step;
        else if (event.key === 'Home') next = DEFAULT_WIDTH;
        if (next === null) return;
        event.preventDefault();
        const clamped = Math.min(Math.max(320, next), window.innerWidth * 0.9);
        setWidth(clamped);
        chrome?.storage?.local?.set({ panelWidth: clamped });
        announce(`Panel width ${Math.round(clamped)} pixels.`);
    }, [width, announce]);

    const violationCount = issues.filter((i) => i.resultType !== 'incomplete').length;

    return (
        <div className="as-panel-root">
            <Announcer status={status} alert={alert} />
            <Toasts toasts={toasts} onDismiss={dismiss} />

            {/* The launcher is available whenever the script is loaded, unless
                the user has hidden it for this page. */}
            {!isOpen && !dismissed ? (
                <Fab
                    position={fabPosition}
                    onMove={moveFab}
                    onOpen={openPanel}
                    onDismiss={dismissOverlay}
                    findingCount={violationCount}
                    hasScanned={hasScanned}
                    scanning={loading}
                />
            ) : null}

            {isOpen && !dismissed ? (
                <div className="as-shell" style={{ '--as-width': `${width}px` }} role="region" aria-label="AccessiSense accessibility audit">
                    <button
                        className="as-resize"
                        aria-label="Resize the panel. Use the left and right arrow keys."
                        onMouseDown={startResize}
                        onKeyDown={resizeByKey}
                    />

                    <div className="as-header">
                        <h1>AccessiSense</h1>
                        <IconButton
                            label={highlightsOn ? 'Hide element highlights on the page' : 'Show element highlights on the page'}
                            pressed={highlightsOn}
                            onClick={toggleHighlights}
                        >
                            <span aria-hidden="true">◎</span>
                        </IconButton>
                        <IconButton label="Rescan this page" onClick={() => handleScan()} disabled={loading} tone="solid">
                            <span aria-hidden="true">↻</span>
                        </IconButton>
                        <IconButton
                            label="Minimise the panel to the floating launcher"
                            onClick={closePanel}
                        >
                            <span aria-hidden="true">&#8211;</span>
                        </IconButton>
                        <IconButton
                            label="Close AccessiSense on this page"
                            onClick={dismissOverlay}
                        >
                            <span aria-hidden="true">&times;</span>
                        </IconButton>
                    </div>

                    <Tabs tabs={TABS} active={tab} onChange={setTab} label="AccessiSense views" />

                    <div className="as-scroll">
                        <TabPanel id="issues" active={tab}>
                            <div className="as-section">
                                <Disclosure summary="Scan settings">
                                    <div className="as-field">
                                        <span className="as-label">Conformance level</span>
                                        <div className="as-row" role="group" aria-label="WCAG conformance level">
                                            {Object.entries(WCAG_LEVELS).map(([key, value]) => (
                                                <Toggle
                                                    key={key}
                                                    pressed={wcagLevels.includes(value)}
                                                    label={`WCAG Level ${key}: ${WCAG_LEVEL_INFO[key].name}`}
                                                    onChange={() => {
                                                        const next = wcagLevels.includes(value)
                                                            ? (wcagLevels.length > 1 ? wcagLevels.filter((l) => l !== value) : wcagLevels)
                                                            : [...wcagLevels, value];
                                                        setWcagLevels(next);
                                                        persistPrefs(next, wcagVersion, bestPractices);
                                                    }}
                                                >
                                                    Level {key}
                                                </Toggle>
                                            ))}
                                        </div>
                                        <p className="as-field-desc">
                                            {WCAG_LEVEL_INFO[activeLevel].description}
                                        </p>
                                    </div>

                                    <div className="as-field">
                                        <label className="as-label" htmlFor="as-wcag-version">WCAG version</label>
                                        <select
                                            id="as-wcag-version"
                                            className="as-select"
                                            value={wcagVersion}
                                            onChange={(e) => {
                                                setWcagVersion(e.target.value);
                                                persistPrefs(wcagLevels, e.target.value, bestPractices);
                                            }}
                                            aria-describedby="as-wcag-version-desc"
                                        >
                                            {Object.values(WCAG_VERSIONS).map((v) => (
                                                <option key={v} value={v}>
                                                    WCAG {v} ({WCAG_VERSION_INFO[v].releaseYear})
                                                </option>
                                            ))}
                                        </select>
                                        <p className="as-field-desc" id="as-wcag-version-desc">
                                            Rules introduced after this version are excluded.
                                        </p>
                                    </div>

                                    <Toggle
                                        pressed={bestPractices}
                                        label="Include best-practice and advisory findings"
                                        onChange={(next) => {
                                            setBestPractices(next);
                                            persistPrefs(wcagLevels, wcagVersion, next);
                                        }}
                                    >
                                        Include advisory findings
                                    </Toggle>

                                    <Button tone="primary" onClick={() => handleScan()} disabled={loading}>
                                        {loading ? 'Scanning…' : 'Apply and rescan'}
                                    </Button>
                                </Disclosure>
                            </div>

                            <IssuesPanel
                                issues={issues}
                                loading={loading}
                                error={scanError}
                                stale={stale}
                                metrics={metrics}
                                coverage={coverage}
                                level={activeLevel}
                                onRescan={() => handleScan()}
                                onReveal={handleReveal}
                                onExplain={handleExplain}
                                onAltText={handleAltText}
                                onScreenshot={handleScreenshot}
                                onHear={handleHear}
                                onCopyPrompt={handleCopyPrompt}
                                onBatchFix={handleBatchFix}
                                batchStatus={batchStatus}
                                screenshots={screenshots}
                                speechSupported={simulator.supported}
                            />

                            {aiInsights || aiLoading ? (
                                <div className="as-section as-stack">
                                    <Disclosure summary="AI commentary" defaultOpen={false}>
                                        {aiLoading ? (
                                            <p className="as-muted">Asking the model…</p>
                                        ) : (
                                            <>
                                                {aiInsights?.summary ? <p>{aiInsights.summary}</p> : null}
                                                {aiInsights?.priorities?.length ? (
                                                    <>
                                                        <h4 className="as-h4">Suggested order of work</h4>
                                                        <ul className="as-stack">
                                                            {aiInsights.priorities.map((p, i) => (
                                                                <li key={i} className="as-muted">{p}</li>
                                                            ))}
                                                        </ul>
                                                    </>
                                                ) : null}
                                                <p className="as-subtle">
                                                    Model interpretation of the findings above, not measurement.
                                                    The counts and criteria are the audit result.
                                                </p>
                                            </>
                                        )}
                                    </Disclosure>
                                </div>
                            ) : null}

                            <div className="as-section as-row">
                                <h2 className="as-h4">Export</h2>
                                <div className="as-row-end">
                                    <Button onClick={() => doExport('html')} disabled={!hasScanned}>HTML</Button>
                                    <Button onClick={() => doExport('json')} disabled={!hasScanned}>JSON</Button>
                                    <Button onClick={() => doExport('csv')} disabled={issues.length === 0}>CSV</Button>
                                </div>
                            </div>
                        </TabPanel>

                        <TabPanel id="keyboard" active={tab}>
                            <div className="as-section as-stack">
                                <h2 className="as-h4">Keyboard operability</h2>
                                {!keyboardResults ? (
                                    <>
                                        <p className="as-muted">
                                            Ten read-only checks covering tab order, focus indicators, dialogs,
                                            skip links, ARIA states and scrollable regions. Nothing is focused
                                            or clicked on the page.
                                        </p>
                                        <Button tone="primary" onClick={handleKeyboardTest} disabled={keyboardLoading}>
                                            {keyboardLoading ? 'Running…' : 'Run keyboard checks'}
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <div className="as-meter">
                                            <div className="as-meter-head">
                                                <span className="as-meter-level">Keyboard</span>
                                                <span className={`as-badge ${keyboardResults.confirmedIssues === 0 ? 'as-badge-pass' : 'as-badge-serious'}`}>
                                                    {keyboardResults.overallScore} / 100
                                                </span>
                                            </div>
                                            <dl className="as-meter-stats">
                                                <div><dt>Confirmed</dt><dd>{keyboardResults.confirmedIssues}</dd></div>
                                                <div><dt>Need review</dt><dd>{keyboardResults.needsReview}</dd></div>
                                                <div><dt>Focusable</dt><dd>{keyboardResults.focusableElements}</dd></div>
                                            </dl>
                                            <p className="as-meter-criteria">{keyboardResults.scoreBasis}</p>
                                        </div>

                                        {keyboardResults.incompleteTests?.length ? (
                                            <div className="as-notice as-notice-warn">
                                                <strong>Partial evidence.</strong>
                                                <p style={{ marginTop: 4 }}>
                                                    These checks could not see everything:{' '}
                                                    {keyboardResults.incompleteTests.join(', ')}. Cross-origin
                                                    stylesheets are the usual cause.
                                                </p>
                                            </div>
                                        ) : null}

                                        {Object.entries(keyboardResults.tests).map(([name, test]) => (
                                            <Disclosure
                                                key={name}
                                                summary={name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                                                badge={
                                                    <span className={`as-badge ${test.passed ? 'as-badge-pass' : test.passed === null ? 'as-badge-meta' : 'as-badge-serious'}`}>
                                                        {test.passed === null ? 'Not run' : test.passed ? 'Pass' : `${test.issues.length}`}
                                                    </span>
                                                }
                                            >
                                                {test.note ? <p className="as-subtle">{test.note}</p> : null}
                                                {test.issues.length === 0 ? (
                                                    <p className="as-muted">Nothing found.</p>
                                                ) : (
                                                    test.issues.map((iss, i) => (
                                                        <div key={i} className={`as-issue as-issue-${iss.severity}`}>
                                                            <div className="as-issue-head">
                                                                <span className={`as-badge as-badge-${iss.severity}`}>{iss.severity}</span>
                                                                {iss.needsReview ? <span className="as-badge as-badge-review">Needs review</span> : null}
                                                            </div>
                                                            <p className="as-muted">{iss.message}</p>
                                                            {iss.selector ? (
                                                                <div className="as-issue-actions">
                                                                    <span className="as-mono as-issue-count">{iss.selector}</span>
                                                                    <Button tone="subtle" onClick={() => {
                                                                        const r = revealElement(iss.selector);
                                                                        if (!r.ok) push(r.reason, 'error');
                                                                    }}>Reveal</Button>
                                                                </div>
                                                            ) : null}
                                                        </div>
                                                    ))
                                                )}
                                            </Disclosure>
                                        ))}

                                        <Button onClick={handleKeyboardTest} disabled={keyboardLoading}>
                                            {keyboardLoading ? 'Running…' : 'Run again'}
                                        </Button>
                                    </>
                                )}
                            </div>
                        </TabPanel>

                        <TabPanel id="simulate" active={tab}>
                            <SimulationPanel active={activeSim} onToggle={setActiveSim} />

                            <div className="as-section as-stack">
                                <h2 className="as-h4">Screen-reader preview</h2>
                                <p className="as-muted">
                                    Speaks how each element would be announced as you hover it. An
                                    approximation of one screen reader's behaviour, not a substitute
                                    for testing with NVDA, JAWS or VoiceOver.
                                </p>
                                {simulator.supported ? (
                                    <Toggle
                                        pressed={screenReaderOn}
                                        label="Speak element announcements on hover"
                                        onChange={setScreenReaderOn}
                                    >
                                        {screenReaderOn ? 'Hover speech on' : 'Turn on hover speech'}
                                    </Toggle>
                                ) : (
                                    <div className="as-notice as-notice-info">
                                        Speech synthesis is not available in this browser.
                                    </div>
                                )}
                            </div>

                            <ViewportPanel
                                onResize={handleResize}
                                onRestore={handleRestoreWindow}
                                lastResult={resizeResult}
                                originalSize={originalSize}
                            />
                        </TabPanel>

                        <TabPanel id="history" active={tab}>
                            <HistoryPanel
                                history={history}
                                onClear={() => clearScanHistory().then((h) => {
                                    setHistory(h);
                                    announce('Scan history cleared.');
                                })}
                            />
                        </TabPanel>
                    </div>
                </div>
            ) : null}

            {dialogKind === 'explain' ? (
                <IssueDialog
                    open
                    issue={dialogIssue}
                    response={dialogResponse}
                    loading={dialogLoading}
                    onClose={() => { setDialogKind(null); setDialogIssue(null); setDialogResponse(null); }}
                    onApply={applyRemediation}
                    onCopied={(error) => push(error ? 'The clipboard is not available on this page.' : 'Copied.', error ? 'error' : 'success')}
                    lastUndo={undoStack[undoStack.length - 1] || null}
                    onUndo={undoLast}
                />
            ) : null}

            {dialogKind === 'alt' ? (
                <AltTextDialog
                    open
                    issue={dialogIssue}
                    response={dialogResponse}
                    loading={dialogLoading}
                    onClose={() => { setDialogKind(null); setDialogIssue(null); setDialogResponse(null); }}
                    onApply={applyAltText}
                    onCopied={() => push('Copied.', 'success')}
                />
            ) : null}

            {batchResults ? (
                <BatchDialog
                    open
                    results={batchResults}
                    onClose={() => setBatchResults(null)}
                    onApplyOne={applyRemediation}
                />
            ) : null}
        </div>
    );
}

/**
 * Read an image as a data URL.
 *
 * Tries a canvas draw first (works for same-origin and CORS-enabled images),
 * then falls back to a tab capture cropped to the element's box. The previous
 * fallback sent the *whole visible tab* to the vision model — it passed a rect
 * that the background handler ignored — so the model described the page rather
 * than the image.
 *
 * @param {HTMLImageElement} img
 * @returns {Promise<string|null>}
 */
async function readImage(img) {
    if (!img.complete || img.naturalWidth === 0) {
        try { await img.decode(); } catch { /* fall through */ }
    }

    // 1. Draw the loaded image directly.
    try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(img.naturalWidth || img.width, 1024);
        canvas.height = Math.round((canvas.width / (img.naturalWidth || img.width)) * (img.naturalHeight || img.height));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
    } catch { /* tainted canvas — cross-origin without CORS */ }

    // 2. Fetch it.
    try {
        const response = await fetch(img.currentSrc || img.src, { mode: 'cors' });
        const blob = await response.blob();
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } catch { /* blocked */ }

    // 3. Capture the tab and crop to the element.
    try {
        const rect = img.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const response = await chrome.runtime.sendMessage({
            action: 'capture_screenshot',
            rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
            devicePixelRatio: dpr,
        });
        if (!response?.imageBase64) return null;
        return await cropDataUrl(response.imageBase64, rect, dpr);
    } catch {
        return null;
    }
}

/** Crop a full-tab capture down to one element's box. */
function cropDataUrl(dataUrl, rect, dpr) {
    return new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(rect.width * dpr));
                canvas.height = Math.max(1, Math.round(rect.height * dpr));
                const ctx = canvas.getContext('2d');
                ctx.drawImage(
                    image,
                    Math.round(rect.x * dpr), Math.round(rect.y * dpr),
                    canvas.width, canvas.height,
                    0, 0, canvas.width, canvas.height
                );
                resolve(canvas.toDataURL('image/png'));
            } catch {
                resolve(dataUrl);
            }
        };
        image.onerror = () => resolve(null);
        image.src = dataUrl;
    });
}
