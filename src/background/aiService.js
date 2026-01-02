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
    // Use stable Gemini 1.5 Flash as primary model
    return genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
};

// Helper for delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper to extract JSON from AI response
const extractJSON = (text) => {
    const startIndex = text.indexOf('{');
    if (startIndex === -1) return text;

    let braceCount = 0;
    let endIndex = -1;

    for (let i = startIndex; i < text.length; i++) {
        if (text[i] === '{') braceCount++;
        else if (text[i] === '}') {
            braceCount--;
            if (braceCount === 0) {
                endIndex = i;
                break;
            }
        }
    }

    if (endIndex !== -1) {
        return text.substring(startIndex, endIndex + 1);
    }
    return text;
};

// Helper to handle API calls with retry and fallback
const callGeminiWithFallback = async (prompt, systemInstruction = null) => {
    const maxRetries = 3;
    let attempt = 0;

    while (attempt < maxRetries) {
        try {
            // Try primary model (Gemini 1.5 Flash - stable)
            const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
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
                console.warn('Gemini primary model unavailable, trying experimental fallback...');
                try {
                    // Fallback to experimental model (Gemini 2.0 Flash Exp)
                    const fallbackModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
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
            const jsonStr = extractJSON(text);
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
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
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
            const jsonStr = extractJSON(text);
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
export const analyzePageAccessibility = async (violations, pageContext, keyboardResults = null) => {
    if (!genAI) {
        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            initializeAI(result.geminiApiKey);
        } else {
            return { error: 'AI not initialized.' };
        }
    }

    let keyboardContext = '';
    if (keyboardResults) {
        keyboardContext = `
Keyboard Navigation Data:
- Overall Score: ${keyboardResults.overallScore}%
- Total Issues: ${keyboardResults.totalIssues}
- Major Failures: ${Object.entries(keyboardResults.tests)
                .filter(([_, test]) => !test.passed)
                .map(([key, test]) => `${key} (${test.issues.length} issues)`)
                .join(', ')}
`;
    }

    const prompt = `You are an expert accessibility auditor. Analyze this page's accessibility based on both structural scans and manual keyboard navigation tests:

Page URL: ${pageContext.url}
Structural Issues Found: ${violations.length}
Issue Types: ${violations.map(v => v.id).join(', ')}
${keyboardContext}

Provide a comprehensive assessment including:
1. Overall accessibility score (0-100)
2. Top 3 priority issues to fix (merging structural and keyboard findings)
3. Systematic patterns you notice in the implementation
4. Quick wins (specific, high-impact fixes)
5. A concise executive summary

Format as JSON: {
  "score": number,
  "priorities": ["high priority issue 1", "high priority issue 2", "high priority issue 3"],
  "patterns": ["systematic problem 1", "systematic problem 2"],
  "quickWins": ["easy fix 1", "easy fix 2"],
  "summary": "professional executive summary"
}`;

    try {
        const response = await callGeminiWithFallback(prompt);
        if (!response) throw new Error('No response from AI');
        const text = response.text();
        const jsonStr = extractJSON(text);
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
        const jsonStr = extractJSON(text);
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
        const jsonStr = extractJSON(text);
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Priority Ranking Error:', error);
        return { priorities: [] };
    }
};

// NOTE: Message listener removed - all routing handled by unifiedAIService.js
// This prevents duplicate message handlers and race conditions