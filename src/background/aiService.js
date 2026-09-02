/**
 * AI feature layer.
 *
 * Each exported function is one product capability. Provider selection,
 * fallback, timeouts, JSON parsing and error attribution live in ai/providers.js;
 * redaction in ai/redact.js; prompt text in ai/prompts.js.
 */

import { callWithFallback, parseImagePayload, PROVIDERS, getConfiguredProviders } from './ai/providers.js';
import { explainIssuePrompt, analyzePagePrompt, altTextPrompt } from './ai/prompts.js';
import { validateRemediation } from './ai/json.js';
import { redactPageContext, summariseIssuesForModel } from './ai/redact.js';

const PROVIDER_PREF_KEY = 'aiProvider';
const VALID_PREFERENCES = ['auto', ...Object.keys(PROVIDERS)];

/** @returns {Promise<string>} */
export async function getProviderPreference() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return 'auto';
    const stored = await chrome.storage.local.get([PROVIDER_PREF_KEY]);
    const value = stored[PROVIDER_PREF_KEY];
    return VALID_PREFERENCES.includes(value) ? value : 'auto';
}

/**
 * Persist the provider preference.
 * Returns the real outcome: the previous version returned `true` before the
 * storage write completed, and its inner `return false` on failure went nowhere.
 * @param {string} provider
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function setProviderPreference(provider) {
    if (!VALID_PREFERENCES.includes(provider)) {
        return { success: false, error: `Unknown provider "${provider}". Expected one of: ${VALID_PREFERENCES.join(', ')}.` };
    }
    try {
        await chrome.storage.local.set({ [PROVIDER_PREF_KEY]: provider });
        return { success: true };
    } catch (error) {
        return { success: false, error: error?.message || 'Could not save the provider preference.' };
    }
}

/**
 * Save an API key for a provider.
 * @param {string} providerId
 * @param {string} apiKey - Empty string clears the stored key
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function setApiKey(providerId, apiKey) {
    const provider = PROVIDERS[providerId];
    if (!provider) return { success: false, error: `Unknown provider "${providerId}".` };
    if (typeof apiKey !== 'string') return { success: false, error: 'API key must be a string.' };

    try {
        if (apiKey.trim() === '') {
            await chrome.storage.local.remove(provider.storageKey);
            return { success: true, cleared: true };
        }
        await chrome.storage.local.set({ [provider.storageKey]: apiKey.trim() });
        return { success: true };
    } catch (error) {
        return { success: false, error: error?.message || 'Could not save the API key.' };
    }
}

/** Which providers are usable, for the settings UI and capability checks. */
export async function getProviderStatus() {
    const configured = await getConfiguredProviders();
    const preference = await getProviderPreference();
    return {
        preference,
        configured,
        visionAvailable: configured.some((p) => p.supportsVision),
        all: Object.values(PROVIDERS).map((p) => ({
            id: p.id,
            label: p.label,
            supportsVision: p.supportsVision,
            visionNote: p.visionNote || null,
            defaultModel: p.defaultModel,
            keyUrl: p.keyUrl,
        })),
    };
}

/**
 * Explain one finding and, where possible, propose a mechanical fix.
 *
 * @param {Object} issue
 * @param {string} htmlContext - Already redacted by the content script
 * @returns {Promise<Object>}
 */
export async function getExplanationAndFix(issue, htmlContext) {
    if (!issue || !htmlContext) {
        return { error: 'An issue and its HTML context are both required.' };
    }

    const preference = await getProviderPreference();
    const result = await callWithFallback(preference, {
        prompt: explainIssuePrompt(issue, htmlContext),
        maxTokens: 1500,
    });

    if (!result.ok) {
        return { error: result.reason, needsKey: result.needsKey, attempts: result.attempts };
    }

    const { explanation, fix, remediation } = result.data;
    const validated = validateRemediation(remediation);

    return {
        explanation: typeof explanation === 'string' ? explanation : '',
        fix: typeof fix === 'string' ? fix : '',
        // Only a validated remediation is offered to the UI. Anything rejected
        // is reported with the reason rather than dropped silently.
        remediation: validated.ok ? validated.value : null,
        remediationRejected: validated.ok ? null : validated.reason,
        provider: result.provider,
        model: result.model,
        truncated: result.truncated,
    };
}

/**
 * Alt-text suggestions. Requires a provider that actually receives the image.
 * @param {string} imageBase64 - data URL or bare base64
 * @returns {Promise<Object>}
 */
export async function getAltTextSuggestion(imageBase64) {
    const image = parseImagePayload(imageBase64);
    if (!image.ok) return { error: image.reason };

    const preference = await getProviderPreference();
    const result = await callWithFallback(preference, {
        prompt: altTextPrompt(),
        image: { mimeType: image.mimeType, data: image.data },
        requireVision: true,
        maxTokens: 500,
    });

    if (!result.ok) {
        return { error: result.reason, needsKey: result.needsKey, attempts: result.attempts };
    }

    const { options, decorative } = result.data;
    const list = Array.isArray(options) ? options.filter((o) => typeof o === 'string' && o.trim()) : [];

    if (list.length === 0) {
        return { error: 'The model did not return any alt-text options.' };
    }

    return {
        options: list.slice(0, 3),
        decorative: decorative === true,
        provider: result.provider,
        model: result.model,
    };
}

/**
 * Page-level assessment.
 *
 * The model is no longer asked for a score. It used to invent one from a list
 * of rule ids, which then sat in the UI beside two differently-computed
 * numbers and routinely contradicted both.
 *
 * @param {Array} violations
 * @param {Object} pageContext
 * @param {Object} [keyboardResults]
 * @returns {Promise<Object>}
 */
export async function analyzePageAccessibility(violations, pageContext, keyboardResults = null) {
    if (!Array.isArray(violations)) {
        return { error: 'A findings array is required.' };
    }
    if (violations.length === 0) {
        return {
            priorities: [],
            patterns: [],
            quickWins: [],
            summary: 'No findings were reported for this page, so there is nothing to prioritise.',
            provider: null,
        };
    }

    const summary = summariseIssuesForModel(violations);
    const context = redactPageContext(pageContext || {});

    const preference = await getProviderPreference();
    const result = await callWithFallback(preference, {
        prompt: analyzePagePrompt(summary, context, keyboardResults),
        maxTokens: 1500,
    });

    if (!result.ok) {
        return { error: result.reason, needsKey: result.needsKey, attempts: result.attempts };
    }

    const asList = (value) =>
        Array.isArray(value) ? value.filter((v) => typeof v === 'string' && v.trim()).slice(0, 6) : [];

    return {
        priorities: asList(result.data.priorities),
        patterns: asList(result.data.patterns),
        quickWins: asList(result.data.quickWins),
        summary: typeof result.data.summary === 'string' ? result.data.summary : '',
        provider: result.provider,
        model: result.model,
        // Stated explicitly so the UI can label this as model-generated
        // narrative rather than measurement.
        generated: true,
        basedOn: { rules: summary.length, truncated: violations.length > summary.length },
    };
}
