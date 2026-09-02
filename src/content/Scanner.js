import axe from 'axe-core';
import {
    buildAxeConfig,
    getWCAGLevelFromTags,
    getWCAGVersionsFromTags,
    getIntroducedVersion,
    matchesWCAGSelection,
} from '../utils/wcagConfig.js';
import { EXCLUDED_SELECTORS } from '../utils/dom.js';
import { runAllCustomValidators } from './CustomValidators.js';

// Re-exported so existing importers keep working; the implementation lives in
// wcagConfig.js so the Node CLI can apply the same filter without loading
// axe-core.
export { matchesWCAGSelection };

/**
 * In-flight scans, keyed by configuration.
 *
 * Previously a single module-level promise was shared by every caller, and the
 * 30-second "failsafe" nulled it without aborting axe.run(). A second scan then
 * started concurrently, and when the first finally settled its `finally` block
 * cleared the *second* scan's guard — defeating the deduplication exactly when
 * it was needed. Keying by config also means a scan for a different
 * configuration is no longer served a cached result for the wrong one.
 */
const inFlight = new Map();

const AXE_TIMEOUT_MS = 30_000;

/** Stable key for a scan configuration. */
function configKey(config) {
    return JSON.stringify({
        levels: [...(config.levels || [])].sort(),
        version: config.version || null,
        bestPractices: config.includeBestPractices !== false,
        advisory: config.includeAdvisory !== false,
    });
}

/** Context excluding the extension's own injected DOM. */
function buildContext() {
    return { exclude: EXCLUDED_SELECTORS.map((sel) => [sel]) };
}

/**
 * Run an accessibility scan.
 *
 * @param {Object} [config]
 * @param {Array<string>} [config.levels] - e.g. ['wcag-aa']
 * @param {string} [config.version] - '2.0' | '2.1' | '2.2'
 * @param {boolean} [config.includeBestPractices]
 * @param {boolean} [config.includeAdvisory]
 * @returns {Promise<{issues: Array, metrics: Object, environment: Object, coverage: Object, error?: string}>}
 */
export const runScan = async (config = {}) => {
    const key = configKey(config);
    const existing = inFlight.get(key);
    if (existing) return existing;

    const promise = executeScan(config).finally(() => {
        // Only ever clear our own entry.
        if (inFlight.get(key) === promise) inFlight.delete(key);
    });

    inFlight.set(key, promise);
    return promise;
};

