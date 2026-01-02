import * as geminiService from './aiService.js';
import * as groqService from './groqService.js';
import * as openRouterService from './openRouterService.js';
import * as bytezService from './bytezService.js';

// AI Provider state
let currentProvider = 'auto'; // 'auto', 'gemini', 'groq', 'openrouter', 'bytez'
const VALID_PROVIDERS = ['auto', 'gemini', 'groq', 'openrouter', 'bytez'];
const STORAGE_KEY = 'aiProvider';

/**
 * Initialize provider preference from Chrome storage
 */
const initializeProvider = () => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
        if (result[STORAGE_KEY] && VALID_PROVIDERS.includes(result[STORAGE_KEY])) {
            currentProvider = result[STORAGE_KEY];
        }
    });
};

/**
 * Set AI provider preference
 * @param {string} provider - 'auto', 'gemini', or 'groq'
 */
export const setAIProvider = (provider) => {
    if (!VALID_PROVIDERS.includes(provider)) {
        console.error(`Invalid provider: ${provider}. Must be one of ${VALID_PROVIDERS.join(', ')}`);
        return false;
    }
    currentProvider = provider;
    chrome.storage.local.set({ [STORAGE_KEY]: provider }, () => {
        if (chrome.runtime.lastError) {
            console.error('Failed to save provider preference:', chrome.runtime.lastError);
            return false;
        }
    });
    return true;
};

/**
 * Universal AI call with automatic fallback
 * @param {Function} geminiFunc - Gemini service function
 * @param {Function} groqFunc - Groq service function
 * @param {Function} openRouterFunc - OpenRouter service function
 * @param {Function} bytezFunc - Bytez service function
 * @param {...*} args - Arguments to pass to the functions
 * @returns {Promise<Object>} Result or error object
 */
const callWithFallback = async (geminiFunc, groqFunc, openRouterFunc, bytezFunc, ...args) => {
    if (currentProvider === 'auto') {
        try {
            const result = await geminiFunc(...args);
            if (result?.error) {
                console.warn('Gemini failed, attempting fallback to Groq...', result.error);
                return await groqFunc(...args);
            }
            return result;
        } catch (error) {
            console.warn('Gemini error, attempting fallback to Groq...', error.message || error);
            try {
                return await groqFunc(...args);
            } catch (groqError) {
                console.error('Both providers failed:', { gemini: error.message || error, groq: groqError.message || groqError });
                return {
                    error: 'All AI providers failed. Please check your API keys and try again.'
                };
            }
        }
    }

    if (currentProvider === 'gemini') {
        try {
            return await geminiFunc(...args);
        } catch (error) {
            console.error('Gemini error:', error.message || error);
            return { error: 'Gemini service failed. Please check your API key.' };
        }
    }

    if (currentProvider === 'groq') {
        try {
            return await groqFunc(...args);
        } catch (error) {
            console.error('Groq error:', error.message || error);
            return { error: 'Groq service failed. Please check your API key.' };
        }
    }

    if (currentProvider === 'openrouter') {
        try {
            return await openRouterFunc(...args);
        } catch (error) {
            console.error('OpenRouter error:', error.message || error);
            return { error: 'OpenRouter service failed. Please check your API key.' };
        }
    }

    if (currentProvider === 'bytez') {
        try {
            return await bytezFunc(...args);
        } catch (error) {
            console.error('Bytez error:', error.message || error);
            return { error: 'Bytez service failed. Please check your API key.' };
        }
    }

    return { error: `Invalid AI provider: ${currentProvider}` };
};

/**
 * Get explanation and fix for an accessibility issue
 * @param {string} issue - Description of the issue
 * @param {string} htmlContext - Relevant HTML context
 * @returns {Promise<Object>} Explanation and fix
 */
export const getExplanationAndFix = async (issue, htmlContext) => {
    if (!issue || !htmlContext) {
        return { error: 'Issue and HTML context are required.' };
    }
    return await callWithFallback(
        geminiService.getExplanationAndFix,
        groqService.getExplanationAndFix,
        openRouterService.getExplanationAndFix,
        bytezService.getExplanationAndFix,
        issue,
        htmlContext
    );
};

/**
 * Get alt text suggestion for an image
 * @param {string} imageBase64 - Base64-encoded image
 * @returns {Promise<Object>} Alt text suggestion
 */
export const getAltTextSuggestion = async (imageBase64) => {
    if (!imageBase64) {
        return { error: 'Image data is required.' };
    }
    // Attempt to use the configured provider(s)
    return await callWithFallback(
        geminiService.getAltTextSuggestion,
        groqService.getAltTextSuggestion, // Will likely fail/return error as Groq has limited vision support currently
        openRouterService.getAltTextSuggestion,
        bytezService.getAltTextSuggestion,
        imageBase64
    );
};

/**
 * Analyze page accessibility violations
 * @param {Array} violations - Array of accessibility violations
 * @param {string} pageContext - Page context information
 * @returns {Promise<Object>} Analysis results
 */
export const analyzePageAccessibility = async (violations, pageContext, keyboardResults = null) => {
    if (!violations || !Array.isArray(violations) || !pageContext) {
        return { error: 'Violations array and page context are required.' };
    }
    return await callWithFallback(
        geminiService.analyzePageAccessibility,
        groqService.analyzePageAccessibility,
        openRouterService.analyzePageAccessibility,
        bytezService.analyzePageAccessibility,
        violations,
        pageContext,
        keyboardResults
    );
};

