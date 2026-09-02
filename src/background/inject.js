/**
 * Content-script injection, in one place.
 *
 * There were two copies of this logic — one here and one inlined in
 * MultiPageScanner.prepareTab() — and only one of them was fixed. The crawler's
 * copy passed `files: ['src/content/index.jsx']`, the *source* path, which
 * Chrome rejects outright:
 *
 *   Could not load file 'src/content/index.jsx' for content script, content
 *   scripts can only be loaded from supported JavaScript files such as .js files
 *
 * The bundler emits a content-hashed filename, so the only correct source for
 * that path is the packed manifest.
 */

/** Cached so a crawl of twenty pages does not re-read the manifest twenty times. */
let declaredScripts = null;

/**
 * The built content-script files, as declared in the packed manifest.
 * @returns {string[]}
 */
export function getContentScriptFiles() {
    if (declaredScripts) return declaredScripts;
    const scripts = chrome.runtime.getManifest().content_scripts || [];
    declaredScripts = scripts.flatMap((entry) => entry.js || []);
    return declaredScripts;
}

/**
 * True when the tab already has a live bootstrap.
 * @param {number} tabId
 * @returns {Promise<boolean>}
 */
export async function isContentScriptReady(tabId) {
    try {
        const response = await chrome.tabs.sendMessage(tabId, { action: 'ping' });
        return response?.ready === true;
    } catch {
        // No receiver: expected on a tab opened before the extension loaded.
        return false;
    }
}

/**
 * Make sure the audit script is running in a tab.
 *
 * @param {number} tabId
 * @param {{force?: boolean}} [options] - force skips the readiness probe
 * @returns {Promise<{ok: boolean, alreadyLoaded?: boolean, injected?: boolean, error?: string}>}
 */
export async function ensureContentScript(tabId, options = {}) {
    if (!options.force && (await isContentScriptReady(tabId))) {
        return { ok: true, alreadyLoaded: true };
    }

    const files = getContentScriptFiles();
    if (files.length === 0) {
        return { ok: false, error: 'No content script is declared in the manifest.' };
    }

    try {
        await chrome.scripting.executeScript({ target: { tabId }, files });
    } catch (error) {
        return {
            ok: false,
            error: `${error?.message || 'Injection failed'}. Some pages — browser settings, the Chrome Web Store, and sites with a restrictive policy — do not allow it.`,
        };
    }

    // Injecting is not the same as being ready: confirm the listener answers
    // before reporting success, so a caller never sends into a dead port.
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
        if (await isContentScriptReady(tabId)) return { ok: true, injected: true };
        await new Promise((resolve) => setTimeout(resolve, 150));
    }

    return { ok: false, error: 'The audit script was injected but did not respond.' };
}
