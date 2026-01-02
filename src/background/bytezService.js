// Bytez API Integration - FIXED VERSION
let bytezApiKey = null;
const BYTEZ_BASE_URL = 'https://api.bytez.com/models/v2/openai/v1';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
let currentModel = DEFAULT_MODEL;

export const SUPPORTED_MODELS = {
    GPT_OSS_120B: 'openai/gpt-oss-120b',
    GEMINI_1_5_FLASH: 'google/gemini-1.5-flash',
    GEMINI_2_0_FLASH_EXP: 'google/gemini-2.0-flash-exp',
    QWEN_3_0_6B: 'Qwen/Qwen3-0.6B',
    QWEN_3_CODER_30B_INSTRUCT: 'Qwen/Qwen3-Coder-30B-A3B-Instruct',
    LLAMA_3_2_11B_VISION_INSTRUCT: 'meta-llama/Llama-3.2-11B-Vision-Instruct',
    MISTRAL_7B_INSTRUCT_V0_1: 'mistralai/Mistral-7B-Instruct-v0.1'
};

export const initializeBytez = (apiKey) => {
    bytezApiKey = apiKey;
    chrome.storage.local.set({ bytezApiKey: apiKey });
    // Also refresh model
    chrome.storage.local.get(['bytezModel'], (result) => {
        if (result.bytezModel) {
            currentModel = result.bytezModel;
        }
    });
};

// Initialize from storage on load
chrome.storage.local.get(['bytezApiKey', 'bytezModel'], (result) => {
    if (result.bytezApiKey) {
        bytezApiKey = result.bytezApiKey;
    }
    if (result.bytezModel) {
        currentModel = result.bytezModel;
    }
});

// Helper to extract JSON from response
const extractJSON = (text) => {
    if (typeof text !== 'string') return JSON.stringify(text);
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? jsonMatch[0] : text;
};

// Helper to call Bytez API - CORRECTED ENDPOINT
const callBytezAPI = async (prompt, options = {}) => {
    if (!bytezApiKey) {
        throw new Error('Bytez API not initialized. Please provide a valid API key.');
    }

    // Ensure we have the latest model
    const result = await chrome.storage.local.get(['bytezModel']);
    if (result.bytezModel) {
        currentModel = result.bytezModel;
    }

    const modelId = options.model || currentModel || DEFAULT_MODEL;
    // Correct endpoint: POST to /chat/completions
    const url = `${BYTEZ_BASE_URL}/chat/completions`;

    const body = {
        model: modelId,
        messages: [
            {
                role: "user",
                content: prompt
            }
        ],
        temperature: 0.7,
        max_tokens: 2048,
        stream: false
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${bytezApiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`API Response Status: ${response.status}`, errorText);
            throw new Error(`Bytez API Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        // Handle Bytez response format
        let output = data.choices?.[0]?.message?.content ||
            data.result?.content ||
            data.output ||
            data.message?.content ||
            data.content ||
            JSON.stringify(data);

        return output;
    } catch (error) {
        throw error;
    }
};

export const getExplanationAndFix = async (issue, htmlContext) => {
    if (!bytezApiKey) {
        const result = await chrome.storage.local.get(['bytezApiKey']);
        if (result.bytezApiKey) {
            initializeBytez(result.bytezApiKey);
        } else {
            return { error: 'Bytez API not initialized. Please provide API Key.' };
        }
    }

    const truncatedHtml = htmlContext.substring(0, 300) + (htmlContext.length > 300 ? '...' : '');

    const prompt = `Fix this accessibility issue:
Error: ${issue.help}
Code: ${truncatedHtml}
Impact: ${issue.impact}

Respond in JSON:
{"explanation": "brief fix explanation", "fix": "corrected code", "remediation": {"type": "setAttribute", "target": "selector", "attribute": "attr", "value": "val"}}`;

    try {
        const text = await callBytezAPI(prompt);
        try {
            const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
            const parsed = JSON.parse(jsonStr);

            if (parsed.remediation && !['setAttribute', 'removeAttribute', 'setText', 'replaceElement'].includes(parsed.remediation.type)) {
                parsed.remediation = null;
            }

            return parsed;
        } catch (e) {
            console.error('JSON Parse Error:', e);
            return {
                explanation: text,
                fix: '',
                remediation: null,
                error: 'Could not parse AI response as JSON'
            };
        }
    } catch (error) {
        console.error('Bytez Error:', error);
        return { error: `Failed to generate fix: ${error.message}` };
    }
};

export const getAltTextSuggestion = async (imageBase64) => {
    if (!bytezApiKey) {
        const result = await chrome.storage.local.get(['bytezApiKey']);
        if (result.bytezApiKey) {
            initializeBytez(result.bytezApiKey);
        } else {
            return { error: 'Bytez API not initialized.' };
        }
    }

    const prompt = `Generate descriptive alt text (under 125 chars): Brief, descriptive text for screen readers.`;

    try {
        const text = await callBytezAPI(prompt);
        return { altText: text.trim() };
    } catch (error) {
        console.error('Bytez Alt Text Error:', error);
        return { error: 'Failed to generate alt text suggestion.' };
    }
};

export const analyzePageAccessibility = async (violations, pageContext) => {
    if (!bytezApiKey) {
        const result = await chrome.storage.local.get(['bytezApiKey']);
        if (result.bytezApiKey) {
            initializeBytez(result.bytezApiKey);
        } else {
            return { error: 'Bytez API not initialized.' };
        }
    }

    const prompt = `Audit accessibility issues on: ${pageContext.url}
Total Issues: ${violations.length}
Types: ${violations.map(v => v.id).join(', ')}

Respond JSON:
{"score": 75, "priorities": ["issue1", "issue2"], "patterns": ["pattern1"], "quickWins": ["fix1"], "summary": "brief text"}`;

    try {
        const text = await callBytezAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Bytez Analysis Error:', error);
        return {
            error: 'Failed to analyze page',
            score: 0,
            priorities: [],
            patterns: [],
            quickWins: [],
            summary: ''
        };
    }
};

export const detectPatterns = async (violations) => {
    if (!bytezApiKey || violations.length === 0) {
        return { patterns: [] };
    }

    const issuesSummary = violations.map(v => ({
        id: v.id,
        impact: v.impact,
        count: v.nodes.length
    }));

    const prompt = `Find patterns:
${JSON.stringify(issuesSummary, null, 2)}

Respond JSON:
{"patterns": [{"type": "name", "issues": ["id1"], "suggestion": "fix"}]}`;

    try {
        const text = await callBytezAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Bytez Pattern Detection Error:', error);
        return { patterns: [] };
    }
};

export const prioritizeIssues = async (violations) => {
    if (!bytezApiKey || violations.length === 0) {
        return { priorities: [] };
    }

    const prompt = `Rank by priority:
${violations.slice(0, 10).map((v, i) => `${i + 1}. ${v.help} (${v.impact})`).join('\n')}

Respond JSON:
{"priorities": [{"index": 0, "reason": "highest impact"}]}`;

    try {
        const text = await callBytezAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Bytez Priority Ranking Error:', error);
        return { priorities: [] };
    }
};