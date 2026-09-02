#!/usr/bin/env node

/**
 * Prove the *release artefact* installs and works.
 *
 * `npm run verify:extension` loads `dist/` directly. That is not the thing
 * users get: they get the zip. A packaging mistake — the manifest one level
 * too deep, an icon path that resolves in dist but not once unzipped, a file
 * missed by the archiver — passes every other gate and produces a release that
 * will not load.
 *
 * So this unzips the artefact into a clean directory and loads *that* into
 * Chrome, which is exactly what "Load unpacked" does.
 *
 * Run: npm run verify:package   (after `npm run package`)
 */

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './launchBrowser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE_DIR = path.join(ROOT, 'release');
const FIXTURES = path.join(ROOT, 'tests/fixtures');

const results = [];
const check = (name, pass, detail = '') => results.push({ pass, name, detail });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Locate the artefact ----------
let zipPath = process.argv[2];
if (!zipPath) {
    let entries = [];
    try {
        entries = fs.readdirSync(RELEASE_DIR).filter((f) => f.endsWith('.zip'));
    } catch { /* no release dir */ }
    if (entries.length === 0) {
        console.error('No zip found in release/. Run `npm run package` first.');
        process.exit(2);
    }
    zipPath = path.join(RELEASE_DIR, entries.sort().reverse()[0]);
}

if (!fs.existsSync(zipPath)) {
    console.error(`${zipPath} does not exist.`);
    process.exit(2);
}

// ---------- Unpack, exactly as a user would ----------
const unpacked = fs.mkdtempSync(path.join(os.tmpdir(), 'accessisense-pkg-'));
try {
    execFileSync('unzip', ['-q', zipPath, '-d', unpacked]);
} catch (error) {
    console.error(`Could not unzip the artefact: ${error.message}`);
    process.exit(2);
}

console.log(`Artefact: ${path.basename(zipPath)}`);
console.log(`Unpacked: ${unpacked}\n`);

// The manifest must be at the root of the unpacked tree, not nested.
check('manifest.json sits at the archive root',
    fs.existsSync(path.join(unpacked, 'manifest.json')),
    fs.readdirSync(unpacked).join(', '));

let manifest = null;
try {
    manifest = JSON.parse(fs.readFileSync(path.join(unpacked, 'manifest.json'), 'utf8'));
} catch { /* reported by the check above */ }

if (manifest) {
    // Every path the manifest names must exist in the unpacked tree. A missing
    // one shows up as a broken install, not a build error.
    const referenced = [
        ...Object.values(manifest.icons || {}),
        manifest.background?.service_worker,
        manifest.action?.default_popup,
        ...(manifest.content_scripts || []).flatMap((entry) => entry.js || []),
    ].filter(Boolean);

    const missing = referenced.filter((rel) => !fs.existsSync(path.join(unpacked, rel)));
    check('every file the manifest references is present',
        missing.length === 0, missing.join(', ') || `${referenced.length} checked`);
}

// ---------- Serve a fixture ----------
const server = http.createServer((req, res) => {
    let body = null;
    try { body = fs.readFileSync(path.join(FIXTURES, 'broken.html')); } catch { /* missing */ }
    if (body) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(body);
    } else {
        res.writeHead(404);
        res.end('not found');
    }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

// ---------- Load it, as "Load unpacked" does ----------
const { browser } = await launchBrowser({
    headless: true,
    args: [
        `--disable-extensions-except=${unpacked}`,
        `--load-extension=${unpacked}`,
        '--no-first-run',
    ],
});

try {
    let target = null;
    for (let i = 0; i < 40 && !target; i++) {
        target = browser.targets().find((t) => t.type() === 'service_worker');
        if (!target) await wait(250);
    }
    check('the service worker starts from the packaged build', !!target);
    if (!target) throw new Error('The service worker never started.');

    const sw = await target.worker();
    const extensionId = new URL(target.url()).host;

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 800 });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
    await wait(1500);

    const tabs = await sw.evaluate(async () => {
        const list = await chrome.tabs.query({});
        return list.map((t) => t.id);
    });
    const tabId = tabs[tabs.length - 1];

    const pong = await sw.evaluate(async (id) => {
        try { return await chrome.tabs.sendMessage(id, { action: 'ping' }); }
        catch (error) { return { error: error.message }; }
    }, tabId);
    check('the content script answers ping', pong?.ready === true, JSON.stringify(pong));

    await sw.evaluate(async (id) => chrome.tabs.sendMessage(id, { action: 'toggle_sidebar' }), tabId);
    await wait(5000);

    const panel = await page.evaluate(() => {
        const sr = document.getElementById('accessisense-root')?.shadowRoot;
        return {
            shell: !!sr?.querySelector('.as-shell'),
            meter: !!sr?.querySelector('.as-meter'),
            tabs: sr?.querySelectorAll('[role="tab"]').length || 0,
        };
    });
    check('the panel opens', panel.shell === true);
    check('a scan runs and renders its result', panel.meter === true);
    check('the panel is fully built', panel.tabs === 4, `tabs=${panel.tabs}`);

    const popup = await browser.newPage();
    const popupErrors = [];
    popup.on('pageerror', (e) => popupErrors.push(e.message));
    await popup.goto(`chrome-extension://${extensionId}/src/popup/index.html`, { waitUntil: 'load' });
    await wait(1000);
    check('the popup loads',
        (await popup.evaluate(() => document.querySelector('h1')?.textContent)) === 'AccessiSense');
    check('the popup logs no errors', popupErrors.length === 0, popupErrors.slice(0, 2).join('; '));

    // Icons are fetched through the extension origin, which is how Chrome
    // resolves them for the toolbar — a path that works on disk can still 404.
    const icons = await popup.evaluate(async () => {
        const declared = chrome.runtime.getManifest().icons || {};
        const out = {};
        for (const [size, rel] of Object.entries(declared)) {
            try {
                const res = await fetch(chrome.runtime.getURL(rel));
                out[size] = res.ok ? 'ok' : `HTTP ${res.status}`;
            } catch (error) {
                out[size] = error.message;
            }
        }
        return out;
    });
    check('every declared icon resolves over the extension origin',
        Object.values(icons).every((v) => v === 'ok'), JSON.stringify(icons));

    check('no page errors from the packaged extension',
        pageErrors.length === 0, pageErrors.slice(0, 2).join('; '));
} catch (error) {
    check('the packaged extension ran', false, error.message);
} finally {
    console.log('=== Packaged artefact checks ===\n');
    let failed = 0;
    for (const { pass, name, detail } of results) {
        console.log(`  ${pass ? 'pass' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
        if (!pass) failed++;
    }
    console.log(`\n  ${results.length - failed}/${results.length} passed\n`);

    await browser.close();
    server.close();
    fs.rmSync(unpacked, { recursive: true, force: true });
    process.exit(failed ? 1 : 0);
}
