import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini API
let genAI = null;

export const initializeAI = (apiKey) => {
    genAI = new GoogleGenerativeAI(apiKey);
    // Persist key
    chrome.storage.local.set({ geminiApiKey: apiKey });
};

// Helper to get model with fallback
const getModel = () => {
    // Default to Flash Lite, but we'll handle fallbacks in the API calls
    return genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });
};

// Helper for delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper to handle API calls with retry and fallback
const callGeminiWithFallback = async (prompt, systemInstruction = null) => {
    const maxRetries = 3;
    let attempt = 0;

    while (attempt < maxRetries) {
        try {
            // Try primary model (Gemini 2.5 Flash Lite)
            const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });
            const result = await model.generateContent(prompt);
            return result.response;
        } catch (error) {
            // Handle Rate Limit (429)
            if (error.status === 429 || error.message?.includes('429')) {
                console.warn(`Gemini rate limited (Attempt ${attempt + 1}/${maxRetries}). Retrying...`);
                await delay(1000 * Math.pow(2, attempt)); // Exponential backoff: 1s, 2s, 4s
                attempt++;
                continue;
            }

            // Handle Not Found (404) or other fatal errors by trying fallback immediately
            if (error.status === 404 || error.message?.includes('404') || attempt === maxRetries - 1) {
                console.warn('Gemini unavailable or retries exhausted, falling back to Gemini 1.5 Flash...');
                try {
                    // Fallback to stable model (Gemini 1.5 Flash)
                    const fallbackModel = genAI.getGenerativeModel({ model: 'gemini-1.5-flash-001' });
                    const result = await fallbackModel.generateContent(prompt);
                    return result.response;
                } catch (fallbackError) {
                    console.error('Gemini fallback model also failed:', fallbackError);
                    throw fallbackError; // Propagate error if fallback fails
                }
            }

            throw error; // Propagate other errors
        }
    }
};

// Initialize from storage on load
chrome.storage.local.get(['geminiApiKey'], (result) => {
    if (result.geminiApiKey) {
        initializeAI(result.geminiApiKey);
    }
});

export const getExplanationAndFix = async (issue, htmlContext) => {
    // Try to get from storage if not initialized
    if (!genAI) {
        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            initializeAI(result.geminiApiKey);
        } else {
            return { error: 'AI not initialized. Please provide API Key in the extension settings.' };
        }
    }

    const prompt = `You are an expert accessibility developer.
The following HTML snippet has an accessibility error:

HTML: \`${htmlContext}\`
Error: ${issue.help} (${issue.id})
Impact: ${issue.impact}

Explain the issue in simple terms and provide a corrected version of the code snippet.
ALSO provide a structured "remediation" object to programmatically fix the issue if possible.

Supported remediation types:
- "setAttribute": { "type": "setAttribute", "target": "selector", "attribute": "name", "value": "value" }
- "removeAttribute": { "type": "removeAttribute", "target": "selector", "attribute": "name" }
- "setText": { "type": "setText", "target": "selector", "value": "text content" }
- "replaceElement": { "type": "replaceElement", "target": "selector", "html": "new outer HTML" }

Format the response as JSON:
{
  "explanation": "Simple explanation...",
  "fix": "Corrected HTML snippet...",
  "remediation": { "type": "setAttribute", ... } // MUST include valid 'type'
}

IMPORTANT: 'remediation.type' is REQUIRED if remediation is provided.`;

    try {
        const response = await callGeminiWithFallback(prompt);
        if (!response) throw new Error('No response from AI');
        const text = response.text();
        try {
            // Clean up markdown code blocks if present
            const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(jsonStr);

            // Validate remediation object
            if (parsed.remediation && !['setAttribute', 'removeAttribute', 'setText', 'replaceElement'].includes(parsed.remediation.type)) {
                console.warn('Invalid remediation type from AI:', parsed.remediation.type);
                parsed.remediation = null; // Discard invalid remediation to prevent UI errors
            }

            return parsed;
        } catch (e) {
            console.warn('JSON Parse Error:', e);
            return { explanation: text, fix: '', remediation: null };
        }
    } catch (error) {
        console.error('AI Error:', error);
        if (error.message?.includes('429')) {
            return { error: 'Gemini API quota exceeded. Please check your billing or try again later.' };
        }
        return { error: 'Failed to generate fix. Please check your API Key.' };
    }
};

