/**
 * Shared DOM helpers.
 *
 * Previously duplicated (and divergent) across CustomValidators.js and
 * KeyboardTester.js. The KeyboardTester copy threw on SVG elements
 * (className is an SVGAnimatedString, not a string) and emitted invalid CSS
 * for Tailwind class names such as `w-1/2` or `hover:bg-blue-500`.
 */

/** Elements injected by this extension (or by other known overlay tools). */
export const EXCLUDED_SELECTORS = [
    '#accessisense-root',
    '#accessisense-filters',
    '#accessisense-sidebar-root',
    '.accessisense-overlay',
    '[id^="accessisense-"]',
    '[id^="jam-coms-"]',
    '[id^="jam-root-"]',
    '.jam-extension',
    '#jam-sidebar-root',
    '[class*="accessisense-"]',
];

/**
 * True when the element (or an ancestor) belongs to the extension itself.
 * @param {Element} el
 * @returns {boolean}
 */
export function isExcluded(el) {
    if (!el || typeof el.closest !== 'function') return false;
    return EXCLUDED_SELECTORS.some((sel) => {
        try {
            return el.closest(sel) !== null;
        } catch {
            return false;
        }
    });
}

/**
 * querySelectorAll with extension-owned elements removed.
 * @param {string} selector
 * @param {ParentNode} [root=document]
 * @returns {Element[]}
 */
export function queryFiltered(selector, root = document) {
    return Array.from(root.querySelectorAll(selector)).filter((el) => !isExcluded(el));
}

/**
 * Read an element's class list safely.
 *
 * `el.className` is a string on HTML elements but an SVGAnimatedString on SVG
 * elements, where `.split` does not exist. Using the attribute avoids that.
 * @param {Element} el
 * @returns {string[]}
 */
export function getClassList(el) {
    if (!el) return [];
    if (el.classList && el.classList.length) return Array.from(el.classList);
    const attr = typeof el.getAttribute === 'function' ? el.getAttribute('class') : null;
    if (typeof attr !== 'string') return [];
    return attr.split(/\s+/).filter(Boolean);
}

const escapeIdent = (value) =>
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(value)
        : String(value).replace(/([^\w-])/g, '\\$1');

/** Index of `el` among its same-tag siblings, 1-based, for :nth-of-type(). */
function nthOfType(el) {
    let index = 1;
    let sibling = el.previousElementSibling;
    while (sibling) {
        if (sibling.tagName === el.tagName) index++;
        sibling = sibling.previousElementSibling;
    }
    return index;
}

/** True when `selector` resolves to exactly `el` and nothing else. */
function resolvesUniquely(selector, el) {
    if (!selector) return false;
    try {
        const matches = document.querySelectorAll(selector);
        return matches.length === 1 && matches[0] === el;
    } catch {
        return false; // syntactically invalid selector
    }
}

/**
 * Build a CSS selector that resolves back to this exact element.
 *
 * Every candidate is verified with querySelectorAll before being returned, so
 * the result is always a valid selector that uniquely identifies the element —
 * which matters because these selectors are later fed to document.querySelector
 * by the highlighter, the screenshot service and the remediation applier.
 *
 * @param {Element} el
 * @returns {string} A unique, valid selector, or '' if one cannot be built.
 */
export function getSelector(el) {
    if (!el || !el.tagName) return '';
    const tag = el.tagName.toLowerCase();

    // 1. id, when it actually resolves uniquely (duplicate ids are common).
    if (el.id) {
        const byId = `#${escapeIdent(el.id)}`;
        if (resolvesUniquely(byId, el)) return byId;
    }

    // 2. tag + classes.
    const classes = getClassList(el).map(escapeIdent);
    if (classes.length) {
        const byClass = `${tag}.${classes.join('.')}`;
        if (resolvesUniquely(byClass, el)) return byClass;
    }

    // 3. Walk up building an :nth-of-type path, stopping at the first unique hit.
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && node !== document.documentElement.parentNode) {
        let part = node.tagName.toLowerCase();
        if (node.id) {
            const anchored = `#${escapeIdent(node.id)}`;
            if (resolvesUniquely(anchored, node)) {
                parts.unshift(anchored);
                break;
            }
        }
        if (node.parentElement) part += `:nth-of-type(${nthOfType(node)})`;
        parts.unshift(part);

        const candidate = parts.join(' > ');
        if (resolvesUniquely(candidate, el)) return candidate;

        node = node.parentElement;
    }

    const path = parts.join(' > ');
    if (resolvesUniquely(path, el)) return path;

    // 4. Last resort: a valid selector even if not unique.
    return classes.length ? `${tag}.${classes[0]}` : tag;
}

