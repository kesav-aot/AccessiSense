/**
 * HTML report rendering.
 *
 * Replaces two independently hand-built generators (~1,700 lines of string
 * concatenation) that had each grown their own inline stylesheet and had
 * drifted apart — `minor` rendered blue in one and yellow in the other. Both
 * report shapes now share one stylesheet derived from design/tokens.js, one
 * escaping helper and one issue renderer.
 *
 * Report-specific fixes:
 *  - `href="${issue.helpUrl}"` was unescaped and `undefined` for every
 *    custom-validator finding, producing a "Learn more" link to `undefined`.
 *  - Element details were re-parsed out of an HTML string with regexes, which
 *    missed unquoted and multi-line attributes.
 *  - Failed pages in a multi-page run rendered as pages with zero findings.
 */

import { SEVERITY, SEVERITY_ORDER, severityOf, cssVariables } from '../design/tokens.js';
import { summariseConformance, groupIssuesByLevel, issuesAtOrBelow } from '../utils/wcagConfig.js';

/** Escape for HTML text and quoted attribute values. */
export function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Escape a URL for an href, rejecting scheme-based injection.
 * Returns '' when the URL is not safe to link, so the caller can omit the link.
 */
export function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    const trimmed = value.trim();
    if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';
    if (!/^(https?:|mailto:|#|\/)/i.test(trimmed)) return '';
    return escapeHtml(trimmed);
}

/** Safe src for an embedded screenshot: only the data URLs we produce. */
function safeImageSrc(value) {
    if (typeof value !== 'string') return '';
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(value)) return '';
    return escapeHtml(value);
}