/**
 * Detect patterns in accessibility violations
 * @param {Array} violations - Array of accessibility violations
 * @returns {Promise<Object>} Detected patterns
 */
export const detectPatterns = async (violations) => {
    if (!violations || !Array.isArray(violations)) {
        return { error: 'Violations array is required.' };
    }
    return await callWithFallback(
        geminiService.detectPatterns,
        groqService.detectPatterns,
        openRouterService.detectPatterns,
        bytezService.detectPatterns,
        violations
    );
};

/**
 * Prioritize issues by severity
 * @param {Array} violations - Array of accessibility violations
 * @returns {Promise<Object>} Prioritized issues
 */
export const prioritizeIssues = async (violations) => {
    if (!violations || !Array.isArray(violations)) {
        return { error: 'Violations array is required.' };
    }
    return await callWithFallback(
        geminiService.prioritizeIssues,
        groqService.prioritizeIssues,
        openRouterService.prioritizeIssues,
        bytezService.prioritizeIssues,
        violations
    );
};

/**
 * Initialize Gemini API
 * @param {string} apiKey - Gemini API key
 * @returns {boolean} Success status
 */
export const initializeGemini = (apiKey) => {
    if (!apiKey || typeof apiKey !== 'string') {
        console.error('Invalid Gemini API key provided.');
        return false;
    }
    geminiService.initializeAI(apiKey);
    return true;
};

/**
 * Initialize Groq API
 * @param {string} apiKey - Groq API key
 * @returns {boolean} Success status
 */
export const initializeGroq = (apiKey) => {
    if (!apiKey || typeof apiKey !== 'string') {
        console.error('Invalid Groq API key provided.');
        return false;
    }
    groqService.initializeGroq(apiKey);
    return true;
};

/**
 * Initialize OpenRouter API
 * @param {string} apiKey - OpenRouter API key
 * @returns {boolean} Success status
 */
export const initializeOpenRouter = (apiKey) => {
    if (!apiKey || typeof apiKey !== 'string') {
        console.error('Invalid OpenRouter API key provided.');
        return false;
    }
    openRouterService.initializeOpenRouter(apiKey);
    return true;
};

/**
 * Initialize Bytez API
 * @param {string} apiKey - Bytez API key
 * @returns {boolean} Success status
 */
export const initializeBytez = (apiKey) => {
    if (!apiKey || typeof apiKey !== 'string') {
        console.error('Invalid Bytez API key provided.');
        return false;
    }
    bytezService.initializeBytez(apiKey);
    return true;
};

/**
 * Handle messages from content script
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // Validate request object
    if (!request || typeof request !== 'object') {
        sendResponse({ error: 'Invalid request format.' });
        return;
    }

    const handlers = {
        analyze_issue: async () => {
            if (!request.issue || !request.html) {
                return { error: 'Issue and HTML are required.' };
            }
            return await getExplanationAndFix(request.issue, request.html);
        },
        generate_alt_text: async () => {
            if (!request.imageBase64) {
                return { error: 'Image data is required.' };
            }
            return await getAltTextSuggestion(request.imageBase64);
        },
        analyze_page: async () => {
            if (!request.violations || !request.pageContext) {
                return { error: 'Violations and page context are required.' };
            }
            return await analyzePageAccessibility(request.violations, request.pageContext, request.keyboardResults);
        },
        detect_patterns: async () => {
            if (!request.violations) {
                return { error: 'Violations are required.' };
            }
            return await detectPatterns(request.violations);
        },
        prioritize_issues: async () => {
            if (!request.violations) {
                return { error: 'Violations are required.' };
            }
            return await prioritizeIssues(request.violations);
        },
        set_api_key: () => {
            if (!request.apiKey) {
                return { error: 'API key is required.', success: false };
            }
            const success = initializeGemini(request.apiKey);
            return { success };
        },
        set_groq_api_key: () => {
            if (!request.apiKey) {
                return { error: 'API key is required.', success: false };
            }
            const success = initializeGroq(request.apiKey);
            return { success };
        },
        set_openrouter_api_key: () => {
            if (!request.apiKey) {
                return { error: 'API key is required.', success: false };
            }
            const success = initializeOpenRouter(request.apiKey);
            return { success };
        },
        set_bytez_api_key: () => {
            if (!request.apiKey) {
                return { error: 'API key is required.', success: false };
            }
            const success = initializeBytez(request.apiKey);
            return { success };
        },
        capture_screenshot: async () => {
            // CORS fallback: Capture screenshot of the visible tab
            if (!sender.tab || !sender.tab.id) {
                return { error: 'No tab ID available for screenshot.' };
            }

            try {
                const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab.windowId, {
                    format: 'png'
                });

                // If rect is provided, we could crop it (requires canvas manipulation)
                // For now, return the full screenshot - AI can still analyze it
                return { imageBase64: dataUrl };
            } catch (error) {
                console.error('Screenshot capture failed:', error);
                return { error: 'Failed to capture screenshot: ' + error.message };
            }
        },
        set_ai_provider: () => {
            if (!request.provider) {
                return { error: 'Provider is required.', success: false };
            }
            const success = setAIProvider(request.provider);
            return { success };
        }
    };

    const handler = handlers[request.action];
    if (!handler) {
        sendResponse({ error: `Unknown action: ${request.action}` });
        return;
    }

    // Handle async handlers
    Promise.resolve(handler()).then(sendResponse).catch((error) => {
        console.error('Handler error:', error);
        sendResponse({ error: error.message || 'An error occurred.' });
    });

    return true; // Keep message channel open for async response
});

// Initialize provider on script load
initializeProvider();