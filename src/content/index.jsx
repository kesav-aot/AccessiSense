/**
 * Content-script bootstrap.
 *
 * This file is deliberately tiny. The previous entry imported React, axe-core
 * and the whole panel at `document_idle` on every frame of every URL, then
 * mounted a React root and a 100vw x 100vh fixed overlay the user might never
 * open — a ~960 kB parse and a permanent overlay on every tab.
 *
 * Now only a message listener loads eagerly (a couple of kB). The panel, React
 * and the rule engine are dynamically imported the first time something
 * actually needs them, so an unused tab pays almost nothing.
 */

const ROOT_ID = 'accessisense-root';

// A second injection is expected: the background injects on activation rather
// than tracking which tabs are already prepared.
if (window.__accessisenseBootstrapped) {
    console.debug('AccessiSense: bootstrap already present in this frame');
} else if (window.top !== window.self) {
    // Only the top frame gets a UI; an iframe would render a second panel.
    console.debug('AccessiSense: skipping subframe');
} else {
    window.__accessisenseBootstrapped = true;

    /** Resolves once the panel module is loaded, and only loads it once. */
    let panelPromise = null;

    function loadPanel() {
        if (!panelPromise) {
            panelPromise = import('./mount.jsx').then((module) => module.mountPanel(ROOT_ID));
        }
        return panelPromise;
    }

    /** Resolves the scan engine, loading it on first use. */
    let enginePromise = null;

    function loadEngine() {
        if (!enginePromise) {
            // html2canvas is ~200 kB, so the screenshot module is loaded
            // separately, only when a screenshot is actually asked for.
            enginePromise = Promise.all([
                import('./Scanner.js'),
                import('./KeyboardTester.js'),
            ]).then(([scanner, keyboard]) => ({ scanner, keyboard }));
        }
        return enginePromise;
    }

    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (!request || typeof request.action !== 'string') return false;

        switch (request.action) {
            // The readiness probe the multi-page crawler depends on. Nothing
            // answered this before, so every crawl failed after 20 retries.
            case 'ping':
                sendResponse({ ready: true, panelLoaded: !!panelPromise });
                return true;

            case 'toggle_sidebar':
                loadPanel()
                    .then((api) => { api.toggle(); sendResponse({ success: true }); })
                    .catch((error) => sendResponse({ error: error.message }));
                return true;

            case 'run_scan':
                loadEngine()
                    .then(async ({ scanner }) => {
                        const result = await scanner.runScan(request.wcag || {});

                        if (request.includeScreenshots && !result.error) {
                            const screenshot = await import('./ScreenshotService.js');
                            for (const issue of result.issues) {
                                const selector = issue.nodes?.[0]?.target?.[0];
                                if (!selector) continue;
                                try {
                                    const shot = await screenshot.captureNodeScreenshot(selector);
                                    if (shot) issue.nodes[0].screenshot = shot;
                                } catch { /* screenshots are optional evidence */ }
                            }
                        }

                        sendResponse(result);
                    })
                    .catch((error) => sendResponse({ error: error.message, issues: [] }));
                return true;

            case 'run_keyboard_test':
                loadEngine()
                    .then(({ keyboard }) => keyboard.runKeyboardTest())
                    .then((results) => sendResponse({ results }))
                    .catch((error) => sendResponse({ error: error.message }));
                return true;

            case 'run_ai_analysis':
                loadEngine()
                    .then(async ({ scanner }) => {
                        const issues = request.issues || (await scanner.runScan(request.wcag || {})).issues || [];
                        const insights = await chrome.runtime.sendMessage({
                            action: 'analyze_page',
                            violations: issues,
                            keyboardResults: request.keyboardResults,
                            pageContext: { url: window.location.href, title: document.title },
                        });
                        sendResponse({ insights });
                    })
                    .catch((error) => sendResponse({ error: error.message }));
                return true;

            default:
                // Not ours. Return false without responding so the background
                // (or another listener) can answer.
                return false;
        }
    });

    console.debug('AccessiSense: bootstrap ready');
}