const STYLES = `
${cssVariables()}

*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: 15px;
  line-height: 1.6;
  color: var(--c-ink);
  background: var(--c-surface-sunken);
}
.wrap { max-width: 1100px; margin: 0 auto; padding: 0 20px 64px; }

.masthead { background: var(--c-ink); color: #fff; padding: 40px 0 32px; margin-bottom: 28px; }
.masthead .wrap { padding-bottom: 0; }
.masthead h1 { margin: 0 0 8px; font-size: 1.9rem; letter-spacing: -0.02em; }
.masthead p { margin: 0; opacity: 0.75; font-size: var(--fs-small); }
.masthead dl { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 20px 0 0; }
.masthead dt { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.6; }
.masthead dd { margin: 2px 0 0; font-weight: 600; font-size: var(--fs-small); }

h2 { font-size: 1.3rem; margin: 40px 0 14px; letter-spacing: -0.01em; }
h3 { font-size: var(--fs-lg); margin: 0 0 6px; }
h4 { font-size: var(--fs-small); margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--c-ink-subtle); }

.panel { background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 8px; padding: 20px 22px; margin-bottom: 16px; }

.verdict { display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; }
.verdict .big { font-size: 2.4rem; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.verdict .pass { color: var(--sev-critical); }
.verdict.is-pass .big { color: #15803d; }

.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 16px 0 0; }
.tile { background: var(--c-surface-muted); border: 1px solid var(--c-border); border-radius: 6px; padding: 12px 14px; }
.tile .n { display: block; font-size: 1.6rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
.tile .l { display: block; font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--c-ink-subtle); margin-top: 4px; }

/* Severity is carried by a glyph, a word and a rail — never colour alone. */
.badge {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;
  padding: 3px 8px; border-radius: 4px; border: 1px solid;
}
.badge .glyph { font-size: 0.8em; }
${SEVERITY_ORDER.map((key) => `.badge.sev-${key} { background: var(--sev-${key}-wash); color: var(--sev-${key}-text); border-color: var(--sev-${key}-border); }`).join('\n')}
.badge.meta { background: var(--c-surface-sunken); color: var(--c-ink-muted); border-color: var(--c-border); }

.issue { background: var(--c-surface); border: 1px solid var(--c-border); border-left-width: 4px; border-radius: 6px; padding: 18px 20px; margin-bottom: 12px; }
${SEVERITY_ORDER.map((key) => `.issue.sev-${key} { border-left-color: var(--sev-${key}); }`).join('\n')}
.issue-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 10px; }
.issue-head .rule-id { margin-left: auto; font-family: ui-monospace, Menlo, monospace; font-size: 0.75rem; color: var(--c-ink-subtle); }
.issue > p { margin: 0 0 10px; }
.issue .desc { color: var(--c-ink-muted); font-size: var(--fs-base); }
.issue .learn { font-size: var(--fs-small); }

.occurrences { margin-top: 14px; border-top: 1px solid var(--c-border); padding-top: 14px; }
.occurrence { background: var(--c-surface-muted); border: 1px solid var(--c-border); border-radius: 6px; padding: 12px 14px; margin-bottom: 10px; }
.occurrence:last-child { margin-bottom: 0; }
.occurrence .num { font-size: 0.6875rem; font-weight: 700; color: var(--c-ink-subtle); text-transform: uppercase; letter-spacing: 0.07em; }
.occurrence p { margin: 6px 0 0; font-size: var(--fs-small); }
.attrs { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 8px 0 0; font-size: 0.75rem; }
.attrs span { font-family: ui-monospace, Menlo, monospace; background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 3px; padding: 1px 5px; }
.attrs b { color: var(--c-ink-subtle); font-weight: 600; }

pre { margin: 8px 0 0; background: var(--c-ink); color: #e8eef2; padding: 10px 12px; border-radius: 6px; overflow-x: auto; font-size: 0.75rem; line-height: 1.5; }
code { font-family: ui-monospace, Menlo, monospace; }
.selector code { display: block; background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 4px; padding: 5px 8px; font-size: 0.75rem; overflow-x: auto; }
img.evidence { max-width: 100%; height: auto; border: 1px solid var(--c-border); border-radius: 6px; margin-top: 8px; display: block; }

table { width: 100%; border-collapse: collapse; min-width: 520px; }
.table-scroll { overflow-x: auto; }
th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid var(--c-border); font-size: var(--fs-small); }
th { background: var(--c-surface-muted); font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--c-ink-subtle); }
td.num { font-variant-numeric: tabular-nums; }

.notice { border: 1px solid; border-radius: 6px; padding: 14px 16px; margin-bottom: 16px; }
.notice-fail { background: var(--sev-critical-wash); border-color: var(--sev-critical-border); color: var(--sev-critical-text); }
.notice-warn { background: var(--sev-moderate-wash); border-color: var(--sev-moderate-border); color: var(--sev-moderate-text); }
.notice-info { background: var(--c-brand-soft); border-color: var(--c-border); color: var(--c-ink-muted); }
.notice h4 { color: inherit; }
.notice ul { margin: 8px 0 0; padding-left: 20px; }
.notice li { font-size: var(--fs-small); }

.page-block { background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 8px; margin-bottom: 24px; overflow: hidden; }
.page-block > header { background: var(--c-surface-muted); padding: 18px 22px; border-bottom: 1px solid var(--c-border); }
.page-block > header h3 { word-break: break-all; }
.page-block > .body { padding: 18px 22px; }
.page-block.failed > header { background: var(--sev-critical-wash); border-bottom-color: var(--sev-critical-border); }

footer { margin-top: 40px; padding-top: 18px; border-top: 1px solid var(--c-border); color: var(--c-ink-subtle); font-size: 0.75rem; }

@media print {
  body { background: #fff; }
  .masthead { background: #fff; color: #000; border-bottom: 2px solid #000; }
  .masthead p, .masthead dt { opacity: 1; color: #333; }
  .panel, .issue, .page-block { break-inside: avoid; border-color: #999; }
  pre { background: #f4f4f4; color: #000; }
}
`;

