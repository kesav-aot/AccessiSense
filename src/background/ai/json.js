/**
 * One JSON extractor for every provider.
 *
 * There were four divergent implementations: Gemini and Groq counted braces
 * without tracking string literals (so a `}` inside a code snippet truncated
 * the object), while OpenRouter and Bytez used a greedy /\{[\s\S]*\}/ that
 * spanned from the first brace to the *last* one anywhere in the response —
 * so any trailing prose containing a brace corrupted the parse.
 */

/**
 * Find the first complete JSON value in a string.
 *
 * Scans with a proper tokenizer: string literals, escapes and nesting are all
 * tracked, so braces inside strings do not affect the depth count.
 *
 * @param {string} text
 * @returns {string|null} The JSON substring, or null if none is found
 */
export function findJSON(text) {
    if (typeof text !== 'string') return null;

    for (let start = 0; start < text.length; start++) {
        const open = text[start];
        if (open !== '{' && open !== '[') continue;

        const close = open === '{' ? '}' : ']';
        let depth = 0;
        let inString = false;
        let escaped = false;

        for (let i = start; i < text.length; i++) {
            const ch = text[i];

            if (escaped) { escaped = false; continue; }
            if (ch === '\\') {
                if (inString) escaped = true;
                continue;
            }
            if (ch === '"') { inString = !inString; continue; }
            if (inString) continue;

            if (ch === open) depth++;
            else if (ch === close) {
                depth--;
                if (depth === 0) return text.slice(start, i + 1);
            }
        }
        // Unbalanced from this start; try the next opening brace.
    }

    return null;
}

/** Strip markdown code fences, which most models add despite instructions. */
export function stripFences(text) {
    if (typeof text !== 'string') return '';
    return text
        .replace(/^\s*```(?:json|javascript|js)?\s*/i, '')
        .replace(/```\s*$/, '')
        .trim();
}

/**
 * Parse a model response into an object.
 *
 * Returns a discriminated result rather than throwing or silently returning
 * raw text, so callers can distinguish "the model answered but not in JSON"
 * from "the request failed" — previously both surfaced as an `explanation`
 * field containing the raw response.
 *
 * @param {string} text
 * @returns {{ok: true, data: Object} | {ok: false, reason: string, raw: string}}
 */
export function parseModelJson(text) {
    if (typeof text !== 'string' || !text.trim()) {
        return { ok: false, reason: 'Model returned an empty response.', raw: '' };
    }

    const cleaned = stripFences(text);

    // Try the whole thing first — the common case when the model complies.
    try {
        return { ok: true, data: JSON.parse(cleaned) };
    } catch { /* fall through to extraction */ }

    const candidate = findJSON(cleaned);
    if (!candidate) {
        // A response that opens a JSON value and never closes it was cut off,
        // not malformed — usually the token limit. Saying which one it was is
        // the difference between "raise max_tokens" and "fix the prompt".
        const opens = /[{[]/.test(cleaned);
        const closes = /[}\]]\s*$/.test(cleaned);
        return {
            ok: false,
            reason: opens && !closes
                ? 'Model response was cut off before the JSON finished — the token limit was probably reached.'
                : 'Model response contained no JSON object.',
            raw: cleaned,
        };
    }

    try {
        return { ok: true, data: JSON.parse(candidate) };
    } catch (error) {
        // A truncated response is the usual cause — max_tokens cut the object
        // off mid-way. Say so, rather than reporting a generic parse error.
        const truncated = !candidate.trimEnd().endsWith('}') && !candidate.trimEnd().endsWith(']');
        return {
            ok: false,
            reason: truncated
                ? 'Model response was cut off before the JSON finished — the token limit was probably reached.'
                : `Model response was not valid JSON: ${error.message}`,
            raw: cleaned,
        };
    }
}

const REMEDIATION_TYPES = ['setAttribute', 'removeAttribute', 'setText'];

/**
 * Validate a model-proposed remediation.
 *
 * `replaceElement` is rejected outright: it set `element.outerHTML` to
 * model-authored markup, which is arbitrary HTML injection into the live page
 * with no review step. Attribute and text edits are narrow enough to reason
 * about, and are still gated behind an explicit confirmation in the UI.
 *
 * @param {*} remediation
 * @returns {{ok: true, value: Object} | {ok: false, reason: string}}
 */
export function validateRemediation(remediation) {
    if (!remediation || typeof remediation !== 'object') {
        return { ok: false, reason: 'No remediation supplied.' };
    }

    const { type } = remediation;
    if (!REMEDIATION_TYPES.includes(type)) {
        if (type === 'replaceElement') {
            return {
                ok: false,
                reason: 'Whole-element replacement is not applied automatically. Copy the suggested code and apply it in your editor.',
            };
        }
        return { ok: false, reason: `Unsupported remediation type "${type}".` };
    }

    if (typeof remediation.target !== 'string' || !remediation.target.trim()) {
        return { ok: false, reason: 'Remediation has no target selector.' };
    }

    if (type === 'setAttribute' || type === 'removeAttribute') {
        const attr = remediation.attribute;
        if (typeof attr !== 'string' || !/^[a-zA-Z][\w:-]*$/.test(attr)) {
            return { ok: false, reason: `Invalid attribute name "${attr}".` };
        }
        // Event handlers and style are how an "accessibility fix" would become
        // script execution or a visual spoof.
        if (/^on/i.test(attr) || attr.toLowerCase() === 'style' || attr.toLowerCase() === 'srcdoc') {
            return { ok: false, reason: `Refusing to set the "${attr}" attribute automatically.` };
        }
    }

    if (type === 'setAttribute' || type === 'setText') {
        if (typeof remediation.value !== 'string') {
            return { ok: false, reason: 'Remediation has no value.' };
        }
        if (remediation.value.length > 2000) {
            return { ok: false, reason: 'Remediation value is implausibly long.' };
        }
        // A javascript: or data: URL in href/src turns a "fix" into a redirect.
        const attr = (remediation.attribute || '').toLowerCase();
        if (['href', 'src', 'action', 'formaction', 'xlink:href'].includes(attr)) {
            if (/^\s*(javascript|data|vbscript):/i.test(remediation.value)) {
                return { ok: false, reason: 'Refusing to set a script or data URL.' };
            }
        }
    }

    return {
        ok: true,
        value: {
            type,
            target: remediation.target,
            attribute: remediation.attribute,
            value: remediation.value,
        },
    };
}
