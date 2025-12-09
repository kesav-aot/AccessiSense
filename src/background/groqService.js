import Groq from 'groq-sdk';

// Initialize Groq API
let groqClient = null;

export const initializeGroq = (apiKey) => {
    groqClient = new Groq({
        apiKey,
        dangerouslyAllowBrowser: true
    });
    // Persist key
    chrome.storage.local.set({ groqApiKey: apiKey });
};

// Initialize from storage on load
chrome.storage.local.get(['groqApiKey'], (result) => {
    if (result.groqApiKey) {
        initializeGroq(result.groqApiKey);
    }
});

// Helper to extract JSON from AI response (handles text before/after JSON)
const extractJSON = (text) => {
    // Try to find JSON object in the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        return jsonMatch[0];
    }
    // If no JSON found, return the text as-is
    return text;
};

// Helper to call Groq API
const callGroqAPI = async (prompt, options = {}) => {
    if (!groqClient) {
        throw new Error('Groq API not initialized');
    }

    // Get selected model from storage, default to llama-3.3-70b-versatile
    const { groqModel } = await chrome.storage.local.get(['groqModel']);
    const model = groqModel || 'llama-3.3-70b-versatile';

    const completion = await groqClient.chat.completions.create({
        messages: [
            {
                role: 'user',
                content: prompt
            }
        ],
        model: model,
        temperature: options.temperature || 0.7,
        max_tokens: options.maxTokens || 2048
    });

    return completion.choices[0]?.message?.content || '';
};

export const getExplanationAndFix = async (issue, htmlContext) => {
    if (!groqClient) {
        const result = await chrome.storage.local.get(['groqApiKey']);
        if (result.groqApiKey) {
            initializeGroq(result.groqApiKey);
        } else {
            return { error: 'Groq API not initialized. Please provide API Key.' };
        }
    }

    const prompt = `
    You are an expert accessibility developer.
    The following HTML snippet has an accessibility error:
    
    HTML: \`${htmlContext.substring(0, 1000)}${htmlContext.length > 1000 ? '...' : ''}\`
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
        const text = await callGroqAPI(prompt);
        try {
            const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
            const parsed = JSON.parse(jsonStr);

            // Validate remediation object
            if (parsed.remediation && !['setAttribute', 'removeAttribute', 'setText', 'replaceElement'].includes(parsed.remediation.type)) {
                console.warn('Invalid remediation type from Groq:', parsed.remediation.type);
                parsed.remediation = null;
            }

            return parsed;
        } catch (e) {
            console.warn('Groq JSON parse error:', e, 'Raw text:', text);
            return { explanation: text, fix: '', remediation: null };
        }
    } catch (error) {
        console.error('Groq Error:', error);
        return { error: 'Failed to generate fix with Groq. Please check your API Key.' };
    }
};

export const getAltTextSuggestion = async (imageBase64) => {
    // Note: Groq doesn't support vision models yet, so this will return an error
    return { error: 'Groq does not support image analysis. Please use Gemini for alt text suggestions.' };
};

export const analyzePageAccessibility = async (violations, pageContext) => {
    if (!groqClient) {
        const result = await chrome.storage.local.get(['groqApiKey']);
        if (result.groqApiKey) {
            initializeGroq(result.groqApiKey);
        } else {
            return { error: 'Groq API not initialized.' };
        }
    }

    const prompt = `
You are an expert accessibility auditor. Analyze this page's accessibility:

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
}
`;

    try {
        const text = await callGroqAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Groq Analysis Error:', error);
        return { error: 'Failed to analyze page with Groq.' };
    }
};

export const detectPatterns = async (violations) => {
    if (!groqClient || violations.length === 0) return { patterns: [] };

    const issuesSummary = violations.map(v => ({
        id: v.id,
        impact: v.impact,
        count: v.nodes.length
    }));

    const prompt = `
Analyze these accessibility issues and identify patterns:
${JSON.stringify(issuesSummary, null, 2)}

Identify:
1. Repeated issues that suggest systematic problems
2. Related issues that share root causes
3. Template or component-level problems

Format as JSON: {
  "patterns": [
    {"type": "pattern name", "issues": ["id1", "id2"], "suggestion": "how to fix systematically"}
  ]
}
`;

    try {
        const text = await callGroqAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Groq Pattern Detection Error:', error);
        return { patterns: [] };
    }
};

export const prioritizeIssues = async (violations) => {
    if (!groqClient || violations.length === 0) return { priorities: [] };

    const prompt = `
Rank these accessibility issues by priority for fixing:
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
}
`;

    try {
        const text = await callGroqAPI(prompt);
        const jsonStr = extractJSON(text.replace(/```json/g, '').replace(/```/g, '').trim());
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error('Groq Priority Ranking Error:', error);
        return { priorities: [] };
    }
};

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'groq_analyze_issue') {
        getExplanationAndFix(request.issue, request.html).then(sendResponse);
        return true;
    }
    if (request.action === 'groq_analyze_page') {
        analyzePageAccessibility(request.violations, request.pageContext).then(sendResponse);
        return true;
    }
    if (request.action === 'groq_detect_patterns') {
        detectPatterns(request.violations).then(sendResponse);
        return true;
    }
    if (request.action === 'groq_prioritize_issues') {
        prioritizeIssues(request.violations).then(sendResponse);
        return true;
    }
    if (request.action === 'set_groq_api_key') {
        initializeGroq(request.apiKey);
        sendResponse({ success: true });
    }
});