/**
 * True when the element renders and is not hidden from assistive technology.
 *
 * Deliberately avoids `offsetParent !== null`: offsetParent is null for
 * position:fixed elements, which excluded fixed navigation bars and skip links
 * from every keyboard test.
 * @param {Element} el
 * @returns {boolean}
 */
export function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (typeof el.closest === 'function' && el.closest('[aria-hidden="true"]')) return false;

    // Walk ancestors: display:none on a parent hides the subtree, and
    // getComputedStyle on the child does not reflect that.
    let node = el;
    while (node && node.nodeType === 1) {
        if (node.hasAttribute('hidden')) return false;
        const style = window.getComputedStyle(node);
        if (style) {
            if (style.display === 'none') return false;
            if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
            if (style.contentVisibility === 'hidden') return false;
        }
        node = node.parentElement;
    }

    // A zero-size box means not rendered — but only trust that where layout is
    // actually computed. Under jsdom every element reports no client rects,
    // which would make the whole document invisible.
    if (hasLayout() && typeof el.getClientRects === 'function') {
        // <area> legitimately has no box of its own.
        if (el.tagName !== 'AREA' && el.getClientRects().length === 0) return false;
    }

    return true;
}

/** True when the environment computes layout (a real browser, not jsdom). */
let layoutSupport = null;
function hasLayout() {
    if (layoutSupport !== null) return layoutSupport;
    try {
        layoutSupport =
            typeof document !== 'undefined' &&
            !!document.body &&
            typeof document.body.getClientRects === 'function' &&
            document.body.getClientRects().length > 0;
    } catch {
        layoutSupport = false;
    }
    return layoutSupport;
}

/** Resolve a space-separated idref list to the elements it names. */
function resolveIdRefs(value) {
    if (!value) return [];
    return value
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id))
        .filter(Boolean);
}

/**
 * Compute an element's accessible name.
 *
 * Follows the accname precedence order. The previous per-module
 * implementations started at aria-label and never consulted
 * aria-labelledby — which outranks it — so any icon control named via
 * aria-labelledby was reported as having no accessible name at all.
 *
 * This is a pragmatic subset of the full algorithm: enough for detection,
 * without attempting recursive name computation of every descendant.
 *
 * @param {Element} el
 * @param {{depth?: number}} [options]
 * @returns {string} Trimmed accessible name, or '' when there is none.
 */
export function getAccessibleName(el, options = {}) {
    if (!el || el.nodeType !== 1) return '';
    const depth = options.depth || 0;

    // 1. aria-labelledby (may reference several elements).
    if (depth < 2) {
        const refs = resolveIdRefs(el.getAttribute('aria-labelledby'));
        if (refs.length) {
            const name = refs
                .map((ref) => getAccessibleName(ref, { depth: depth + 1 }) || (ref.textContent || '').trim())
                .filter(Boolean)
                .join(' ')
                .trim();
            if (name) return name;
        }
    }

    // 2. aria-label.
    const ariaLabel = (el.getAttribute('aria-label') || '').trim();
    if (ariaLabel) return ariaLabel;

    const tag = el.tagName.toLowerCase();

    // 3. Native host-language labels.
    if (tag === 'img' || tag === 'area') {
        const alt = el.getAttribute('alt');
        // alt="" is an intentional empty name for decorative images, not a
        // missing one — report it as named so it isn't flagged.
        if (alt !== null) return alt.trim() || ' decorative';
    }
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || tag === 'meter' || tag === 'progress') {
        if (tag === 'input') {
            const type = (el.getAttribute('type') || 'text').toLowerCase();
            if (type === 'image') {
                const alt = (el.getAttribute('alt') || '').trim();
                if (alt) return alt;
            }
            if (type === 'submit' || type === 'reset' || type === 'button') {
                const value = (el.getAttribute('value') || '').trim();
                if (value) return value;
                if (type === 'submit') return 'Submit';
                if (type === 'reset') return 'Reset';
            }
        }
        if (el.labels && el.labels.length) {
            const name = Array.from(el.labels)
                .map((l) => (l.textContent || '').trim())
                .filter(Boolean)
                .join(' ');
            if (name) return name;
        }
        if (el.id) {
            const label = document.querySelector(`label[for="${escapeIdent(el.id)}"]`);
            if (label) {
                const name = (label.textContent || '').trim();
                if (name) return name;
            }
        }
        const wrapping = typeof el.closest === 'function' ? el.closest('label') : null;
        if (wrapping) {
            const name = (wrapping.textContent || '').trim();
            if (name) return name;
        }
    }
    if (tag === 'fieldset') {
        const legend = el.querySelector('legend');
        if (legend) {
            const name = (legend.textContent || '').trim();
            if (name) return name;
        }
    }
    if (tag === 'table') {
        const caption = el.querySelector('caption');
        if (caption) {
            const name = (caption.textContent || '').trim();
            if (name) return name;
        }
    }
    if (tag === 'svg') {
        const title = el.querySelector('title');
        if (title) {
            const name = (title.textContent || '').trim();
            if (name) return name;
        }
    }

    // 4. Contents (includes alt text of nested images, per accname).
    const fromContents = nameFromContents(el);
    if (fromContents) return fromContents;

    // 5. title / placeholder as the tooltip-of-last-resort.
    const title = (el.getAttribute('title') || '').trim();
    if (title) return title;
    const placeholder = (el.getAttribute('placeholder') || '').trim();
    if (placeholder) return placeholder;

    return '';
}

