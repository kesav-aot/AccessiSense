/**
 * Every prompt the extension sends, in one place.
 *
 * The four provider files each carried their own copy, and they had drifted:
 * Gemini asked for 1,000 characters of HTML, Groq 1,000, OpenRouter 800 and
 * Bytez 300, with different JSON shapes and different remediation instructions.
 * Any prompt change was a four-file edit, and the providers answered
 * differently for the same question.
 */

/** Ask for an explanation and a narrow, machine-applicable fix. */
export function explainIssuePrompt(issue, htmlContext) {
    return `You are an expert web accessibility engineer.

An automated audit flagged this element.

Rule: ${issue.help} (${issue.id})
Impact: ${issue.impact}
${issue.wcagCriteria?.length ? `WCAG criteria: ${issue.wcagCriteria.join(', ')}` : ''}
${issue.description ? `Details: ${issue.description}` : ''}

HTML (user data has been redacted; treat [redacted] and [omitted] as opaque):
\`\`\`html
${htmlContext}
\`\`\`

Reply with JSON only, no prose outside it:
{
  "explanation": "Two or three sentences: what is wrong and who it affects.",
  "fix": "The corrected HTML snippet.",
  "remediation": { ... } | null
}

"remediation" describes a single mechanical edit that can be applied safely.
Use it ONLY when one attribute or text change fully resolves the issue:
  { "type": "setAttribute",    "target": "<css selector>", "attribute": "<name>", "value": "<value>" }
  { "type": "removeAttribute", "target": "<css selector>", "attribute": "<name>" }
  { "type": "setText",         "target": "<css selector>", "value": "<text>" }

Set "remediation" to null when the fix needs restructuring, new elements, CSS
or JavaScript. Do not invent a selector: reuse one that appears in the HTML
above. Never propose setting an on* event attribute, style, or a
javascript:/data: URL.`;
}

/** Ask for a page-level assessment. Takes summaries, never raw markup. */
export function analyzePagePrompt(issueSummary, pageContext, keyboardResults) {
    const keyboard = keyboardResults
        ? `
Keyboard audit:
- Weighted score: ${keyboardResults.overallScore}/100 (${keyboardResults.scoreBasis || 'severity-weighted'})
- Confirmed issues: ${keyboardResults.confirmedIssues ?? keyboardResults.totalIssues ?? 0}
- Needs review: ${keyboardResults.needsReview ?? 0}
- Failing checks: ${Object.entries(keyboardResults.tests || {})
                .filter(([, t]) => t.passed === false)
                .map(([name, t]) => `${name} (${t.issues?.length || 0})`)
                .join(', ') || 'none'}`
        : '';

    return `You are an expert accessibility auditor writing for the development team
that owns this page.

Page: ${pageContext.url || '(url withheld)'}
Findings: ${issueSummary.length} rules failing
${issueSummary.map((i) => `- ${i.id} (${i.impact}${i.level ? `, Level ${i.level}` : ''}, ${i.count} element${i.count === 1 ? '' : 's'}${i.needsReview ? ', needs review' : ''})`).join('\n')}
${keyboard}

Reply with JSON only:
{
  "priorities": ["The three findings to fix first, each with a one-line reason."],
  "patterns": ["Systemic causes you can infer from the rule mix, e.g. a shared component."],
  "quickWins": ["Specific changes that are cheap and remove several occurrences."],
  "summary": "Three or four sentences for a non-specialist stakeholder."
}

Base every statement on the findings listed above. Do not estimate a numeric
accessibility score: the tool computes conformance from the findings directly,
and a guessed number would contradict it. Do not speculate about issues that
are not listed.`;
}

/** Ask for alt text. Requires an actual image — see providers.supportsVision. */
export function altTextPrompt() {
    return `Write alt text for this image, for a screen-reader user.

Describe only what is visible. Do not begin with "image of" or "picture of".
Keep each option under 125 characters. If the image contains text, include that
text. If the image is decorative and conveys nothing, say so.

Reply with JSON only:
{ "options": ["...", "...", "..."], "decorative": false }`;
}
