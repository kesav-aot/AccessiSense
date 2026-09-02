/**
 * Scan history.
 *
 * Previously each entry stored only a URL, a timestamp and three counts, capped
 * at 50 globally across every site, with no way to compare two entries — so the
 * History tab could not answer the question it exists for: did this get better
 * or worse? Entries now carry the scan configuration and a rule fingerprint,
 * are grouped by origin, and can be diffed.
 */

import { calculateRiskIndex, summariseConformance, groupIssuesByLevel, issuesAtOrBelow } from './wcagConfig.js';

const KEY = 'scanHistory';
const MAX_ENTRIES_PER_ORIGIN = 25;
const MAX_ENTRIES_TOTAL = 200;

/** Origin + path, without query or fragment, as the grouping key. */
function pageKey(url) {
    try {
        const parsed = new URL(url);
        return `${parsed.origin}${parsed.pathname}`;
    } catch {
        return url || 'unknown';
    }
}

/**
 * Build a history entry from a scan result.
 * @param {Object} scan
 * @param {Array} scan.issues
 * @param {Object} [scan.metrics]
 * @param {Object} [scan.coverage]
 * @param {Object} [scan.keyboardResults]
 * @param {string} [scan.url]
 * @returns {Object}
 */
export function buildHistoryEntry(scan) {
    const issues = scan.issues || [];
    const url = scan.url || (typeof window !== 'undefined' ? window.location.href : '');
    const level = (scan.coverage?.levels || ['wcag-aa']).includes('wcag-aaa')
        ? 'AAA'
        : (scan.coverage?.levels || ['wcag-aa']).includes('wcag-aa') ? 'AA' : 'A';

    const grouped = groupIssuesByLevel(issues);
    const summary = summariseConformance(issuesAtOrBelow(grouped, level));

    const violations = issues.filter((i) => i.resultType !== 'incomplete');

    return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date: new Date().toISOString(),
        url,
        pageKey: pageKey(url),
        // The configuration matters: a run at Level A is not comparable with a
        // run at AAA, and the old entries recorded neither.
        config: {
            level,
            version: scan.coverage?.version || null,
            bestPractices: scan.coverage?.includeBestPractices ?? null,
        },
        counts: {
            total: violations.length,
            critical: violations.filter((i) => i.impact === 'critical').length,
            serious: violations.filter((i) => i.impact === 'serious').length,
            moderate: violations.filter((i) => i.impact === 'moderate').length,
            minor: violations.filter((i) => i.impact === 'minor').length,
            needsReview: issues.length - violations.length,
            occurrences: violations.reduce((sum, i) => sum + (i.nodes?.length || 0), 0),
        },
        failingCriteria: summary.failingCriteria,
        // The fingerprint is what makes a diff possible.
        rules: violations.map((i) => ({ id: i.id, impact: i.impact, count: i.nodes?.length || 0 })),
        keyboardScore: scan.keyboardResults?.overallScore ?? null,
        riskIndex: calculateRiskIndex(issues, scan.metrics?.interactiveElements || 0),
    };
}

/** @returns {Promise<Array>} */
export async function getScanHistory() {
    try {
        if (typeof chrome === 'undefined' || !chrome.storage?.local) return [];
        const result = await chrome.storage.local.get(KEY);
        const history = result[KEY];
        return Array.isArray(history) ? history : [];
    } catch (error) {
        console.error('AccessiSense: could not read scan history', error);
        return [];
    }
}

/**
 * Append an entry, pruning per origin so one busy site cannot evict every
 * other site's history.
 * @param {Object} scan
 * @returns {Promise<Array>} The updated history
 */
export async function saveScanToHistory(scan) {
    try {
        const entry = buildHistoryEntry(scan);
        const history = await getScanHistory();

        const combined = [entry, ...history];

        const perPage = new Map();
        const kept = [];
        for (const item of combined) {
            const key = item.pageKey || pageKey(item.url);
            const count = perPage.get(key) || 0;
            if (count >= MAX_ENTRIES_PER_ORIGIN) continue;
            perPage.set(key, count + 1);
            kept.push(item);
            if (kept.length >= MAX_ENTRIES_TOTAL) break;
        }

        await chrome.storage.local.set({ [KEY]: kept });
        return kept;
    } catch (error) {
        console.error('AccessiSense: could not save scan history', error);
        return getScanHistory();
    }
}

/** @returns {Promise<Array>} */
export async function clearScanHistory() {
    try {
        await chrome.storage.local.remove(KEY);
        return [];
    } catch (error) {
        console.error('AccessiSense: could not clear scan history', error);
        return [];
    }
}

/**
 * Compare two history entries.
 *
 * @param {Object} previous - The older entry
 * @param {Object} current - The newer entry
 * @returns {{fixed: Array, introduced: Array, persisting: Array, comparable: boolean, reason?: string, delta: Object}}
 */
export function diffEntries(previous, current) {
    if (!previous || !current) {
        return { fixed: [], introduced: [], persisting: [], comparable: false, reason: 'Two scans are needed to compare.', delta: {} };
    }

    const comparable =
        previous.config?.level === current.config?.level &&
        previous.config?.version === current.config?.version;

    const prevRules = new Map((previous.rules || []).map((r) => [r.id, r]));
    const currRules = new Map((current.rules || []).map((r) => [r.id, r]));

    const fixed = [];
    const introduced = [];
    const persisting = [];

    for (const [id, rule] of prevRules) {
        if (!currRules.has(id)) fixed.push(rule);
    }
    for (const [id, rule] of currRules) {
        const before = prevRules.get(id);
        if (!before) introduced.push(rule);
        else persisting.push({ ...rule, previousCount: before.count, countDelta: rule.count - before.count });
    }

    return {
        comparable,
        reason: comparable
            ? undefined
            : `These scans used different settings (${previous.config?.level || '?'}/${previous.config?.version || '?'} vs ${current.config?.level || '?'}/${current.config?.version || '?'}), so the difference is not a like-for-like comparison.`,
        fixed,
        introduced,
        persisting,
        delta: {
            total: (current.counts?.total || 0) - (previous.counts?.total || 0),
            critical: (current.counts?.critical || 0) - (previous.counts?.critical || 0),
            occurrences: (current.counts?.occurrences || 0) - (previous.counts?.occurrences || 0),
            keyboardScore:
                current.keyboardScore !== null && previous.keyboardScore !== null
                    ? current.keyboardScore - previous.keyboardScore
                    : null,
        },
    };
}

/**
 * History grouped by page, newest first within each group.
 * @param {Array} history
 * @returns {Array<{pageKey: string, url: string, entries: Array}>}
 */
export function groupHistoryByPage(history) {
    const groups = new Map();
    for (const entry of history || []) {
        const key = entry.pageKey || pageKey(entry.url);
        if (!groups.has(key)) groups.set(key, { pageKey: key, url: entry.url, entries: [] });
        groups.get(key).entries.push(entry);
    }
    for (const group of groups.values()) {
        group.entries.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    }
    return Array.from(groups.values()).sort(
        (a, b) => Date.parse(b.entries[0].date) - Date.parse(a.entries[0].date)
    );
}