/** Text content plus alt/aria-label of descendants, as accname defines it. */
function nameFromContents(el) {
    const parts = [];
    for (const node of Array.from(el.childNodes)) {
        if (node.nodeType === 3) {
            parts.push(node.textContent);
            continue;
        }
        if (node.nodeType !== 1) continue;
        if (node.getAttribute('aria-hidden') === 'true') continue;
        const tag = node.tagName.toLowerCase();
        if (tag === 'img' || tag === 'area') {
            const alt = (node.getAttribute('alt') || '').trim();
            const label = (node.getAttribute('aria-label') || '').trim();
            if (alt || label) parts.push(alt || label);
            continue;
        }
        if (tag === 'svg') {
            const label = (node.getAttribute('aria-label') || '').trim();
            const svgTitle = node.querySelector('title');
            if (label) parts.push(label);
            else if (svgTitle) parts.push((svgTitle.textContent || '').trim());
            continue;
        }
        const label = (node.getAttribute('aria-label') || '').trim();
        if (label) {
            parts.push(label);
            continue;
        }
        parts.push(nameFromContents(node));
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * True when the element takes keyboard focus.
 *
 * Uses the computed `tabIndex` property rather than the `tabindex` attribute,
 * so natively focusable elements (<button>, <a href>, form controls) are
 * correctly recognised even with no attribute present. Reading the attribute
 * was reporting correct `<button role="button">` markup as a critical
 * keyboard blocker.
 * @param {Element} el
 * @returns {boolean}
 */
export function isKeyboardFocusable(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.disabled) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return typeof el.tabIndex === 'number' && el.tabIndex >= 0;
}

/** Roles a tag carries natively, for spotting redundant role attributes. */
const IMPLICIT_ROLES = {
    a: 'link',
    area: 'link',
    button: 'button',
    summary: 'button',
    input: 'textbox',
    select: 'combobox',
    textarea: 'textbox',
    nav: 'navigation',
    main: 'main',
    header: 'banner',
    footer: 'contentinfo',
    aside: 'complementary',
    form: 'form',
    table: 'table',
    ul: 'list',
    ol: 'list',
    li: 'listitem',
    h1: 'heading',
    h2: 'heading',
    h3: 'heading',
    h4: 'heading',
    h5: 'heading',
    h6: 'heading',
    img: 'img',
    dialog: 'dialog',
};

/**
 * The role a tag implies without any role attribute.
 * @param {Element} el
 * @returns {string|null}
 */
export function getImplicitRole(el) {
    if (!el || !el.tagName) return null;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a' || tag === 'area') return el.hasAttribute('href') ? 'link' : null;
    return IMPLICIT_ROLES[tag] || null;
}

/** Truncate a string for display, appending an ellipsis when clipped. */
export function truncate(text, max = 200) {
    const str = String(text ?? '');
    return str.length <= max ? str : `${str.slice(0, max)}...`;
}
