import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * Chrome's sandbox is a security boundary, and this tool renders untrusted
 * pages — so it must stay on wherever it can. CI could not start it at all
 * (Ubuntu 23.10+ restricts unprivileged user namespaces), and the tempting fix
 * is to pass --no-sandbox unconditionally. That would silently remove the
 * boundary on developers' machines too. These tests pin the narrower rule:
 * drop the sandbox only when the OS genuinely refuses to provide one.
 */

const launches = [];
let behaviour;

vi.mock('puppeteer', () => ({
    default: {
        launch: async (options) => {
            launches.push(options);
            const outcome = behaviour(launches.length, options);
            if (outcome instanceof Error) throw outcome;
            return { fake: true, attempt: launches.length };
        },
    },
}));

const SANDBOX_ERROR = new Error(
    'Failed to launch the browser process!\n' +
    '[2920:2920:FATAL:zygote_host_impl_linux.cc:128] No usable sandbox! ' +
    'If you are running on Ubuntu 23.10+ ...'
);

let warn;

beforeEach(() => {
    launches.length = 0;
    behaviour = () => null;
    delete process.env.ACCESSISENSE_NO_SANDBOX;
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const hasNoSandbox = (options) => (options.args || []).includes('--no-sandbox');

describe('launchBrowser', () => {
    it('keeps the sandbox when the platform allows it', async () => {
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        const result = await launchBrowser({ headless: true, args: ['--no-first-run'] });

        expect(result.sandboxed).toBe(true);
        expect(launches).toHaveLength(1);
        expect(hasNoSandbox(launches[0])).toBe(false);
        expect(warn).not.toHaveBeenCalled();
    });

    it('retries without the sandbox when the OS refuses to provide one', async () => {
        behaviour = (attempt) => (attempt === 1 ? SANDBOX_ERROR : null);
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        const result = await launchBrowser({ headless: true });

        expect(result.sandboxed).toBe(false);
        expect(launches).toHaveLength(2);
        expect(hasNoSandbox(launches[0])).toBe(false);
        expect(hasNoSandbox(launches[1])).toBe(true);
        expect(launches[1].args).toContain('--disable-setuid-sandbox');
    });

    it('says out loud that the sandbox was dropped', async () => {
        behaviour = (attempt) => (attempt === 1 ? SANDBOX_ERROR : null);
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        await launchBrowser({});

        const text = warn.mock.calls.flat().join(' ');
        expect(text).toMatch(/WITHOUT its sandbox/);
        // And how to get it back, rather than just that it is gone.
        expect(text).toMatch(/apparmor_restrict_unprivileged_userns/);
    });

    it('does not mask an unrelated launch failure', async () => {
        // Retrying without the sandbox here would hide the real cause — a
        // missing browser, a bad flag, no display.
        const other = new Error('Could not find Chrome (ver. 148). Run `npx puppeteer browsers install`.');
        behaviour = () => other;
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');

        await expect(launchBrowser({})).rejects.toThrow(/Could not find Chrome/);
        expect(launches).toHaveLength(1);
    });

    it('honours an explicit opt-out without a failed first attempt', async () => {
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        const result = await launchBrowser({}, { noSandbox: true });

        expect(result.sandboxed).toBe(false);
        expect(launches).toHaveLength(1);
        expect(hasNoSandbox(launches[0])).toBe(true);
    });

    it('honours ACCESSISENSE_NO_SANDBOX, for images that cannot be reconfigured', async () => {
        process.env.ACCESSISENSE_NO_SANDBOX = '1';
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        const result = await launchBrowser({});

        expect(result.sandboxed).toBe(false);
        expect(hasNoSandbox(launches[0])).toBe(true);
    });

    it('ignores a falsy env value', async () => {
        process.env.ACCESSISENSE_NO_SANDBOX = '0';
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        const result = await launchBrowser({});
        expect(result.sandboxed).toBe(true);
    });

    it('keeps the caller args on the retry', async () => {
        behaviour = (attempt) => (attempt === 1 ? SANDBOX_ERROR : null);
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        await launchBrowser({ args: ['--load-extension=/tmp/dist', '--no-first-run'] });

        expect(launches[1].args).toContain('--load-extension=/tmp/dist');
        expect(launches[1].args).toContain('--no-first-run');
    });

    it('recognises the namespace variant of the failure', async () => {
        behaviour = (attempt) => (attempt === 1
            ? new Error('Failed to move to new namespace: PID namespaces supported, Network namespace supported')
            : null);
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        expect((await launchBrowser({})).sandboxed).toBe(false);
    });

    it('can stay quiet when the caller is emitting machine-readable output', async () => {
        behaviour = (attempt) => (attempt === 1 ? SANDBOX_ERROR : null);
        const { launchBrowser } = await import('../scripts/launchBrowser.mjs');
        await launchBrowser({}, { quiet: true });
        expect(warn).not.toHaveBeenCalled();
    });
});