/** Full document wrapper. */
function document_(title, body) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLES}</style>
</head>
<body>
${body}
</body>
</html>`;
}

/** Severity badge with glyph + word, so colour is never the only cue. */
function badge(issue) {
    const token = severityOf(issue);
    const key = Object.keys(SEVERITY).find((k) => SEVERITY[k] === token) || 'minor';
    return `<span class="badge sev-${key}"><span class="glyph" aria-hidden="true">${token.glyph}</span>${escapeHtml(token.label)}</span>`;
}

/**
 * Describe one element from its real attributes.
 *
 * Nodes carry an `attributes` map when the content script supplies one. When
 * only an HTML string is available we show the snippet rather than regex-parsing
 * it — the previous regex approach silently missed unquoted and multi-line
 * attributes and reported them as absent.
 */
function renderAttributes(node) {
    const attrs = node.attributes;
    if (!attrs || typeof attrs !== 'object') return '';
    const entries = Object.entries(attrs).filter(([, v]) => v !== null && v !== undefined && v !== '');
    if (!entries.length) return '';
    return `<div class="attrs">${entries
        .map(([name, value]) => `<span><b>${escapeHtml(name)}</b>=${escapeHtml(String(value).slice(0, 80))}</span>`)
        .join('')}</div>`;
}

function renderOccurrence(node, index) {
    const target = Array.isArray(node.target) ? node.target.join(' ') : String(node.target || '');
    const src = safeImageSrc(node.screenshot);

    return `<div class="occurrence">
  <span class="num">Element ${index + 1}</span>
  ${renderAttributes(node)}
  <div class="selector"><code>${escapeHtml(target)}</code></div>
  ${node.html ? `<pre><code>${escapeHtml(String(node.html).slice(0, 600))}</code></pre>` : ''}
  ${node.failureSummary ? `<p>${escapeHtml(node.failureSummary)}</p>` : ''}
  ${src ? `<img class="evidence" src="${src}" alt="Screenshot of the affected element" loading="lazy">` : ''}
</div>`;
}

/** One finding. */
export function renderIssue(issue) {
    const token = severityOf(issue);
    const key = Object.keys(SEVERITY).find((k) => SEVERITY[k] === token) || 'minor';
    const nodes = Array.isArray(issue.nodes) ? issue.nodes : [];
    const help = safeUrl(issue.helpUrl);
    const criteria = Array.isArray(issue.wcagCriteria) ? issue.wcagCriteria : [];

    return `<article class="issue sev-${key}">
  <div class="issue-head">
    ${badge(issue)}
    ${issue.wcagLevel ? `<span class="badge meta">WCAG ${escapeHtml(issue.wcagLevel)}</span>` : ''}
    ${criteria.length ? `<span class="badge meta">${criteria.map(escapeHtml).join(', ')}</span>` : ''}
    ${issue.tier === 'advisory' ? '<span class="badge meta">Advisory</span>' : ''}
    <span class="rule-id">${escapeHtml(issue.id)}</span>
  </div>
  <h3>${escapeHtml(issue.help)}</h3>
  ${issue.description ? `<p class="desc">${escapeHtml(issue.description)}</p>` : ''}
  ${help ? `<p class="learn"><a href="${help}" target="_blank" rel="noopener noreferrer">How to fix this &rarr;</a></p>` : ''}
  ${nodes.length ? `<div class="occurrences">
    <h4>Affected elements (${nodes.length})</h4>
    ${nodes.slice(0, 25).map(renderOccurrence).join('')}
    ${nodes.length > 25 ? `<p class="desc">and ${nodes.length - 25} more.</p>` : ''}
  </div>` : ''}
