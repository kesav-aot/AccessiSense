/**
 * Downloads, routed through chrome.downloads.
 *
 * Two problems this replaces:
 *
 * 1. The content script created an <a download> in the *host page*, clicked it,
 *    and revoked the object URL synchronously — which fails under a strict
 *    page CSP and can cancel the download outright. The extension already
 *    holds the `downloads` permission.
 *
 * 2. The service worker built its data: URL by accumulating a binary string one
 *    character at a time (`binary += String.fromCharCode(data[i])`) over the
 *    whole encoded report, then calling btoa on it. With base64 screenshots
 *    inlined for three viewports per page, that is millions of string
 *    concatenations and several copies of a multi-megabyte payload live at once
 *    in a memory-constrained worker.
 */

/** btoa over a byte array, in chunks, without quadratic string building. */
export function bytesToBase64(bytes) {
    const CHUNK = 0x8000; // 32k arguments is safely under the apply() limit
    const parts = [];
    for (let i = 0; i < bytes.length; i += CHUNK) {
        parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
    }
    return btoa(parts.join(''));
}

/** Encode text as a base64 data URL. */
export function textToDataUrl(text, mimeType = 'text/html') {
    const bytes = new TextEncoder().encode(text);
    return `data:${mimeType};charset=utf-8;base64,${bytesToBase64(bytes)}`;
}

/**
 * Chrome refuses very large data: URLs. Above this, tell the user rather than
 * letting the download fail with no explanation.
 */
const MAX_DATA_URL_BYTES = 30 * 1024 * 1024;

/**
 * Save text to the user's downloads folder.
 *
 * Prefers a blob URL (available wherever URL.createObjectURL exists — an
 * offscreen document or a normal page) and falls back to a data URL in a
 * service worker, which has no createObjectURL.
 *
 * @param {Object} options
 * @param {string} options.content
 * @param {string} options.filename
 * @param {string} [options.mimeType]
 * @param {boolean} [options.saveAs]
 * @returns {Promise<{success: boolean, downloadId?: number, error?: string, bytes?: number}>}
 */
export async function saveTextFile({ content, filename, mimeType = 'text/html', saveAs = false }) {
    if (typeof content !== 'string' || !content) {
        return { success: false, error: 'Nothing to download.' };
    }

    const bytes = new TextEncoder().encode(content);

    let url;
    let revoke = null;

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob !== 'undefined') {
        const blob = new Blob([bytes], { type: `${mimeType};charset=utf-8` });
        url = URL.createObjectURL(blob);
        revoke = () => URL.revokeObjectURL(url);
    } else {
        if (bytes.length > MAX_DATA_URL_BYTES) {
            return {
                success: false,
                bytes: bytes.length,
                error: `Report is ${(bytes.length / 1024 / 1024).toFixed(1)} MB, which is too large to download this way. Scan fewer pages, or turn off screenshot capture.`,
            };
        }
        url = `data:${mimeType};charset=utf-8;base64,${bytesToBase64(bytes)}`;
    }

    try {
        const downloadId = await chrome.downloads.download({ url, filename, saveAs });
        // Revoke only once the download has actually started or finished;
        // revoking immediately after the call can cancel it.
        if (revoke) scheduleRevoke(downloadId, revoke);
        return { success: true, downloadId, bytes: bytes.length };
    } catch (error) {
        if (revoke) revoke();
        return { success: false, error: error?.message || 'Download failed.', bytes: bytes.length };
    }
}

/** Release the blob URL when the download reaches a terminal state. */
function scheduleRevoke(downloadId, revoke) {
    if (!chrome.downloads?.onChanged) {
        setTimeout(revoke, 60_000);
        return;
    }
    const listener = (delta) => {
        if (delta.id !== downloadId) return;
        const state = delta.state?.current;
        if (state === 'complete' || state === 'interrupted') {
            chrome.downloads.onChanged.removeListener(listener);
            revoke();
        }
    };
    chrome.downloads.onChanged.addListener(listener);
    // Safety net, in case the event never arrives.
    setTimeout(() => {
        chrome.downloads.onChanged.removeListener(listener);
        revoke();
    }, 120_000);
}

/** A filesystem-safe filename with a sortable timestamp. */
export function buildFilename(prefix, extension) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `${prefix}-${stamp}.${extension}`;
}
