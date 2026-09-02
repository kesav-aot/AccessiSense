/**
 * Element highlighting.
 *
 * Overlays used to be positioned once from a single getBoundingClientRect()
 * with no observers, so every box went stale after any scroll of a container,
 * resize, font load or DOM change — and they were appended straight into the
 * host page's <body>.
 *
 * Now: one container, positions recomputed on scroll, resize and mutation
 * through a single rAF-throttled pass, and a `reveal` helper so a finding in
 * the panel can actually take you to the element it describes.
 */

import { SEVERITY, severityOf } from '../design/tokens.js';

const CONTAINER_ID = 'accessisense-highlights';

let container = null;
let tracked = [];
let rafHandle = null;
let observers = [];

/** The layer overlays live in. Kept out of the page's own layout flow. */
function ensureContainer() {
    if (container && container.isConnected) return container;

    container = document.createElement('div');
    container.id = CONTAINER_ID;
    Object.assign(container.style, {
        position: 'absolute',
        top: '0',
        left: '0',
        width: '0',
        height: '0',
        margin: '0',
        padding: '0',
        border: '0',
        pointerEvents: 'none',
        zIndex: '2147483640',
    });
    container.setAttribute('aria-hidden', 'true');
    document.body.appendChild(container);
    return container;
}

/** Recompute every overlay's box from its element's live rect. */
function reposition() {
    rafHandle = null;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    for (const entry of tracked) {
        const { element, overlay, label } = entry;

        if (!element.isConnected) {
            overlay.style.display = 'none';
            continue;
        }

        const rect = element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
            overlay.style.display = 'none';
            continue;
        }

        overlay.style.display = 'block';
        overlay.style.top = `${rect.top + scrollY}px`;
        overlay.style.left = `${rect.left + scrollX}px`;
        overlay.style.width = `${rect.width}px`;
        overlay.style.height = `${rect.height}px`;

        if (label) {
            // Flip the label inside the viewport when the element is at the top.
            label.style.top = rect.top < 20 ? '100%' : 'auto';
            label.style.bottom = rect.top < 20 ? 'auto' : '100%';
        }
    }
}

function scheduleReposition() {
    if (rafHandle !== null) return;
    rafHandle = requestAnimationFrame(reposition);
}

function attachObservers() {
    detachObservers();

    window.addEventListener('scroll', scheduleReposition, { passive: true, capture: true });
    window.addEventListener('resize', scheduleReposition, { passive: true });
    observers.push(() => {
        window.removeEventListener('scroll', scheduleReposition, { capture: true });
        window.removeEventListener('resize', scheduleReposition);
    });

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(scheduleReposition);
        for (const { element } of tracked) {
            try { ro.observe(element); } catch { /* detached */ }
        }
        try { ro.observe(document.documentElement); } catch { /* ignore */ }
        observers.push(() => ro.disconnect());
    }

    if (typeof MutationObserver !== 'undefined') {
        const mo = new MutationObserver(scheduleReposition);
        try {
            mo.observe(document.body, {
                attributes: true,
                childList: true,
                subtree: true,
                attributeFilter: ['class', 'style', 'hidden'],
            });
            observers.push(() => mo.disconnect());
        } catch { /* ignore */ }
    }

    // Web fonts land after first paint and shift everything.
    if (document.fonts?.ready) {
        document.fonts.ready.then(scheduleReposition).catch(() => {});
    }
}

function detachObservers() {
    for (const dispose of observers) {
        try { dispose(); } catch { /* ignore */ }
    }
    observers = [];
}

/**
 * Draw an overlay per affected element.
 *
 * @param {Array} issues
 * @param {{showLabels?: boolean, limit?: number}} [options]
 * @returns {{drawn: number, missing: number}}
 */
