/**
 * One Provider interface, four implementations.
 *
 * Replaces four near-duplicate service files (~1,100 lines) that each carried
 * their own JSON parser, prompt copies, init-from-storage block and error
 * shapes. Each provider is now the small part that is genuinely different:
 * endpoint, auth, request body, response path, and which capabilities it has.
 *
 * Capabilities are declared, not assumed. Bytez previously exposed an
 * alt-text function that never sent the image at all — the model invented a
 * description of an image it had not seen. A provider that cannot do vision now
 * says so, and the router refuses the request rather than fabricating an answer.
 */

import { parseModelJson } from './json.js';

const DEFAULT_TIMEOUT_MS = 45_000;

/** Fetch with an abort timeout. No provider request was previously bounded. */
async function fetchJson(url, init, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
            const body = await response.json();
            detail = body?.error?.message || body?.message || detail;
        } catch {
            try {
                const text = await response.text();
                if (text) detail = text.slice(0, 300);
            } catch { /* no body */ }
        }
        const error = new Error(detail);
        error.status = response.status;
        throw error;
    }

    return response.json();
}

/** Read a stored value, tolerating a missing chrome.storage (tests, CLI). */
async function readStorage(keys) {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return {};
    return chrome.storage.local.get(keys);
}

/**
 * Turn a data URL or bare base64 string into its parts.
 * Gemini previously hardcoded `mimeType: "image/jpeg"` while the CORS
 * fallback supplied a PNG screenshot.
 */
export function parseImagePayload(imageBase64) {
    if (typeof imageBase64 !== 'string' || !imageBase64) {
        return { ok: false, reason: 'No image data supplied.' };
    }
    const match = /^data:([^;,]+);base64,(.*)$/s.exec(imageBase64);
    if (match) {
        return { ok: true, mimeType: match[1], data: match[2] };
    }
    // No prefix: assume PNG, which is what captureVisibleTab produces.
    return { ok: true, mimeType: 'image/png', data: imageBase64 };
}

// ============================================
// GEMINI
// ============================================

const gemini = {
    id: 'gemini',
    label: 'Gemini',
    storageKey: 'geminiApiKey',
    modelKey: 'geminiModel',
    defaultModel: 'gemini-1.5-flash',
    supportsVision: true,
    keyUrl: 'https://aistudio.google.com/app/apikey',

    async complete({ prompt, apiKey, model, image, maxTokens = 2048, timeoutMs }) {
        const parts = [{ text: prompt }];
        if (image) {
            parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
        }

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const body = {
            contents: [{ role: 'user', parts }],
            generationConfig: {
                temperature: 0.3,
                maxOutputTokens: maxTokens,
                responseMimeType: 'application/json',
            },
        };

        const data = await fetchJson(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        }, timeoutMs);

        const candidate = data?.candidates?.[0];
        if (candidate?.finishReason === 'SAFETY') {
            throw new Error('Gemini blocked the response under its safety filters.');
        }
        const text = candidate?.content?.parts?.map((p) => p.text).filter(Boolean).join('') || '';
        return {
            text,
            truncated: candidate?.finishReason === 'MAX_TOKENS',
        };
    },
};

// ============================================
// GROQ
// ============================================

const groq = {
    id: 'groq',
    label: 'Groq',
    storageKey: 'groqApiKey',
    modelKey: 'groqModel',
    defaultModel: 'llama-3.3-70b-versatile',
    supportsVision: false,
    visionNote: 'Groq text models cannot analyse images. Use Gemini for alt text.',
    keyUrl: 'https://console.groq.com/keys',

    async complete({ prompt, apiKey, model, maxTokens = 2048, timeoutMs }) {
        const data = await fetchJson('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.3,
                max_tokens: maxTokens,
                response_format: { type: 'json_object' },
            }),
        }, timeoutMs);

        const choice = data?.choices?.[0];
        return {
            text: choice?.message?.content || '',
            truncated: choice?.finish_reason === 'length',
        };
    },
};

// ============================================
// OPENROUTER
// ============================================

const openrouter = {
    id: 'openrouter',
    label: 'OpenRouter',
    storageKey: 'openRouterApiKey',
    modelKey: 'openRouterModel',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    supportsVision: false,
    visionNote: 'Vision support depends on the selected OpenRouter model; alt text is routed to Gemini instead.',
    keyUrl: 'https://openrouter.ai/keys',

    async complete({ prompt, apiKey, model, maxTokens = 2048, timeoutMs }) {
        const data = await fetchJson('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'X-Title': 'AccessiSense',
            },
            body: JSON.stringify({
                model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.3,
                max_tokens: maxTokens,
            }),
        }, timeoutMs);

        if (data?.error) throw new Error(data.error.message || 'OpenRouter returned an error.');
        const choice = data?.choices?.[0];
        if (!choice?.message) throw new Error('OpenRouter returned an unexpected response shape.');
        return {
            text: choice.message.content || '',
            truncated: choice.finish_reason === 'length',
        };
    },
};

// ============================================
// BYTEZ
// ============================================

const bytez = {
    id: 'bytez',
    label: 'Bytez',
    storageKey: 'bytezApiKey',
    modelKey: 'bytezModel',
    defaultModel: 'openai/gpt-oss-120b',
    // Declared false rather than silently answering without the image.
    supportsVision: false,
    visionNote: 'Alt text is not implemented for Bytez. Use Gemini, which receives the image.',
    keyUrl: 'https://bytez.com',

    async complete({ prompt, apiKey, model, maxTokens = 2048, timeoutMs }) {
        const data = await fetchJson('https://api.bytez.com/models/v2/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify({
                model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.3,
                max_tokens: maxTokens,
                stream: false,
            }),
        }, timeoutMs);

        const choice = data?.choices?.[0];
        const text = choice?.message?.content ?? data?.output ?? data?.content ?? '';
        if (typeof text !== 'string' || !text) {
            throw new Error('Bytez returned an unexpected response shape.');
        }
        return { text, truncated: choice?.finish_reason === 'length' };
    },
};

