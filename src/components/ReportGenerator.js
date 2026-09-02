/**
 * Exports: HTML, JSON and CSV.
 *
 * Rendering lives in reportTemplate.js. This module builds the payloads and
 * hands them to the background for download.
 *
 * Downloads previously worked by injecting an `<a download>` into the *host
 * page*, clicking it, and revoking the object URL synchronously — which fails
 * under a strict page CSP and can cancel the download. The extension holds the
 * `downloads` permission, so the background does it properly now.
 */

import { renderSinglePageReport } from './reportTemplate.js';
import { severityOf } from '../design/tokens.js';
import { extractCriteria } from '../utils/wcagConfig.js';

/** Ask the background to save a file. Falls back to an anchor outside the extension. */
async function download(content, filename, mimeType) {
    if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'download_file',
                content,
                filename,
                mimeType,
            });
            if (response?.success) return { success: true };
            return { success: false, error: response?.error || 'Download failed.' };
        } catch (error) {
            return { success: false, error: error?.message || 'Could not reach the extension background.' };
        }
    }

    // Non-extension context (the CLI writes files directly, so this is only a
    // safety net for tests and previews).
    if (typeof document === 'undefined') return { success: false, error: 'No download mechanism available.' };
    try {
        const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        return { success: true };
    } catch (error) {
        return { success: false, error: error?.message || 'Download failed.' };
    }
}

function stamp() {
    return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

/**
 * Build and download the HTML report.
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function generateReport(issues, keyboardResults = null, aiInsights = null, metrics = null, extra = {}) {
    const html = renderSinglePageReport({
        issues: issues || [],
        url: typeof window !== 'undefined' ? window.location.href : '',
        keyboardResults,
        aiInsights,
        metrics,
        coverage: extra.coverage || null,
        level: extra.level || 'AA',
    });

    return download(html, `accessisense-report-${stamp()}.html`, 'text/html');
}

/** Render the report without downloading it (used by the CLI). */
export function buildReportHtml(data) {
    return renderSinglePageReport(data);
}

/**
 * Download the raw findings as JSON.
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function exportJson(issues, keyboardResults = null, aiInsights = null, metrics = null, extra = {}) {
    const list = issues || [];
    const violations = list.filter((i) => i.resultType !== 'incomplete');
    const review = list.filter((i) => i.resultType === 'incomplete');

    const data = {
        schemaVersion: 2,
        tool: 'AccessiSense',
        timestamp: new Date().toISOString(),
        url: typeof window !== 'undefined' ? window.location.href : '',
        coverage: extra.coverage || null,
        summary: {
            failingRules: violations.length,
            needsReview: review.length,
            occurrences: violations.reduce((sum, i) => sum + (i.nodes?.length || 0), 0),
            bySeverity: countBySeverity(violations),
            failingCriteria: Array.from(new Set(violations.flatMap((i) => extractCriteria(i)))).sort(),
        },
        issues: list,
        keyboardResults,
        aiInsights,
        metrics,
    };

    return download(JSON.stringify(data, null, 2), `accessisense-data-${stamp()}.json`, 'application/json');
}

function countBySeverity(issues) {
    const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    for (const issue of issues) {
        if (counts[issue.impact] !== undefined) counts[issue.impact]++;
    }
    return counts;
}

/**
 * Escape one CSV cell.
 *
 * Cells are sourced from the scanned page's own markup, so a value beginning
 * `=`, `+`, `-` or `@` would be evaluated as a formula when the file is opened
 * in Excel, Sheets or Numbers. Prefixing with a single quote neutralises that
 * while remaining readable.
 */
export function csvCell(value) {
    let text = value === null || value === undefined ? '' : String(value);
    text = text.replace(/[\r\n]+/g, ' ').trim();

    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;

    return `"${text.replace(/"/g, '""')}"`;
}

const CSV_HEADERS = [
    'Page URL',
    'Rule ID',
    'Status',
    'Severity',
    'WCAG Level',
    'WCAG Criteria',
    'Tier',
    'Title',
    'Description',
    'Element Selector',
    'Element Detail',
    'HTML Snippet',
    'Help URL',
];

/**
 * Build the CSV text for a set of findings.
 * Separated from the download so it can be tested and reused by the CLI.
 * @param {Array} issues
 * @param {string} [pageUrl]
 * @returns {string}
 */
export function buildCsv(issues, pageUrl = '') {
    const rows = (issues || []).flatMap((issue) => {
        const nodes = issue.nodes?.length ? issue.nodes : [{}];
        const token = severityOf(issue);
        const criteria = extractCriteria(issue);

        return nodes.map((node) => [
            pageUrl,
            issue.id,
            issue.resultType === 'incomplete' ? 'Needs review' : 'Failing',
            token.label,
            issue.wcagLevel || '',
            criteria.join(' '),
            issue.tier === 'advisory' ? 'Advisory' : 'WCAG',
            issue.help,
            issue.description,
            Array.isArray(node.target) ? node.target.join(' ') : (node.target || ''),
            node.failureSummary || '',
            node.html || '',
            issue.helpUrl || '',
        ].map(csvCell).join(','));
    });

    // A BOM so Excel reads the file as UTF-8 instead of mangling the non-ASCII
    // characters that appear throughout the rule text.
    const BOM = '\uFEFF';
    return `${BOM}${[CSV_HEADERS.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`;
}

/**
 * Download the findings as CSV.
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function exportCSV(issues) {
    if (!issues || issues.length === 0) {
        return { success: false, error: 'There are no findings to export.' };
    }
    const url = typeof window !== 'undefined' ? window.location.href : '';
    return download(buildCsv(issues, url), `accessisense-issues-${stamp()}.csv`, 'text/csv');
}
