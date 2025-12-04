import * as geminiService from './aiService.js';
import * as groqService from './groqService.js';

// AI Provider state
let currentProvider = 'auto'; // 'auto', 'gemini', 'groq'

// Set AI provider preference
export const setAIProvider = (provider) => {
    currentProvider = provider;
    chrome.storage.local.set({ aiProvider: provider });
};

// Initialize from storage
chrome.storage.local.get(['aiProvider'], (result) => {
    if (result.aiProvider) {
        currentProvider = result.aiProvider;
    }
});

// Universal AI call with automatic fallback
const callWithFallback = async (geminiFunc, groqFunc, ...args) => {
    // Auto mode: Try Gemini first, then Groq
    if (currentProvider === 'auto') {
        try {
            const result = await geminiFunc(...args);
            if (result.error) {
                console.warn('Gemini failed, trying Groq...', result.error);
                return await groqFunc(...args);
            }
            return result;
        } catch (error) {
            console.warn('Gemini error, trying Groq...', error);
            try {
                return await groqFunc(...args);
            } catch (groqError) {
                console.error('Both providers failed:', { gemini: error, groq: groqError });
                return { error: 'All AI providers failed. Please check your API keys.' };
            }
        }
    }

    // Gemini-only mode
    if (currentProvider === 'gemini') {
        return await geminiFunc(...args);
    }

    // Groq-only mode
    if (currentProvider === 'groq') {
        return await groqFunc(...args);
    }

    return { error: 'Invalid AI provider' };
};

// Exported functions with automatic fallback
export const getExplanationAndFix = async (issue, htmlContext) => {
    return await callWithFallback(
        geminiService.getExplanationAndFix,
        groqService.getExplanationAndFix,
        issue,
        htmlContext
    );
};

export const getAltTextSuggestion = async (imageBase64) => {
    // Alt text only works with Gemini (vision model)
    if (currentProvider === 'groq') {
        return { error: 'Groq does not support image analysis. Please use Gemini or Auto mode.' };
    }
    return await geminiService.getAltTextSuggestion(imageBase64);
};

export const analyzePageAccessibility = async (violations, pageContext) => {
    return await callWithFallback(
        geminiService.analyzePageAccessibility,
        groqService.analyzePageAccessibility,
        violations,
        pageContext
    );
};

export const detectPatterns = async (violations) => {
    return await callWithFallback(
        geminiService.detectPatterns,
        groqService.detectPatterns,
        violations
    );
};

export const prioritizeIssues = async (violations) => {
    return await callWithFallback(
        geminiService.prioritizeIssues,
        groqService.prioritizeIssues,
        violations
    );
};

// Initialize API keys
export const initializeGemini = (apiKey) => {
    geminiService.initializeAI(apiKey);
};

export const initializeGroq = (apiKey) => {
    groqService.initializeGroq(apiKey);
};

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'analyze_issue') {
        getExplanationAndFix(request.issue, request.html).then(sendResponse);
        return true;
    }
    if (request.action === 'generate_alt_text') {
        getAltTextSuggestion(request.imageBase64).then(sendResponse);
        return true;
    }
    if (request.action === 'analyze_page') {
        analyzePageAccessibility(request.violations, request.pageContext).then(sendResponse);
        return true;
    }
    if (request.action === 'detect_patterns') {
        detectPatterns(request.violations).then(sendResponse);
        return true;
    }
    if (request.action === 'prioritize_issues') {
        prioritizeIssues(request.violations).then(sendResponse);
        return true;
    }
    if (request.action === 'set_api_key') {
        initializeGemini(request.apiKey);
        sendResponse({ success: true });
    }
    if (request.action === 'set_groq_api_key') {
        initializeGroq(request.apiKey);
        sendResponse({ success: true });
    }
    if (request.action === 'set_ai_provider') {
        setAIProvider(request.provider);
        sendResponse({ success: true });
    }
});