</article>`;
}

/** Findings ordered most-severe first, then by occurrence count. */
function sortIssues(issues) {
    return [...issues].sort((a, b) => {
        const rank = severityOf(a).rank - severityOf(b).rank;
        if (rank !== 0) return rank;
        return (b.nodes?.length || 0) - (a.nodes?.length || 0);
    });
}

/** Conformance panel: counts and criteria, never an invented percentage. */
function renderConformance(issues, level = 'AA') {
    const grouped = groupIssuesByLevel(issues);
    const scoped = issuesAtOrBelow(grouped, level);
    const summary = summariseConformance(scoped);

    return `<section class="panel">
  <h4>WCAG ${escapeHtml(level)} conformance</h4>
  <div class="verdict ${summary.passed ? 'is-pass' : ''}">
    <span class="big">${summary.failingCriteria.length}</span>
    <span>success criteria failing at Level ${escapeHtml(level)}${summary.passed ? ' — no violations detected in the tested scope' : ''}</span>
  </div>
  ${summary.failingCriteria.length ? `<p class="desc" style="margin-top:10px">${summary.failingCriteria.map((c) => escapeHtml(c)).join(' · ')}</p>` : ''}
  <div class="tiles">
    <div class="tile"><span class="n">${summary.failingRules}</span><span class="l">Rules failing</span></div>
    <div class="tile"><span class="n">${summary.occurrences}</span><span class="l">Elements affected</span></div>
    <div class="tile"><span class="n">${summary.needsReview}</span><span class="l">Need review</span></div>
    <div class="tile"><span class="n">${summary.bySeverity.critical}</span><span class="l">Critical</span></div>
  </div>
  <p class="desc" style="margin-top:12px;font-size:0.8125rem">
    WCAG conformance is pass or fail per success criterion. This report states which criteria
    fail in the tested scope; it does not compute a percentage, because a percentage of a
    binary requirement is not meaningful.
  </p>
</section>`;
}

/** What the scan looked at, so a reader knows the limits of a clean result. */
function renderCoverage(coverage, metrics) {
    if (!coverage && !metrics) return '';
    return `<section class="panel">
  <h4>Scope of this scan</h4>
  <div class="table-scroll"><table>
    <tbody>
      ${coverage ? `
      <tr><th>Conformance target</th><td>WCAG ${escapeHtml(coverage.version)} Level ${escapeHtml((coverage.levels || []).join(', ').replace(/wcag-/g, '').toUpperCase())}</td></tr>
      <tr><th>Best practices</th><td>${coverage.includeBestPractices ? 'Included' : 'Excluded'}</td></tr>
      <tr><th>Automated rules evaluated</th><td class="num">${escapeHtml(coverage.rulesEvaluated ?? 'n/a')}</td></tr>` : ''}
      ${metrics ? `
      <tr><th>Elements on page</th><td class="num">${escapeHtml(metrics.totalElements)}</td></tr>
      <tr><th>Interactive elements</th><td class="num">${escapeHtml(metrics.interactiveElements)}</td></tr>
      <tr><th>Maximum DOM depth</th><td class="num">${escapeHtml(metrics.domDepth)}</td></tr>` : ''}
    </tbody>
  </table></div>
  <p class="desc" style="margin-top:12px;font-size:0.8125rem">
    Automated testing covers a minority of WCAG success criteria. A clean automated
    result is not a conformance claim; criteria such as meaningful alt text, logical
    focus order and reading level require human judgement.
  </p>
</section>`;
}

/** Keyboard section, with the score basis stated. */
function renderKeyboard(keyboard) {
    if (!keyboard) return '';
    const rows = Object.entries(keyboard.tests || {})
        .map(([name, test]) => {
            const label = name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
            const status = test.error
                ? 'Errored'
                : test.passed === null ? 'Not run' : test.passed ? 'Passed' : `${test.issues?.length || 0} issue(s)`;
            return `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(status)}</td><td class="num">${escapeHtml(keyboard.breakdown?.[name]?.weight ?? 0)}</td></tr>`;
        })
        .join('');

    const allIssues = Object.values(keyboard.tests || {}).flatMap((t) => t.issues || []);

    return `<section class="panel">
  <h4>Keyboard operability</h4>
  <div class="verdict"><span class="big">${escapeHtml(keyboard.overallScore)}</span><span>out of 100</span></div>
  <p class="desc" style="margin-top:6px">${escapeHtml(keyboard.scoreBasis || 'Severity-weighted issues per focusable element.')}</p>
  <div class="tiles">
    <div class="tile"><span class="n">${escapeHtml(keyboard.confirmedIssues ?? keyboard.totalIssues ?? 0)}</span><span class="l">Confirmed</span></div>
    <div class="tile"><span class="n">${escapeHtml(keyboard.needsReview ?? 0)}</span><span class="l">Need review</span></div>
    <div class="tile"><span class="n">${escapeHtml(keyboard.focusableElements ?? 0)}</span><span class="l">Focusable elements</span></div>
  </div>
  ${keyboard.incompleteTests?.length ? `<div class="notice notice-warn" style="margin-top:14px">
    <h4>Partial evidence</h4>
    <p>These checks could not see everything they needed: ${escapeHtml(keyboard.incompleteTests.join(', '))}. Cross-origin stylesheets are the usual cause.</p>
  </div>` : ''}
  <div class="table-scroll" style="margin-top:14px"><table>
    <thead><tr><th>Check</th><th>Result</th><th>Weight</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  ${allIssues.length ? `<div class="occurrences">
    <h4>Keyboard findings</h4>
    ${allIssues.slice(0, 40).map((i) => `<div class="occurrence">
      <span class="num">${escapeHtml(i.severity)}${i.needsReview ? ' · needs review' : ''}</span>
      <p>${escapeHtml(i.message)}</p>
      ${i.selector ? `<div class="selector"><code>${escapeHtml(i.selector)}</code></div>` : ''}
    </div>`).join('')}
  </div>` : ''}
