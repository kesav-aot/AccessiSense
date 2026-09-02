#!/usr/bin/env node

/**
 * Load the built extension into a real Chrome and check it works.
 *
 * The unit suite cannot see the things that break here, because jsdom is not a
 * browser. Two defects were found only by this script:
 *
 *  - Chrome gives every CSSStyleRule a `cssRules` property (CSS nesting), so a
 *    stylesheet walker that treated its presence as "grouping rule, skip" passed
 *    every jsdom test and skipped every rule in the browser.
 *  - `mountPanel()` returned before React had registered its controls, so the
 *    very first click on "Open audit panel" was silently dropped.
 *
 * Run: npm run verify:extension   (requires `npm run build` first)
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './launchBrowser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const FIXTURES = path.join(ROOT, 'tests/fixtures');

if (!fs.existsSync(path.join(DIST, 'manifest.json'))) {
    console.error('dist/manifest.json not found. Run `npm run build` first.');
    process.exit(2);
}

const results = [];
const check = (name, pass, detail = '') => results.push({ pass, name, detail });

/**
 * Serve the fixtures over http.
 * Content scripts do not run on file:// URLs without an explicit browser
 * setting, so a local server is required for this test to mean anything.
 */
function startServer() {
    const server = http.createServer((req, res) => {
        const name = req.url === '/' ? '/broken.html' : req.url.split('?')[0];
        let body = null;
        try { body = fs.readFileSync(path.join(FIXTURES, name)); } catch { /* missing */ }
        if (body) {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(body);
        } else {
            res.writeHead(404);
            res.end('not found');
        }
    });
    return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
    });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Contrast audit, run inside the page.
 *
 * Reports a text node sitting on an *unpainted* background as a failure rather
 * than assuming white: the popup was transparent, so every label's contrast
 * depended on whatever Chrome painted behind it. Gradients count as painted —
 * they are a background-image, invisible to anything reading background-color.
 */
const auditContrast = (rootSelector, useShadow) => {
    const scope = useShadow
        ? document.querySelector(rootSelector)?.shadowRoot
        : document.querySelector(rootSelector);
    if (!scope) return { error: 'scope not found' };

    const channel = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    const parse = (value) => {
        const nums = value && value.match(/\d+(\.\d+)?/g);
        return nums ? nums.slice(0, 3).map(Number) : null;
    };

    const groundOf = (el) => {
        let node = el;
        while (node && node.nodeType === 1) {
            const style = getComputedStyle(node);
            const colour = parse(style.backgroundColor);
            if (colour && !/rgba\(0, 0, 0, 0\)|transparent/.test(style.backgroundColor)) {
                return { ground: colour, painted: true };
            }
            if (style.backgroundImage && style.backgroundImage !== 'none') {
                const stop = parse(style.backgroundImage);
                if (stop) return { ground: stop, painted: true };
            }
            node = node.parentElement || node.parentNode?.host;
        }
        return { ground: [255, 255, 255], painted: false };
    };

    const failures = [];
    let measured = 0;

    for (const el of scope.querySelectorAll('p, span, label, h1, h2, h3, h4, strong, a, li, dt, dd, code, button')) {
        const own = Array.from(el.childNodes)
            .filter((n) => n.nodeType === 3)
            .map((n) => n.textContent.trim())
            .join(' ')
            .trim();
        if (own.length < 4) continue;

        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        const foreground = parse(style.color);
        if (!foreground) continue;

        const { ground, painted } = groundOf(el);
        const l1 = luminance(foreground);
        const l2 = luminance(ground);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

        const size = parseFloat(style.fontSize);
        const weight = parseInt(style.fontWeight, 10) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const required = large ? 3 : 4.5;

        measured++;
        if (!painted || ratio < required) {
            failures.push({
                text: own.slice(0, 44),
                ratio: +ratio.toFixed(2),
                required,
                painted,
                size,
            });
        }
    }

    return { measured, failures };
};

/** Read the panel's shadow DOM from the page context. */
const inspectPanel = () => {
    const host = document.getElementById('accessisense-root');
    if (!host?.shadowRoot) return { mounted: false };
    const sr = host.shadowRoot;
    return {
        mounted: true,
        hostOutsideBody: host.parentElement === document.documentElement,
        shell: !!sr.querySelector('.as-shell'),
        tabs: sr.querySelectorAll('[role="tab"]').length,
        statusRegion: !!sr.querySelector('[role="status"]'),
        alertRegion: !!sr.querySelector('[role="alert"]'),
        buttons: sr.querySelectorAll('button').length,
        unnamedButtons: Array.from(sr.querySelectorAll('button'))
            .filter((b) => !b.getAttribute('aria-label') && !(b.textContent || '').trim()).length,
        meter: !!sr.querySelector('.as-meter'),
    };
};