export function highlightIssues(issues, options = {}) {
    const { limit = 300, labelThreshold = 25 } = options;
    clearHighlights({ immediate: true });

    // On a page with many findings, per-overlay labels overlap into an
    // unreadable mass and the accumulated background tint obscures the content
    // being audited. Above the threshold, keep the outlines and drop the labels.
    const totalNodes = (issues || []).reduce((sum, i) => sum + (i.nodes?.length || 0), 0);
    const showLabels = options.showLabels ?? totalNodes <= labelThreshold;

    const layer = ensureContainer();
    let drawn = 0;
    let missing = 0;

    for (const issue of issues || []) {
        const token = severityOf(issue);
        const key = Object.keys(SEVERITY).find((k) => SEVERITY[k] === token) || 'minor';

        for (const node of issue.nodes || []) {
            if (drawn >= limit) break;

            const selector = Array.isArray(node.target) ? node.target[0] : node.target;
            let element = null;
            try {
                element = selector ? document.querySelector(selector) : null;
            } catch {
                // An invalid selector is a bug in selector generation, not the page.
                element = null;
            }

            if (!element) { missing++; continue; }

            const overlay = document.createElement('div');
            Object.assign(overlay.style, {
                position: 'absolute',
                boxSizing: 'border-box',
                pointerEvents: 'none',
                borderRadius: '2px',
                border: `2px solid ${token.color}`,
                // A dashed outline for needs-review, so the two are
                // distinguishable without relying on hue.
                borderStyle: key === 'review' ? 'dashed' : 'solid',
                // A light tint: fills accumulate where overlays overlap.
                backgroundColor: `${token.color}12`,
            });
            overlay.dataset.severity = key;

            let label = null;
            if (showLabels) {
                label = document.createElement('span');
                label.textContent = `${token.glyph} ${issue.id}`;
                Object.assign(label.style, {
                    position: 'absolute',
                    bottom: '100%',
                    left: '0',
                    background: token.color,
                    color: token.onColor,
                    font: '600 11px/1.4 system-ui, sans-serif',
                    padding: '1px 5px',
                    borderRadius: '2px 2px 0 0',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                });
                overlay.appendChild(label);
            }

            layer.appendChild(overlay);
            tracked.push({ element, overlay, label });
            drawn++;
        }
    }

    if (tracked.length) {
        reposition();
        attachObservers();
    }

    return { drawn, missing };
}

/** Remove every overlay and stop observing. */
export function clearHighlights(options = {}) {
    detachObservers();
    if (rafHandle !== null) {
        cancelAnimationFrame(rafHandle);
        rafHandle = null;
    }
    tracked = [];

    const existing = document.getElementById(CONTAINER_ID);
    if (!existing) return;

    if (options.immediate) {
        existing.remove();
        container = null;
        return;
    }

    existing.remove();
    container = null;
}

/**
 * Scroll an element into view and mark it, so a finding in the panel leads
 * back to the thing it is about. The panel previously had no way to do this.
 *
 * @param {string} selector
 * @returns {{ok: boolean, reason?: string}}
 */
export function revealElement(selector) {
    let element;
    try {
        element = selector ? document.querySelector(selector) : null;
    } catch {
        return { ok: false, reason: 'The stored selector for this element is not valid.' };
    }
    if (!element) {
        return { ok: false, reason: 'That element is no longer on the page. Re-run the scan.' };
    }

    element.scrollIntoView({
        // Respect the user's motion preference.
        behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'center',
        inline: 'nearest',
    });

    const layer = ensureContainer();
    const pulse = document.createElement('div');
    Object.assign(pulse.style, {
        position: 'absolute',
        pointerEvents: 'none',
        border: '3px solid #2563eb',
        borderRadius: '3px',
        boxShadow: '0 0 0 4px rgba(37, 99, 235, 0.25)',
    });
    layer.appendChild(pulse);

    const place = () => {
        const rect = element.getBoundingClientRect();
        pulse.style.top = `${rect.top + window.scrollY}px`;
        pulse.style.left = `${rect.left + window.scrollX}px`;
        pulse.style.width = `${rect.width}px`;
        pulse.style.height = `${rect.height}px`;
    };
    place();

    // Follow the element while the smooth scroll runs.
    let frames = 0;
    const follow = () => {
        place();
        if (++frames < 60) requestAnimationFrame(follow);
        else pulse.remove();
    };
    requestAnimationFrame(follow);

    return { ok: true };
}