</section>`;
}

/** Model-generated narrative, labelled as such. */
function renderInsights(insights) {
    if (!insights || insights.error) return '';
    const list = (items, title) =>
        items?.length
            ? `<div style="margin-top:12px"><h4>${escapeHtml(title)}</h4><ul style="margin:6px 0 0;padding-left:20px">${items.map((i) => `<li style="font-size:var(--fs-small)">${escapeHtml(i)}</li>`).join('')}</ul></div>`
            : '';

    return `<section class="panel">
  <h4>AI commentary${insights.provider ? ` · ${escapeHtml(insights.provider)}` : ''}</h4>
  ${insights.summary ? `<p>${escapeHtml(insights.summary)}</p>` : ''}
  ${list(insights.priorities, 'Suggested order of work')}
  ${list(insights.patterns, 'Possible systemic causes')}
  ${list(insights.quickWins, 'Low-effort changes')}
  <p class="desc" style="margin-top:12px;font-size:0.8125rem">
    Generated by a language model from the findings above. It is interpretation, not
    measurement — the counts and criteria elsewhere in this report are the audit result.
  </p>
</section>`;
}

/**
 * Single-page report.
 *
 * @param {Object} data
 * @param {Array} data.issues
 * @param {string} data.url
 * @param {Object} [data.keyboardResults]
 * @param {Object} [data.aiInsights]
 * @param {Object} [data.metrics]
 * @param {Object} [data.coverage]
 * @param {string} [data.level='AA']
 * @returns {string}
 */
export function renderSinglePageReport(data) {
    const {
        issues = [],
        url = '',
        keyboardResults = null,
        aiInsights = null,
        metrics = null,
        coverage = null,
        level = 'AA',
    } = data;

    const sorted = sortIssues(issues);
    const violations = sorted.filter((i) => i.resultType !== 'incomplete');
    const review = sorted.filter((i) => i.resultType === 'incomplete');
    const generated = new Date();

    // Split the headline counts by scope, so the masthead and the conformance
    // panel cannot disagree. Advisory findings and criteria outside the target
    // level are counted separately rather than folded into "failing rules".
    const conformanceFailures = violations.filter((i) => i.tier !== 'advisory');
    const advisory = violations.filter((i) => i.tier === 'advisory');

    const body = `
<header class="masthead">
  <div class="wrap">
    <h1>Accessibility audit</h1>
    <p>${escapeHtml(url || 'Single page')}</p>
    <dl>
      <div><dt>Generated</dt><dd>${escapeHtml(generated.toLocaleString())}</dd></div>
      <div><dt>Conformance failures</dt><dd>${conformanceFailures.length} rule${conformanceFailures.length === 1 ? '' : 's'}</dd></div>
      <div><dt>Needs review</dt><dd>${review.length}</dd></div>
      <div><dt>Advisory</dt><dd>${advisory.length}</dd></div>
      <div><dt>Target</dt><dd>WCAG ${escapeHtml(coverage?.version || '2.1')} Level ${escapeHtml(level)}</dd></div>
    </dl>
  </div>