export const PROVIDERS = { gemini, groq, openrouter, bytez };

/** Order used by 'auto' mode. */
export const AUTO_ORDER = ['gemini', 'groq', 'openrouter', 'bytez'];

/**
 * Which providers have a key configured.
 * @returns {Promise<Array<{id: string, label: string, supportsVision: boolean}>>}
 */
export async function getConfiguredProviders() {
    const keys = Object.values(PROVIDERS).map((p) => p.storageKey);
    const stored = await readStorage(keys);
    return Object.values(PROVIDERS)
        .filter((p) => !!stored[p.storageKey])
        .map((p) => ({ id: p.id, label: p.label, supportsVision: p.supportsVision }));
}

/**
 * Run one prompt against one provider.
 *
 * @param {string} providerId
 * @param {Object} options
 * @param {string} options.prompt
 * @param {{mimeType: string, data: string}} [options.image]
 * @param {boolean} [options.requireVision]
 * @returns {Promise<{ok: true, data: Object, provider: string, truncated: boolean}
 *                 | {ok: false, provider: string, reason: string, retryable: boolean}>}
 */
export async function callProvider(providerId, options) {
    const provider = PROVIDERS[providerId];
    if (!provider) {
        return { ok: false, provider: providerId, reason: `Unknown provider "${providerId}".`, retryable: false };
    }

    if (options.requireVision && !provider.supportsVision) {
        return {
            ok: false,
            provider: providerId,
            reason: provider.visionNote || `${provider.label} cannot analyse images.`,
            retryable: false,
            capability: 'vision',
        };
    }

    const stored = await readStorage([provider.storageKey, provider.modelKey]);
    const apiKey = stored[provider.storageKey];
    if (!apiKey) {
        return {
            ok: false,
            provider: providerId,
            reason: `No ${provider.label} API key saved. Add one in the extension settings.`,
            retryable: false,
            needsKey: true,
        };
    }

    const model = stored[provider.modelKey] || provider.defaultModel;

    try {
        const { text, truncated } = await provider.complete({
            ...options,
            apiKey,
            model,
        });

        const parsed = parseModelJson(text);
        if (!parsed.ok) {
            return {
                ok: false,
                provider: providerId,
                reason: parsed.reason,
                raw: parsed.raw,
                // A truncated response may succeed with a shorter prompt, but
                // retrying the same request will not help.
                retryable: false,
            };
        }

        return { ok: true, data: parsed.data, provider: providerId, model, truncated: !!truncated };
    } catch (error) {
        return {
            ok: false,
            provider: providerId,
            reason: describeError(provider, error),
            retryable: isRetryable(error),
            status: error.status,
        };
    }
}

/** Errors worth trying the next provider for. */
function isRetryable(error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return true;
    const status = error?.status;
    if (!status) return true; // network failure
    return status === 429 || status >= 500;
}

/** A message that says what the user can do about it. */
function describeError(provider, error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        return `${provider.label} did not respond in time.`;
    }
    switch (error?.status) {
        case 401:
        case 403:
            return `${provider.label} rejected the API key. Check it in the extension settings.`;
        case 404:
            return `${provider.label} does not have the selected model. Pick another in settings.`;
        case 429:
            return `${provider.label} rate limit or quota reached. Try again shortly, or switch provider.`;
        default:
            if (error?.status >= 500) return `${provider.label} is unavailable right now.`;
            return `${provider.label}: ${error?.message || 'request failed'}`;
    }
}

/**
 * Run a prompt with fallback.
 *
 * 'auto' walks the full chain. The previous implementation accepted OpenRouter
 * and Bytez functions and then ignored them, only ever trying Gemini then Groq,
 * while the settings UI advertised "Auto (Gemini → Groq → OpenRouter → Bytez)".
 * Errors are attributed to the provider that produced them, so a Gemini
 * failure no longer surfaces as "Groq does not support image analysis".
 *
 * @param {string} preference - a provider id, or 'auto'
 * @param {Object} options - as callProvider
 * @returns {Promise<Object>}
 */
export async function callWithFallback(preference, options) {
    if (preference && preference !== 'auto') {
        const single = await callProvider(preference, options);
        if (single.ok) return single;
        return { ...single, attempts: [{ provider: single.provider, reason: single.reason }] };
    }

    const attempts = [];
    for (const id of AUTO_ORDER) {
        const provider = PROVIDERS[id];
        if (options.requireVision && !provider.supportsVision) continue;

        const attempt = await callProvider(id, options);
        if (attempt.ok) return { ...attempt, attempts };

        attempts.push({ provider: id, reason: attempt.reason });
        // A missing key or an unsupported capability is not a reason to stop,
        // but a bad response from a working provider is not worth re-asking.
        if (!attempt.retryable && !attempt.needsKey && !attempt.capability) break;
    }

    const configured = attempts.filter((a) => !/No .* API key saved/.test(a.reason));
    return {
        ok: false,
        reason: configured.length
            ? configured.map((a) => `${PROVIDERS[a.provider].label}: ${a.reason}`).join(' · ')
            : 'No AI provider is configured. Add an API key in the extension settings.',
        attempts,
        needsKey: configured.length === 0,
    };
}
