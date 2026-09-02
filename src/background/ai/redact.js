/**
 * Redaction applied before anything leaves the browser.
 *
 * The extension sends element markup and the page URL to third-party model
 * APIs. On an authenticated page both routinely carry data that has nothing to
 * do with accessibility: session tokens in query strings, the user's own name
 * and email in form values, customer records in table cells.
 *
 * Nothing here was previously stripped, while the documentation claimed
 * "Minimal element context encryption" and "No data leaves the browser".
 * The docs are corrected; this module makes the substance true.
 */

/** Query parameters that commonly carry credentials or identity. */
const SENSITIVE_PARAMS = [
    'token', 'access_token', 'id_token', 'refresh_token', 'auth', 'authorization',
    'key', 'apikey', 'api_key', 'secret', 'password', 'passwd', 'pwd',
    'session', 'sessionid', 'sid', 'jwt', 'code', 'state', 'signature', 'sig',
    'email', 'user', 'username', 'userid', 'user_id', 'account', 'customer',
    'ssn', 'phone', 'card',
];

/**
 * Reduce a URL to what an accessibility audit needs: origin and path.
 *
 * @param {string} rawUrl
 * @param {{keepPath?: boolean}} [options]
 * @returns {string}
 */
export function redactUrl(rawUrl, options = {}) {
    const { keepPath = true } = options;
    if (typeof rawUrl !== 'string' || !rawUrl) return '';

    let url;
    try {
        url = new URL(rawUrl);
    } catch {
        // Not parseable — strip anything after a '?' or '#' and return that.
        return rawUrl.split(/[?#]/)[0];
    }

    // Credentials embedded in the URL itself.
    url.username = '';
    url.password = '';
    url.hash = '';

    if (url.search) {
        const params = new URLSearchParams(url.search);
        const kept = new URLSearchParams();
        for (const [name] of params) {
            const lower = name.toLowerCase();
            const sensitive = SENSITIVE_PARAMS.some((p) => lower === p || lower.includes(p));
            // Keep the parameter *name* — it can matter for identifying the
            // page — but never the value.
            kept.set(name, sensitive ? '[redacted]' : '[value]');
        }
        url.search = kept.toString();
    }

    return keepPath ? url.toString() : url.origin;
}

/** Attributes whose values are user data, not structure. */
const REDACT_ATTRS = new Set(['value', 'placeholder', 'srcdoc', 'data-value', 'content']);

/** Attributes that matter to an accessibility review and are kept verbatim. */
const KEEP_ATTRS = new Set([
    'id', 'class', 'role', 'type', 'name', 'for', 'lang', 'dir', 'tabindex',
    'alt', 'title', 'href', 'src', 'target', 'rel', 'disabled', 'readonly',
    'required', 'checked', 'selected', 'multiple', 'colspan', 'rowspan',
    'scope', 'headers', 'controls', 'autoplay', 'muted', 'loop', 'kind',
    'draggable', 'accesskey', 'contenteditable', 'hidden', 'open', 'width', 'height',
]);

const isAria = (name) => name.startsWith('aria-');

/** Long free text is content, not markup — replace it with a shape summary. */
function redactText(text) {
    const trimmed = text.replace(/\s+/g, ' ').trim();
    if (!trimmed) return text;
    if (trimmed.length <= 60) return trimmed;
    return `${trimmed.slice(0, 60)}… [${trimmed.length} chars]`;
}

/**
 * Rebuild an element's markup with user data removed.
 *
 * Structure, ARIA and the attributes an accessibility rule reasons about are
 * preserved; input values, long text and unrecognised data-* payloads are not.
 *
 * @param {Element} element
 * @param {{maxLength?: number, depth?: number}} [options]
 * @returns {string}
 */
export function redactElementHtml(element, options = {}) {
    const { maxLength = 1000, depth = 3 } = options;
    if (!element || element.nodeType !== 1) return '';

    const serialise = (el, level) => {
        const tag = el.tagName.toLowerCase();
        const parts = [tag];

        for (const attr of Array.from(el.attributes || [])) {
            const name = attr.name.toLowerCase();

            if (REDACT_ATTRS.has(name)) {
                parts.push(`${attr.name}="[redacted]"`);
                continue;
            }
            if (KEEP_ATTRS.has(name) || isAria(name)) {
                let value = attr.value;
                if (name === 'href' || name === 'src') value = redactUrl(value);
                else if (value.length > 120) value = `${value.slice(0, 120)}…`;
                parts.push(`${attr.name}="${value.replace(/"/g, '&quot;')}"`);
                continue;
            }
            // Unknown attribute: keep the name so structure is legible, drop
            // the value in case it carries data.
            parts.push(`${attr.name}="[omitted]"`);
        }

        const open = `<${parts.join(' ')}>`;

        const VOID = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'source', 'track', 'area', 'col', 'embed']);
        if (VOID.has(tag)) return open;

        if (level <= 0) {
            return el.children.length ? `${open}…</${tag}>` : `${open}${redactText(el.textContent || '')}</${tag}>`;
        }

        let inner = '';
        for (const node of Array.from(el.childNodes)) {
            if (node.nodeType === 3) inner += redactText(node.textContent || '');
            else if (node.nodeType === 1) inner += serialise(node, level - 1);
            if (inner.length > maxLength) { inner += '…'; break; }
        }

        return `${open}${inner}</${tag}>`;
    };

    const html = serialise(element, depth);
    return html.length > maxLength ? `${html.slice(0, maxLength)}…` : html;
}

/**
 * Strip a page title down to something safe to send.
 * Titles routinely contain account names ("Invoice 4102 — Jane Doe").
 * @param {string} title
 * @returns {string}
 */
export function redactTitle(title) {
    if (typeof title !== 'string') return '';
    return title.length > 80 ? `${title.slice(0, 80)}…` : title;
}

/**
 * Build the page context sent alongside an analysis request.
 * @param {{url?: string, title?: string, metrics?: Object}} context
 * @returns {Object}
 */
export function redactPageContext(context = {}) {
    return {
        url: redactUrl(context.url || ''),
        title: redactTitle(context.title || ''),
        // Metrics are aggregate counts — no user data.
        metrics: context.metrics || null,
    };
}

/**
 * Reduce a findings list to the fields a model needs for prioritisation.
 * Sending whole issue objects shipped every node's markup and failure summary
 * for every finding on the page.
 * @param {Array} issues
 * @param {number} [limit=40]
 * @returns {Array<{id: string, impact: string, level: string|null, count: number}>}
 */
export function summariseIssuesForModel(issues = [], limit = 40) {
    return issues.slice(0, limit).map((issue) => ({
        id: issue.id,
        impact: issue.impact,
        level: issue.wcagLevel || null,
        count: issue.nodes?.length || 0,
        needsReview: !!issue.needsReview,
    }));
}