async function executeScan(config) {
    const levels = config.levels?.length ? config.levels : ['wcag-aa'];
    const version = config.version || '2.1';
    const includeBestPractices = config.includeBestPractices !== false;
    const includeAdvisory = config.includeAdvisory !== false;

    // Ask axe only for the tags the selection needs, instead of running every
    // tag and post-filtering. The extension and the CLI now derive their tag
    // set from the same buildAxeConfig() call, so both report the same rules.
    const base = buildAxeConfig(levels, version, includeBestPractices);
    const axeConfig = {
        runOnly: base.runOnly,
        resultTypes: ['violations', 'incomplete'],
        iframes: true,
        preload: false,
    };

    const context = buildContext();
    let timedOut = false;

    try {
        // A real timeout: the race rejects, so the caller is told the scan did
        // not finish rather than being handed a silently-empty result.
        const withTimeout = (promise) =>
            Promise.race([
                promise,
                new Promise((_, reject) =>
                    setTimeout(() => {
                        timedOut = true;
                        reject(new Error(`Scan exceeded ${AXE_TIMEOUT_MS / 1000}s`));
                    }, AXE_TIMEOUT_MS)
                ),
            ]);

        let results;
        try {
            results = await withTimeout(axe.run(context, axeConfig));
        } catch (initialError) {
            if (timedOut) throw initialError;
            console.warn('AccessiSense: scan failed, retrying without iframes', initialError);
            results = await withTimeout(axe.run(context, { ...axeConfig, iframes: false }));
        }

        const enrich = (item, resultType) => ({
            ...item,
            wcagLevel: getWCAGLevelFromTags(item.tags),
            wcagVersions: getWCAGVersionsFromTags(item.tags),
            introducedVersion: getIntroducedVersion(item.tags),
            tier: (item.tags || []).includes('best-practice') ? 'advisory' : 'wcag',
            resultType,
            needsReview: resultType === 'incomplete',
        });

        const violations = (results.violations || []).map((v) => enrich(v, 'violation'));

        // Findings axe could not decide on. Kept as a separate resultType with a
        // needsReview flag rather than prefixing "[Needs Review]" onto the rule
        // text, which leaked into CSV exports and report headings and could not
        // be filtered or counted.
        const incomplete = (results.incomplete || []).map((item) => ({
            ...enrich(item, 'incomplete'),
            impact: item.impact || 'moderate',
            description: `${item.description || ''} Requires manual confirmation.`.trim(),
        }));

        let customIssues = [];
        try {
            customIssues = runAllCustomValidators({ includeAdvisory }) || [];
        } catch (customError) {
            console.error('AccessiSense: custom validation failed', customError);
        }

        const all = [...violations, ...incomplete, ...customIssues];
        const filtered = all.filter((item) =>
            matchesWCAGSelection(item, levels, includeBestPractices, version)
        );

        const metrics = getPageMetrics();

        return {
            issues: filtered,
            metrics,
            // What the scan actually looked at, so a report can say so.
            coverage: {
                levels,
                version,
                includeBestPractices,
                includeAdvisory,
                axeTags: base.runOnly.values,
                rulesEvaluated: (results.violations?.length || 0) +
                    (results.passes?.length || 0) +
                    (results.incomplete?.length || 0),
                filteredOut: all.length - filtered.length,
                customValidatorsRun: true,
            },
            environment: {
                viewport: { width: window.innerWidth, height: window.innerHeight },
                userAgent: navigator.userAgent,
                axeVersion: axe.version,
                timestamp: new Date().toISOString(),
            },
        };
    } catch (error) {
        console.error('AccessiSense: scan failed', error);
        // Report the failure rather than returning an empty issue list, which
        // is indistinguishable from a clean page.
        return {
            issues: [],
            metrics: null,
            error: error?.message || String(error),
            timedOut,
            environment: {
                viewport: { width: window.innerWidth, height: window.innerHeight },
                timestamp: new Date().toISOString(),
            },
        };
    }
}

/**
 * Page metrics used for coverage reporting and the risk-index denominator.
 *
 * DOM depth is computed in a single pass with an explicit stack. The previous
 * version walked from every element back to the root (O(n·depth)), which on a
 * large page was a measurable freeze on its own.
 */
export function getPageMetrics() {
    const metrics = {
        domDepth: 0,
        totalElements: 0,
        interactiveElements: 0,
        scripts: 0,
        iframes: 0,
        pageWeight: 0,
        loadTime: 0,
    };

    try {
        metrics.totalElements = document.querySelectorAll('*').length;
        metrics.interactiveElements = document.querySelectorAll(
            'a[href], button, input, select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])'
        ).length;
        metrics.scripts = document.querySelectorAll('script').length;
        metrics.iframes = document.querySelectorAll('iframe').length;
    } catch { /* ignore */ }

    try {
        let maxDepth = 0;
        const stack = [[document.documentElement, 1]];
        while (stack.length) {
            const [node, depth] = stack.pop();
            if (depth > maxDepth) maxDepth = depth;
            for (const child of node.children) stack.push([child, depth + 1]);
        }
        metrics.domDepth = maxDepth;
    } catch { /* ignore */ }

    try {
        const resources = performance.getEntriesByType('resource');
        metrics.pageWeight = resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);
        const [navigation] = performance.getEntriesByType('navigation');
        if (navigation) metrics.loadTime = Math.round(navigation.duration);
    } catch { /* ignore */ }

    return metrics;
}