</header>
<div class="wrap">
  ${renderConformance(issues, level)}
  ${renderCoverage(coverage, metrics)}
  ${renderKeyboard(keyboardResults)}
  ${renderInsights(aiInsights)}

  <h2>Conformance failures</h2>
  ${conformanceFailures.length === 0
        ? '<div class="notice notice-info"><h4>No automated violations</h4><p>No failing rules were detected in the tested scope. This is not a conformance claim — see the scope note above.</p></div>'
        : conformanceFailures.map(renderIssue).join('')}

  ${advisory.length ? `<h2>Advisory (${advisory.length})</h2>
  <div class="notice notice-info"><h4>Recommendations, not failures</h4><p>These are good practice with no success criterion behind them. They do not affect conformance and do not fail a CI gate.</p></div>
  ${advisory.map(renderIssue).join('')}` : ''}

  ${review.length ? `<h2>Needs human review (${review.length})</h2>
  <div class="notice notice-warn"><h4>Not confirmed failures</h4><p>Automated testing could not decide these. Each needs a person to check it before it is reported as a defect or dismissed.</p></div>
  ${review.map(renderIssue).join('')}` : ''}

  <footer>
    Generated by AccessiSense${coverage?.axeVersion ? ` using axe-core ${escapeHtml(coverage.axeVersion)}` : ''}.
    Print to PDF from your browser to share this as a document.
  </footer>
