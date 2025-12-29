import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize OpenRouter API
let openRouterApiKey = null;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-3.5-turbo';

export const initializeOpenRouter = (apiKey) => {
    openRouterApiKey = apiKey;
    chrome.storage.local.set({ openRouterApiKey: apiKey });
};

chrome.storage.local.get(['openRouterApiKey'], (result) => {
    if (result.openRouterApiKey) {
        initializeOpenRouter(result.openRouterApiKey);
    }
});

const extractJSON = (text) => {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        return jsonMatch[0];
    }
    return text;
};

const callOpenRouterAPI = async (prompt, options = {}) => {
    if (!openRouterApiKey) {
        throw new Error('OpenRouter API not initialized');
    }

    let model = options.model || DEFAULT_MODEL;

    try {
        const response = await fetch(OPENROUTER_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${openRouterApiKey}`,
                'HTTP-Referer': chrome.runtime.getURL('/'),
                'X-Title': 'AccessiSense Extension',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.3,
                max_tokens: 1500
            })
        });

        if (!response.ok) {
            let errorMessage = `HTTP ${response.status}`;
            try {
                const errorData = await response.json();
                errorMessage = errorData.error?.message || errorData.message || errorMessage;
                console.error('OpenRouter Error Response:', errorData);
            } catch (e) {
                console.error('OpenRouter Response Text:', await response.text());
            }

            if (response.status === 404 && model !== DEFAULT_MODEL) {
                console.warn(`Model ${model} not found, falling back to ${DEFAULT_MODEL}`);
                return callOpenRouterAPI(prompt, { ...options, model: DEFAULT_MODEL });
            }

            throw new Error(`OpenRouter API Error: ${errorMessage}`);
        }

        const data = await response.json();
        
        if (data.error) {
            throw new Error(`OpenRouter Error: ${data.error.message || JSON.stringify(data.error)}`);
        }

        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            console.error('Unexpected response format:', data);
            throw new Error('Unexpected response format from OpenRouter');
        }

        return data.choices[0].message.content || '';
    } catch (error) {
        console.error('API Call Error:', error);
        throw error;
    }
};

export const getExplanationAndFix = async (issue, htmlContext) => {
    if (!openRouterApiKey) {
        const result = await chrome.storage.local.get(['openRouterApiKey']);
        if (result.openRouterApiKey) {
            initializeOpenRouter(result.openRouterApiKey);
        } else {
            return { error: 'OpenRouter API not initialized. Please provide API Key.' };
        }
    }

    const htmlSnippet = htmlContext.substring(0, 800);
    const prompt = `You are an accessibility expert. Fix this HTML accessibility error.

HTML: \`${htmlSnippet}\`
Error ID: ${issue.id}
Error: ${issue.help}
Impact: ${issue.impact}

RESPOND ONLY WITH THIS JSON STRUCTURE, NO EXTRA TEXT:
{
  "explanation": "One sentence explaining what is wrong",
  "fix": "Corrected HTML code",
  "remediation": {
    "type": "setAttribute|removeAttribute|setText|replaceElement",
    "target": "CSS selector",
    "attribute": "attr name (if setAttribute/removeAttribute)",
    "value": "new value (if setAttribute/setText)",
    "html": "new HTML (if replaceElement)"
  }
}`;

    try {
        const text = await callOpenRouterAPI(prompt);
        try {
            const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
            const parsed = JSON.parse(jsonStr);

            if (parsed.remediation && !['setAttribute', 'removeAttribute', 'setText', 'replaceElement'].includes(parsed.remediation.type)) {
                parsed.remediation = null;
            }

            return parsed;
        } catch (e) {
            console.error('JSON Parse Error:', e);
            return { explanation: text, fix: '', remediation: null };
        }
    } catch (error) {
        console.error('OpenRouter Error:', error);
        return { error: 'Failed to generate fix with OpenRouter.' };
    }
};

export const getAltTextSuggestion = async (imageBase64) => {
    return { error: 'OpenRouter free models may not ensure vision support. Use Gemini.' };
};

export const analyzePageAccessibility = async (violations, pageContext) => {
    if (!openRouterApiKey) {
        const result = await chrome.storage.local.get(['openRouterApiKey']);
        if (result.openRouterApiKey) {
            initializeOpenRouter(result.openRouterApiKey);
        } else {
            return { error: 'OpenRouter API not initialized.' };
        }
    }

    const issueList = violations.slice(0, 10).map(v => `${v.id} (${v.impact}, ${v.nodes.length} occurrences)`).join(', ');

    const prompt = `You are an accessibility auditor. Analyze these issues ONLY:
${issueList}

Total issues: ${violations.length}
Page: ${pageContext.url}

RESPOND ONLY WITH THIS JSON:
{
  "score": 0-100,
  "priorities": ["issue_id_1", "issue_id_2", "issue_id_3"],
  "patterns": ["pattern description 1", "pattern description 2"],
  "quickWins": ["fix description 1", "fix description 2"],
  "summary": "One sentence summary"
}`;

    try {
        const text = await callOpenRouterAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('OpenRouter Analysis Error:', error);
        return { error: 'Failed to analyze page with OpenRouter.' };
    }
};

export const detectPatterns = async (violations) => {
    if (!openRouterApiKey || violations.length === 0) return { patterns: [] };

    const issuesSummary = violations.slice(0, 15).map(v => `${v.id}: ${v.nodes.length} occurrences`).join('\n');

    const prompt = `Identify patterns in these accessibility issues ONLY:
${issuesSummary}

RESPOND ONLY WITH THIS JSON:
{
  "patterns": [
    {
      "type": "pattern name",
      "issues": ["id1", "id2"],
      "suggestion": "How to fix systematically"
    }
  ]
}`;

    try {
        const text = await callOpenRouterAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('OpenRouter Pattern Detection Error:', error);
        return { patterns: [] };
    }
};

export const prioritizeIssues = async (violations) => {
    if (!openRouterApiKey || violations.length === 0) return { priorities: [] };

    const issueList = violations.slice(0, 15).map((v, i) => 
        `${i + 1}. ${v.id}: ${v.help} (${v.impact}, ${v.nodes.length} occurrences)`
    ).join('\n');

    const prompt = `Rank these accessibility issues by fix priority:
${issueList}

RESPOND ONLY WITH THIS JSON:
{
  "priorities": [
    {"index": 1, "issueId": "issue-id", "reason": "Why this is highest priority"},
    {"index": 2, "issueId": "issue-id", "reason": "Why this is second priority"}
  ]
}`;

    try {
        const text = await callOpenRouterAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('OpenRouter Priority Ranking Error:', error);
        return { priorities: [] };
    }
};