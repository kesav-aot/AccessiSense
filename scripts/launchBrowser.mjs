/**
 * Chrome launcher, shared by the CLI and the extension verifier.
 *
 * Chrome's sandbox is a real security boundary: this tool loads arbitrary,
 * untrusted web pages, and the sandbox is what stops a renderer compromise from
 * reaching the rest of the machine. So it stays **on** by default.
 *
 * Some environments cannot provide it. Ubuntu 23.10+ (and the GitHub Actions
 * runners built on it) restrict unprivileged user namespaces through AppArmor,
 * and Chrome then aborts at startup with:
 *
 *   FATAL ... No usable sandbox!
 *
 * Rather than passing `--no-sandbox` everywhere — which silently removes that
 * boundary on developers' own machines too — this detects that specific failure,
 * retries without the sandbox, and says clearly what was given up. The better
 * fix in CI is to allow user namespaces so the sandbox works; see
 * .github/workflows/ci.yml.
 */

/** Chrome's message when the OS will not let it build a sandbox. */
const SANDBOX_FAILURE = /No usable sandbox|Failed to move to new namespace|clone\(\) returned|namespace sandbox/i;

/** Explicit opt-out, for Docker images and CI that cannot be reconfigured. */
export function sandboxDisabledByEnv() {
    const value = process.env.ACCESSISENSE_NO_SANDBOX;
    return value === '1' || value === 'true';
}

/**
 * Launch Chrome, falling back to a sandbox-less launch only if the sandbox
 * genuinely cannot start.
 *
 * @param {import('puppeteer').PuppeteerLaunchOptions} options
 * @param {{noSandbox?: boolean, quiet?: boolean}} [control]
 * @returns {Promise<{browser: import('puppeteer').Browser, sandboxed: boolean}>}
 */
export async function launchBrowser(options = {}, control = {}) {
    const { default: puppeteer } = await import('puppeteer');

    const baseArgs = options.args || [];
    const wantsNoSandbox = control.noSandbox || sandboxDisabledByEnv();

    const attempt = (extraArgs) => puppeteer.launch({
        ...options,
        args: [...baseArgs, ...extraArgs],
    });

    // `--no-sandbox` disables the setuid/namespace sandbox; `--disable-setuid-sandbox`
    // covers the older mechanism. Both are needed to cover every Linux variant.
    const NO_SANDBOX_ARGS = ['--no-sandbox', '--disable-setuid-sandbox'];

    if (wantsNoSandbox) {
        if (!control.quiet) warnUnsandboxed('requested explicitly');
        return { browser: await attempt(NO_SANDBOX_ARGS), sandboxed: false };
    }

    try {
        return { browser: await attempt([]), sandboxed: true };
    } catch (error) {
        const message = error?.message || String(error);
        if (!SANDBOX_FAILURE.test(message)) {
            // Not a sandbox problem — a missing browser, a bad flag, no display.
            // Retrying without the sandbox would only obscure the real cause.
            throw error;
        }

        if (!control.quiet) {
            warnUnsandboxed('this operating system will not allow one to start');
        }
        return { browser: await attempt(NO_SANDBOX_ARGS), sandboxed: false };
    }
}

function warnUnsandboxed(reason) {
    console.warn(
        `\nAccessiSense: running Chrome WITHOUT its sandbox — ${reason}.\n` +
        '  The pages being scanned are untrusted, so this weakens the isolation\n' +
        '  between them and this machine. It is acceptable in a disposable CI\n' +
        '  container; avoid it on a workstation.\n' +
        '  On Ubuntu 23.10+ the sandbox can be restored with:\n' +
        '    sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0\n'
    );
}