</div>`;

    return document_(`Accessibility audit — ${url || 'report'}`, body);
}

/**
 * Multi-page report.
 *
 * Pages that failed render as failures and are excluded from every aggregate.
 * Previously a failed page was stored with `viewports: []` and rendered as a
 * page block with no findings, so a reader concluded it had passed.
 *
 * @param {Array} results - Records from scanStorage
 * @returns {string}
 */
export function renderMultiPageReport(results = []) {
    const scanned = results.filter((r) => !r.error && (r.viewports?.length || 0) > 0);
    const failed = results.filter((r) => r.error || (r.viewports?.length || 0) === 0);

    // Aggregate over successful pages only.
    let totalRules = 0;
    let totalOccurrences = 0;
    let totalKeyboardIssues = 0;
    const criteria = new Set();
    const bySeverity = { critical: 0, serious: 0, moderate: 0, minor: 0 };

    for (const page of scanned) {
        const merged = new Map();
        for (const viewport of page.viewports || []) {
            for (const issue of viewport.issues || []) {
                if (!merged.has(issue.id)) merged.set(issue.id, issue);
            }
        }
        totalRules += merged.size;
        for (const issue of merged.values()) {
            totalOccurrences += issue.nodes?.length || 0;
            if (issue.impact && bySeverity[issue.impact] !== undefined) bySeverity[issue.impact]++;
            for (const c of issue.wcagCriteria || []) criteria.add(c);
        }
        totalKeyboardIssues += page.keyboardResults?.confirmedIssues ?? page.keyboardResults?.totalIssues ?? 0;
    }

    const generated = new Date();

    const failureNotice = failed.length
        ? `<div class="notice notice-fail">
    <h4>${failed.length} of ${results.length} page${results.length === 1 ? '' : 's'} could not be scanned</h4>
    <p>These pages are <strong>not</strong> represented in the totals below. An unscanned page is not a passing page.</p>
    <ul>${failed.map((p) => `<li><code>${escapeHtml(p.url)}</code> — ${escapeHtml(p.error || 'No viewport completed.')}</li>`).join('')}</ul>
  </div>`
        : '';

    const pageBlocks = results.map((page) => {
        const isFailed = page.error || (page.viewports?.length || 0) === 0;

        let label = page.url;
        try {
            label = new URL(page.url).pathname || '/';
        } catch {
            // Keep the raw string. `new URL()` used to throw here and take the
            // whole report down when a URL was malformed.
        }

        if (isFailed) {
            return `<section class="page-block failed">
  <header>
    <span class="badge sev-critical"><span class="glyph" aria-hidden="true">▲</span>Not scanned</span>
    <h3>${escapeHtml(label)}</h3>
    <p class="desc">${escapeHtml(page.url)}</p>
  </header>
  <div class="body">
    <div class="notice notice-fail">
      <h4>Scan failed</h4>
      <p>${escapeHtml(page.error || 'No viewport completed.')}</p>
      ${page.warnings?.length ? `<ul>${page.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
    </div>
    <p class="desc">No accessibility conclusion can be drawn about this page. Re-run the scan for it.</p>
  </div>
</section>`;
        }

        const merged = new Map();
        for (const viewport of page.viewports || []) {
            for (const issue of viewport.issues || []) {
                if (!merged.has(issue.id)) merged.set(issue.id, issue);
            }
        }
        const issues = sortIssues(Array.from(merged.values()));

        const viewportRows = (page.viewports || [])
            .map((v) => `<tr><th>${escapeHtml(v.name)}</th><td>${escapeHtml(v.dimensions)}${v.actualViewport ? ` (actual ${escapeHtml(v.actualViewport.width)}×${escapeHtml(v.actualViewport.height)})` : ''}</td><td class="num">${(v.issues || []).length}</td></tr>`)
            .join('');

        return `<section class="page-block">
  <header>
    <h3>${escapeHtml(label)}</h3>
    <p class="desc">${escapeHtml(page.url)}</p>
    ${page.warnings?.length ? `<div class="notice notice-warn" style="margin-top:12px">
      <h4>Partial results</h4>
      <ul>${page.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
    </div>` : ''}
  </header>
  <div class="body">
    <div class="table-scroll"><table>
      <thead><tr><th>Viewport</th><th>Requested size</th><th>Findings</th></tr></thead>
      <tbody>${viewportRows}</tbody>
    </table></div>
    ${renderConformance(issues, 'AA')}
    ${renderKeyboard(page.keyboardResults)}
    ${renderInsights(page.aiInsights)}
    <h4 style="margin-top:20px">Findings (${issues.length} unique rules)</h4>
    ${issues.length === 0
                ? '<div class="notice notice-info"><p>No failing rules detected on this page in the tested scope.</p></div>'
                : issues.map(renderIssue).join('')}
  </div>
</section>`;
    }).join('');

    const body = `
<header class="masthead">
  <div class="wrap">
    <h1>Multi-page accessibility audit</h1>
    <p>${scanned.length} of ${results.length} page${results.length === 1 ? '' : 's'} scanned successfully</p>
    <dl>
      <div><dt>Generated</dt><dd>${escapeHtml(generated.toLocaleString())}</dd></div>
      <div><dt>Pages scanned</dt><dd>${scanned.length}</dd></div>
      <div><dt>Pages failed</dt><dd>${failed.length}</dd></div>
      <div><dt>Viewports each</dt><dd>3</dd></div>
    </dl>
  </div>
</header>
<div class="wrap">
  ${failureNotice}

  <section class="panel">
    <h4>Across the ${scanned.length} page${scanned.length === 1 ? '' : 's'} that were scanned</h4>
    <div class="tiles">
      <div class="tile"><span class="n">${criteria.size}</span><span class="l">Distinct criteria failing</span></div>
      <div class="tile"><span class="n">${totalRules}</span><span class="l">Rule failures (page-summed)</span></div>
      <div class="tile"><span class="n">${totalOccurrences}</span><span class="l">Elements affected</span></div>
      <div class="tile"><span class="n">${bySeverity.critical}</span><span class="l">Critical</span></div>
      <div class="tile"><span class="n">${totalKeyboardIssues}</span><span class="l">Keyboard findings</span></div>
    </div>
  </section>

  <h2>Pages</h2>
  ${pageBlocks || '<div class="notice notice-info"><p>No results were stored for this run.</p></div>'}

  <footer>Generated by AccessiSense. Totals exclude pages that could not be scanned.</footer>
</div>`;

    return document_('Multi-page accessibility audit', body);
}
