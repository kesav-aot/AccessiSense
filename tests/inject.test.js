import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Injection must use the *built* content-script path from the packed manifest.
 *
 * The crawler hardcoded `src/content/index.jsx` — the source path — and Chrome
 * refused it with "content scripts can only be loaded from supported
 * JavaScript files", so every page of every multi-page scan failed. The unit
 * suite could not catch it because nothing asserted which path was passed.
 */

const BUILT_PATH = 'assets/index.jsx-loader-ww9tKBhX.js';

/** Remove comments, so a comment describing a past bug is not read as the bug. */
const stripComments = (source) =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

let executed;
let pingResponds;

beforeEach(() => {
    executed = [];
    pingResponds = false;
    vi.resetModules();

    globalThis.chrome = {
        runtime: {
            getManifest: () => ({
                content_scripts: [{ matches: ['http://*/*'], js: [BUILT_PATH] }],
            }),
        },
        tabs: {
            sendMessage: vi.fn(async (tabId, message) => {
                if (message.action !== 'ping') throw new Error('unexpected message');
                if (!pingResponds) throw new Error('Could not establish connection.');
                return { ready: true };
            }),
        },
        scripting: {
            executeScript: vi.fn(async (args) => {
                executed.push(args);
                // Injecting makes the bootstrap live.
                pingResponds = true;
                return [];
            }),
        },
    };
});

describe('content-script injection', () => {
    it('injects the built path from the manifest, never a source path', async () => {
        const { ensureContentScript } = await import('../src/background/inject.js');
        const result = await ensureContentScript(7);

        expect(result.ok).toBe(true);
        expect(executed).toHaveLength(1);
        expect(executed[0].files).toEqual([BUILT_PATH]);

        // The specific regression: a .jsx source path is not loadable by Chrome.
        for (const file of executed[0].files) {
            expect(file, file).not.toMatch(/\.jsx$/);
            expect(file, file).not.toMatch(/^src\//);
            expect(file, file).toMatch(/\.js$/);
        }
    });

    it('targets the requested tab', async () => {
        const { ensureContentScript } = await import('../src/background/inject.js');
        await ensureContentScript(42);
        expect(executed[0].target).toEqual({ tabId: 42 });
    });

    it('skips injection when the bootstrap already answers', async () => {
        pingResponds = true;
        const { ensureContentScript } = await import('../src/background/inject.js');
        const result = await ensureContentScript(7);
        expect(result).toMatchObject({ ok: true, alreadyLoaded: true });
        expect(executed).toHaveLength(0);
    });

    it('confirms readiness after injecting, not just that the call returned', async () => {
        // Injection succeeding is not the same as the listener being live.
        chrome.scripting.executeScript = vi.fn(async (args) => { executed.push(args); return []; });
        const { ensureContentScript } = await import('../src/background/inject.js');
        const result = await ensureContentScript(7);
        expect(result.ok).toBe(false);
        expect(result.error).toMatch(/did not respond/i);
    }, 10_000);

    it('reports a refusal with guidance rather than throwing', async () => {
        chrome.scripting.executeScript = vi.fn(async () => {
            throw new Error('Cannot access contents of the page');
        });
        const { ensureContentScript } = await import('../src/background/inject.js');
        const result = await ensureContentScript(7);
        expect(result.ok).toBe(false);
        expect(result.error).toMatch(/Cannot access contents/);
        expect(result.error).toMatch(/do not allow it/);
    });

    it('reports a manifest with no content script declared', async () => {
        chrome.runtime.getManifest = () => ({});
        const { ensureContentScript } = await import('../src/background/inject.js');
        const result = await ensureContentScript(7);
        expect(result.ok).toBe(false);
        expect(result.error).toMatch(/No content script is declared/);
    });

    it('the crawler uses the shared injector rather than its own copy', async () => {
        const fs = await import('node:fs');
        const source = fs.readFileSync('src/components/MultiPageScanner.js', 'utf8');
        // Comments legitimately describe the old bug, so only executable code
        // is checked for the source path.
        expect(stripComments(source)).not.toMatch(/src\/content\/index\.jsx/);
        expect(source).toMatch(/from '\.\.\/background\/inject\.js'/);
    });

    it('no module hardcodes a .jsx content-script path', async () => {
        const fs = await import('node:fs');
        const path = await import('node:path');
        const offenders = [];
        const walk = (dir) => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, entry.name);
                if (entry.isDirectory()) { walk(full); continue; }
                if (!/\.(js|jsx)$/.test(entry.name)) continue;
                const text = stripComments(fs.readFileSync(full, 'utf8'));
                // An executeScript files array must never reference source.
                if (/files:\s*\[\s*['"]src\//.test(text)) offenders.push(full);
            }
        };
        walk('src');
        expect(offenders).toEqual([]);
    });
});