export const getAltTextSuggestion = async (imageBase64) => {
    if (!genAI) {
        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            initializeAI(result.geminiApiKey);
        } else {
            return { error: 'AI not initialized.' };
        }
    }

    // Remove data URL prefix if present
    const base64Data = imageBase64.split(',')[1] || imageBase64;

    const prompt = `Describe this image for a screen reader user (alt text). 
Be concise, descriptive, and focus on the essential information. 
Provide 3 distinct options.
Format as JSON: { "options": ["Option 1", "Option 2", "Option 3"] }`;

    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });
        const result = await model.generateContent([
            prompt,
            {
                inlineData: {
                    data: base64Data,
                    mimeType: "image/jpeg",
                },
            },
        ]);
        const response = result.response;
        const text = response.text();
        try {
            const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
            return JSON.parse(jsonStr);
        } catch (e) {
            return { options: [text] };
        }
    } catch (error) {
        console.error('AI Vision Error:', error);
        return { error: 'Failed to generate alt text.' };
    }
};

/**
 * AI-powered page accessibility analysis
 * Provides overall assessment and recommendations
 */
export const analyzePageAccessibility = async (violations, pageContext) => {
    if (!genAI) {
        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            initializeAI(result.geminiApiKey);
        } else {
            return { error: 'AI not initialized.' };
        }
    }

    const prompt = `You are an expert accessibility auditor. Analyze this page's accessibility:

Page URL: ${pageContext.url}
Total Issues: ${violations.length}
Issue Types: ${violations.map(v => v.id).join(', ')}

Provide:
1. Overall accessibility score (0-100)
2. Top 3 priority issues to fix
3. Patterns you notice
4. Quick wins (easy fixes with high impact)

Format as JSON: {
  "score": number,
  "priorities": ["issue1", "issue2", "issue3"],
  "patterns": ["pattern1", "pattern2"],
  "quickWins": ["win1", "win2"],
  "summary": "brief summary"
}`;

    try {
        const response = await callGeminiWithFallback(prompt);
        if (!response) throw new Error('No response from AI');
        const text = response.text();
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('AI Analysis Error:', error);
        return { error: 'Failed to analyze page. AI quota may be exceeded.' };
    }
};

/**
 * Detect patterns across multiple issues
 */
export const detectPatterns = async (violations) => {
    if (!genAI || violations.length === 0) return { patterns: [] };

    const issuesSummary = violations.map(v => ({
        id: v.id,
        impact: v.impact,
        count: v.nodes.length
    }));

    const prompt = `Analyze these accessibility issues and identify patterns:
${JSON.stringify(issuesSummary, null, 2)}

Identify:
1. Repeated issues that suggest systematic problems
2. Related issues that share root causes
3. Template or component-level problems

Format as JSON: {
  "patterns": [
    {"type": "pattern name", "issues": ["id1", "id2"], "suggestion": "how to fix systematically"}
  ]
}`;

    try {
        const response = await callGeminiWithFallback(prompt);
        if (!response) throw new Error('No response from AI');
        const text = response.text();
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Pattern Detection Error:', error);
        return { patterns: [] };
    }
};

/**
 * AI-based priority ranking of issues
 */
export const prioritizeIssues = async (violations) => {
    if (!genAI || violations.length === 0) return { priorities: [] };

    const prompt = `Rank these accessibility issues by priority for fixing:
${violations.map((v, i) => `${i + 1}. ${v.help} (${v.impact}, ${v.nodes.length} occurrences)`).join('\n')}

Consider:
- User impact
- Number of affected elements
- Severity level
- Ease of fixing

Return top 5 priorities with reasoning.
Format as JSON: {
  "priorities": [
    {"index": number, "reason": "why this is priority"}
  ]
}`;

    try {
        const response = await callGeminiWithFallback(prompt);
        if (!response) throw new Error('No response from AI');
        const text = response.text();
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Priority Ranking Error:', error);
        return { priorities: [] };
    }
};

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'analyze_issue') {
        getExplanationAndFix(request.issue, request.html).then(sendResponse);
        return true; // Keep channel open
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
        initializeAI(request.apiKey);
        sendResponse({ success: true });
    }
});