const { server, port } = await startServer();
const base = `http://127.0.0.1:${port}`;

const { browser, sandboxed } = await launchBrowser({
    headless: true,
    args: [
        `--disable-extensions-except=${DIST}`,
        `--load-extension=${DIST}`,
        '--no-first-run',
    ],
});
if (!sandboxed) console.warn('AccessiSense: Chrome started without its sandbox.\n');

try {
    // ---------- Service worker ----------
    let target = null;
    for (let i = 0; i < 40 && !target; i++) {
        target = browser.targets().find((t) => t.type() === 'service_worker');
        if (!target) await wait(250);
    }
    check('service worker registers', !!target);
    if (!target) throw new Error('The service worker never started.');

    const sw = await target.worker();
    const extensionId = new URL(target.url()).host;

    // ---------- Content script on a normal page ----------
    const page = await browser.newPage();
    // An explicit viewport: Puppeteer defaults to 800x600, which made the
    // launcher's default corner and the drag targets below depend on a size
    // nothing in this file stated.
    await page.setViewport({ width: 1200, height: 800 });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto(`${base}/broken.html`, { waitUntil: 'load' });
    await wait(1500);

    check('panel is not mounted before it is opened',
        !(await page.evaluate(() => !!document.getElementById('accessisense-root'))));

    const tabs = await sw.evaluate(async () => {
        const list = await chrome.tabs.query({});
        return list.map((t) => ({ id: t.id, url: t.url }));
    });
    const tab = tabs.find((t) => t.url.includes('broken.html'));
    check('service worker can reach the page tab', !!tab);

    const send = (action, extra = {}) => sw.evaluate(
        async (tabId, action, extra) => {
            try { return await chrome.tabs.sendMessage(tabId, { action, ...extra }); }
            catch (error) { return { error: error.message }; }
        },
        tab.id, action, extra
    );

    const pong = await send('ping');
    check('the content script answers ping', pong?.ready === true, JSON.stringify(pong));

    const toggled = await send('toggle_sidebar');
    check('toggle_sidebar succeeds', toggled?.success === true, JSON.stringify(toggled));

    await wait(3000);
    const panel = await page.evaluate(inspectPanel);
    check('the panel mounts on demand', panel.mounted === true);
    check('the panel opens on the first toggle', panel.shell === true);
    check('the host sits outside <body>, so simulation cannot filter the panel',
        panel.hostOutsideBody === true);
    check('four tabs with real tablist semantics', panel.tabs === 4, `tabs=${panel.tabs}`);
    check('polite and assertive live regions exist',
        panel.statusRegion === true && panel.alertRegion === true);
    check('no unnamed buttons in the panel',
        panel.unnamedButtons === 0, `${panel.unnamedButtons}/${panel.buttons} unnamed`);

    // ---------- A scan actually produces findings ----------
    await wait(4000);
    check('the conformance meter renders', (await page.evaluate(inspectPanel)).meter === true);

    const expanded = await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        const collapsed = sr.querySelectorAll('.as-disclosure-btn[aria-expanded="false"]');
        collapsed.forEach((b) => b.click());
        return collapsed.length;
    });
    check('category disclosures are operable', expanded > 0, `expanded=${expanded}`);
    await wait(800);

    const findings = await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        return {
            cards: sr.querySelectorAll('.as-issue').length,
            badges: Array.from(sr.querySelectorAll('.as-issue .as-badge')).map((b) => b.textContent.trim()),
            reveal: Array.from(sr.querySelectorAll('.as-issue button'))
                .filter((b) => b.textContent.trim() === 'Reveal').length,
            overlays: document.getElementById('accessisense-highlights')?.children.length || 0,
        };
    });
    check('findings render as cards', findings.cards > 0, `cards=${findings.cards}`);
    check('severity is conveyed by a word, not only colour',
        findings.badges.some((b) => /Critical|Serious|Moderate|Minor|Needs review/.test(b)));
    check('every finding offers Reveal', findings.reveal > 0, `reveal=${findings.reveal}`);
    check('highlight overlays are drawn on the page',
        findings.overlays > 0, `overlays=${findings.overlays}`);

    // ---------- The keyboard checks must not steal focus ----------
    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        Array.from(sr.querySelectorAll('[role="tab"]')).find((t) => t.textContent.includes('Keyboard'))?.click();
    });
    await wait(500);
    await page.evaluate(() => { document.querySelector('h1')?.setAttribute('tabindex', '-1'); document.querySelector('h1').focus(); });
    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        Array.from(sr.querySelectorAll('button')).find((b) => /Run keyboard checks/.test(b.textContent))?.click();
    });
    await wait(2500);
    const focusKept = await page.evaluate(() => document.activeElement?.tagName === 'H1');
    check('keyboard checks do not move page focus', focusKept === true);

    const keyboardRendered = await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        const text = sr.textContent;
        return {
            hasScore: /out of 100|\/ 100/.test(text) || /Keyboard/.test(text),
            hasBasis: /Severity-weighted/.test(text),
        };
    });
    check('the keyboard score states its basis', keyboardRendered.hasBasis === true);

    // ---------- Dialog geometry ----------
    // Back to Findings first: the keyboard checks above left that tab active,
    // and there is no Explain button on it.
    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        Array.from(sr.querySelectorAll('[role="tab"]'))
            .find((t) => t.textContent.includes('Findings'))?.click();
    });
    await wait(600);
    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        sr.querySelectorAll('.as-disclosure-btn[aria-expanded="false"]').forEach((b) => b.click());
    });
    await wait(600);
    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        Array.from(sr.querySelectorAll('.as-issue button'))
            .find((b) => b.textContent.trim() === 'Explain')?.click();
    });
    await wait(2500);

    const dialog = await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        const head = sr.querySelector('.as-dialog-head');
        if (!head) return null;
        const panel = sr.querySelector('.as-dialog');
        const title = head.querySelector('.as-dialog-title');
        const close = head.querySelector('.as-icon-btn');
        const h = head.getBoundingClientRect();
        const t = title.getBoundingClientRect();
        const c = close.getBoundingClientRect();
        const ts = getComputedStyle(title);
        return {
            rightGap: +(h.right - c.right).toFixed(1),
            buttonCentre: +(c.top + c.height / 2).toFixed(1),
            firstLineCentre: +(t.top + parseFloat(ts.paddingTop) + parseFloat(ts.lineHeight) / 2).toFixed(1),
            focusIsPanel: sr.activeElement === panel,
            hasName: !!panel.getAttribute('aria-labelledby'),
        };
    });

    check('the dialog opens', !!dialog);
    if (dialog) {
        // The close button must reach the header's padding edge. It used to sit
        // against the title, because the reset cancelled its auto margin.
        check('the dialog close button reaches the right edge',
            dialog.rightGap > 10 && dialog.rightGap < 20, `gap=${dialog.rightGap}px`);
        check('the close button aligns with the title first line',
            Math.abs(dialog.buttonCentre - dialog.firstLineCentre) <= 1,
            `off by ${(dialog.buttonCentre - dialog.firstLineCentre).toFixed(1)}px`);
        check('focus lands on the dialog, not a stray link', dialog.focusIsPanel === true);
        check('the dialog has an accessible name', dialog.hasName === true);
    }

    const panelContrast = await page.evaluate(auditContrast, '#accessisense-root', true);
    check('every panel text node meets its contrast threshold on a painted ground',
        panelContrast.failures?.length === 0,
        (panelContrast.failures || []).slice(0, 3)
            .map((f) => `${f.ratio}:1${f.painted ? '' : ' [unpainted]'} "${f.text}"`).join(' | ')
            || `${panelContrast.measured} measured`);

    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        sr.querySelector('[aria-label="Close dialog"]')?.click();
    });
    await wait(400);

    // ---------- Floating launcher ----------
    // Minimise to the launcher, which is where these behaviours live.
    await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        sr.querySelector('[aria-label^="Minimise"]')?.click();
    });
    // Let it mount and settle: a pointerdown landing mid-mount is dropped.
    await wait(1200);

    const fabBox = () => page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        const btn = sr.querySelector('.as-fab-btn');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return {
            top: Math.round(r.top),
            left: Math.round(r.left),
            centreX: Math.round(r.left + r.width / 2),
            centreY: Math.round(r.top + r.height / 2),
            hasDismiss: !!sr.querySelector('.as-fab-dismiss'),
            panelOpen: !!sr.querySelector('.as-shell'),
        };
    });

    const viewportWidth = await page.evaluate(() => window.innerWidth);
    check('the test viewport is the expected width', viewportWidth === 1200, `${viewportWidth}px`);

    // A dialog left open would leave its full-screen backdrop in place, and the
    // backdrop sits at the same z-index as the launcher but later in DOM order —
    // so it would silently swallow every pointer event aimed at the launcher.
    const stray = await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root').shadowRoot;
        const overlay = sr.querySelector('.as-overlay');
        if (!overlay) return null;
        const r = overlay.getBoundingClientRect();
        return { width: Math.round(r.width), height: Math.round(r.height) };
    });
    check('no dialog backdrop is left covering the page', stray === null, JSON.stringify(stray));

    const fabStart = await fabBox();
    check('the launcher appears when the panel is minimised',
        !!fabStart && fabStart.panelOpen === false);
    check('the launcher offers a way to hide itself', fabStart?.hasDismiss === true);

    if (fabStart) {
        // Record what the launcher actually receives, so a drag failure reports
        // whether the events arrived rather than just that nothing moved.
        await page.evaluate(() => {
            const sr = document.getElementById('accessisense-root').shadowRoot;
            const btn = sr.querySelector('.as-fab-btn');
            window.__fabLog = [];
            for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'click']) {
                btn.addEventListener(type, (e) => window.__fabLog.push(
                    `${type}@${Math.round(e.clientX || 0)},${Math.round(e.clientY || 0)}`
                ), true);
            }
        });

        // Pointer drag, past the horizontal midpoint so the near edge is the left.
        await page.mouse.move(fabStart.centreX, fabStart.centreY);
        await page.mouse.down();
        await page.mouse.move(fabStart.centreX - 800, fabStart.centreY + 250, { steps: 16 });
        await page.mouse.up();
        await wait(900);

        const dragged = await fabBox();
        const fabLog = await page.evaluate(() => window.__fabLog || []);
        const eventSummary = fabLog.length
            ? `${fabLog.length} events, first ${fabLog[0]}, last ${fabLog[fabLog.length - 1]}`
            : 'NO pointer events reached the launcher';
        check('the launcher can be dragged',
            Math.abs(dragged.top - (fabStart.top + 250)) < 30,
            `top ${fabStart.top} -> ${dragged.top}; ${eventSummary}`);
        check('a released drag docks to the nearer edge',
            dragged.left === 16, `left ${fabStart.left} -> ${dragged.left}`);

        // A drag must not activate the button it was performed on.
        check('dragging does not open the panel', dragged.panelOpen === false);

        // Keyboard movement: the original was pointer-only, failing 2.1.1/2.5.1.
        await page.evaluate(() => {
            document.getElementById('accessisense-root').shadowRoot.querySelector('.as-fab-btn').focus();
        });
        for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowDown'); await wait(120); }
        await wait(400);
        const nudged = await fabBox();
        check('the launcher moves with the arrow keys',
            nudged.top > dragged.top, `top ${dragged.top} -> ${nudged.top}`);

        await page.keyboard.press('Home');
        await wait(500);
        const homed = await fabBox();
        check('Home returns the launcher to its corner', homed.top === 24);

        // A plain click still opens: the drag threshold must not eat clicks.
        await page.evaluate(() => {
            document.getElementById('accessisense-root').shadowRoot.querySelector('.as-fab-btn').click();
        });
        await wait(900);
        check('a click on the launcher opens the panel',
            (await fabBox())?.panelOpen === true || await page.evaluate(() =>
                !!document.getElementById('accessisense-root').shadowRoot.querySelector('.as-shell')));

        // Dismissal — there was previously no way out of the launcher at all.
        await page.evaluate(() => {
            const sr = document.getElementById('accessisense-root').shadowRoot;
            sr.querySelector('[aria-label^="Minimise"]')?.click();
        });
        await wait(800);
        await page.evaluate(() => {
            document.getElementById('accessisense-root').shadowRoot.querySelector('.as-fab-dismiss').click();
        });
        await wait(700);

        const afterDismiss = await page.evaluate(() => {
            const sr = document.getElementById('accessisense-root').shadowRoot;
            return {
                fab: !!sr.querySelector('.as-fab'),
                panel: !!sr.querySelector('.as-shell'),
                overlays: document.getElementById('accessisense-highlights')?.children.length || 0,
            };
        });
        check('dismissing hides the launcher', afterDismiss.fab === false);
        check('dismissing clears the page highlights too', afterDismiss.overlays === 0);

        // And the toolbar/shortcut must bring it back, not require a reload.
        await send('toggle_sidebar');
        await wait(2500);
        check('the extension can be reopened after being dismissed',
            await page.evaluate(() =>
                !!document.getElementById('accessisense-root').shadowRoot.querySelector('.as-shell')));
    }

    // ---------- Popup ----------
    const popup = await browser.newPage();
    const popupErrors = [];
    popup.on('pageerror', (e) => popupErrors.push(e.message));
    await popup.goto(`chrome-extension://${extensionId}/src/popup/index.html`, { waitUntil: 'load' });
    await wait(1200);
    await popup.evaluate(() => {
        for (const b of document.querySelectorAll('[aria-expanded="false"]')) b.click();
    });
    await wait(600);

    const popupState = await popup.evaluate(() => ({
        heading: document.querySelector('h1')?.textContent,
        lang: document.documentElement.lang,
        status: !!document.querySelector('[role="status"]'),
        controls: document.querySelectorAll('input, select, textarea').length,
        unlabelled: Array.from(document.querySelectorAll('input, select, textarea'))
            .filter((c) => !(c.labels && c.labels.length) && !c.getAttribute('aria-label') && !c.getAttribute('aria-labelledby')).length,
        unnamedButtons: Array.from(document.querySelectorAll('button'))
            .filter((b) => !b.getAttribute('aria-label') && !(b.textContent || '').trim()).length,
    }));
    check('the popup renders', popupState.heading === 'AccessiSense');
    check('the popup declares a language', popupState.lang === 'en');
    check('the popup has a live region', popupState.status === true);
    check('every popup control is labelled',
        popupState.unlabelled === 0, `${popupState.unlabelled}/${popupState.controls} unlabelled`);
    check('every popup button is named', popupState.unnamedButtons === 0);
    check('the popup logs no errors', popupErrors.length === 0, popupErrors.slice(0, 2).join('; '));

    for (const scheme of ['light', 'dark']) {
        await popup.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
        await wait(400);
        const result = await popup.evaluate(auditContrast, '.as-popup', false);
        check(`popup contrast holds in ${scheme} mode`,
            result.failures?.length === 0,
            (result.failures || []).slice(0, 3)
                .map((f) => `${f.ratio}:1${f.painted ? '' : ' [unpainted]'} "${f.text}"`).join(' | ')
                || `${result.measured} text nodes measured`);
    }

    // ---------- A clean page must stay clean ----------
    const cleanPage = await browser.newPage();
    await cleanPage.goto(`${base}/clean.html`, { waitUntil: 'load' });
    await wait(1200);
    const cleanTabs = await sw.evaluate(async () => {
        const list = await chrome.tabs.query({});
        return list.map((t) => ({ id: t.id, url: t.url }));
    });
    const cleanTab = cleanTabs.find((t) => t.url.includes('clean.html'));
    const cleanScan = await sw.evaluate(
        async (tabId) => {
            try {
                return await chrome.tabs.sendMessage(tabId, {
                    action: 'run_scan',
                    wcag: { levels: ['wcag-aa'], version: '2.1', includeBestPractices: true },
                });
            } catch (error) { return { error: error.message }; }
        },
        cleanTab.id
    );
    const cleanFailures = (cleanScan?.issues || []).filter(
        (i) => i.tier !== 'advisory' && i.resultType !== 'incomplete'
    );
    check('a well-formed page scans clean at AA',
        !cleanScan?.error && cleanFailures.length === 0,
        cleanScan?.error || cleanFailures.map((i) => i.id).join(', '));

    check('no page errors from the extension',
        pageErrors.length === 0, pageErrors.slice(0, 2).join('; '));
} catch (error) {
    check('the test run completed', false, error.message);
} finally {
    console.log('\n=== Extension integration checks ===\n');
    let failed = 0;
    for (const { pass, name, detail } of results) {
        console.log(`  ${pass ? 'pass' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
        if (!pass) failed++;
    }
    console.log(`\n  ${results.length - failed}/${results.length} passed\n`);

    await browser.close();
    server.close();
    process.exit(failed ? 1 : 0);
}
