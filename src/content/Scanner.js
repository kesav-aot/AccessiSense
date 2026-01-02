import axe from 'axe-core';
import {
    buildAxeConfig,
    getWCAGLevelFromTags,
    getWCAGVersionsFromTags,
    WCAG_LEVELS
} from '../utils/wcagConfig.js';

import { runAllCustomValidators } from './CustomValidators.js';

// Track if a scan is currently running (shared promise)
let currentScanPromise = null;
let scanTimeout = null;

/**
 * Check if a violation matches the selected WCAG levels AND version
 * @param {Object} violation - Axe-core violation object
 * @param {Array<string>} selectedLevels - Selected WCAG levels
 * @param {boolean} includeBestPractices - Whether to include best practices
 * @param {string} selectedVersion - Selected WCAG version (e.g., '2.0', '2.1', '2.2')
 * @returns {boolean} True if violation matches selected levels AND version
 */
function matchesWCAGLevels(violation, selectedLevels, includeBestPractices = true, selectedVersion = '2.1') {
    if (!selectedLevels || selectedLevels.length === 0) {
        return true; // No filter, show all
    }

    // Always show custom validators if they found something
    if (violation.source === 'custom-validator') {
        return true;
    }

    const violationLevel = getWCAGLevelFromTags(violation.tags);

    // If it's a best practice issue and we're including them, show it
    if (!violationLevel && violation.tags && violation.tags.includes('best-practice')) {
        return includeBestPractices;
    }

    // WCAG VERSION FILTERING: Check if violation applies to selected version
    if (selectedVersion && violation.wcagVersions && violation.wcagVersions.length > 0) {
        const selectedVersionNum = parseFloat(selectedVersion);
        // Only include rules from selected version or earlier
        const matchesVersion = violation.wcagVersions.some(versionStr => {
            const versionNum = parseFloat(versionStr);
            return versionNum <= selectedVersionNum;
        });
        if (!matchesVersion) {
            return false; // Rule is from a newer WCAG version, exclude it
        }
    }

    // Convert selected levels to standard format (A, AA, AAA)
    const selectedLevelNames = selectedLevels.map(level => {
        if (level === WCAG_LEVELS.A || level === 'wcag-a') return 'A';
        if (level === WCAG_LEVELS.AA || level === 'wcag-aa') return 'AA';
        if (level === WCAG_LEVELS.AAA || level === 'wcag-aaa') return 'AAA';
        return null;
    }).filter(Boolean);

    // Check if violation level is in selected levels
    // Note: WCAG is cumulative - AA includes A, AAA includes AA and A
    if (selectedLevelNames.includes('AAA')) {
        return true; // AAA includes all levels
    }
    if (selectedLevelNames.includes('AA')) {
        return violationLevel === 'A' || violationLevel === 'AA';
    }
    if (selectedLevelNames.includes('A')) {
        return violationLevel === 'A';
    }

    return false;
}

/**
 * Run accessibility scan with optional WCAG configuration
 * @param {Object} config - Scan configuration
 * @param {Array<string>} config.levels - WCAG levels to test (e.g., ['wcag-a', 'wcag-aa'])
 * @param {string} config.version - WCAG version (e.g., '2.1')
 * @returns {Array} Array of violations enriched with WCAG metadata
 */
export const runScan = async (config = {}) => {
    // If a scan is already running, return the same promise to avoid overlap
    if (currentScanPromise) {
        return currentScanPromise;
    }

    currentScanPromise = (async () => {
        // Build axe-core configuration based on WCAG preferences
        const axeConfig = {
            runOnly: {
                type: 'tag',
                values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice', 'experimental', 'section508']
            },
            resultTypes: ['violations', 'incomplete']
        };

        axeConfig.iframes = true;
        axeConfig.preload = false;

        const context = {
            exclude: [
                ['#accessisense-root'],
                ['#accessisense-filters'],
                ['#accessisense-sidebar-root'],
                ['.accessisense-overlay'],
                ['[id^="accessisense-"]'],
                ['[id^="jam-coms-"]'],
                ['[id^="jam-root-"]'],
                ['.jam-extension'],
                ['#jam-sidebar-root'],
                ['[class*="accessisense-"]']
            ]
        };

        // Safety timeout - axe-core can occasionally hang on complex sites
        const AXE_TIMEOUT = 30000; // 30 seconds

        try {
            // Clear any old timeout
            if (scanTimeout) clearTimeout(scanTimeout);

            // Set a failsafe to clear the scanning state if it hangs
            scanTimeout = setTimeout(() => {
                if (currentScanPromise) {
                    console.warn('AccessiSense: Scan timed out after 30s. Resetting state.');
                    currentScanPromise = null;
                }
            }, AXE_TIMEOUT);

            let results;
            try {
                results = await axe.run(context, axeConfig);
            } catch (initialError) {
                console.warn('AccessiSense: Initial scan failed, retrying without iframes...', initialError);
                axeConfig.iframes = false;
                results = await axe.run(context, axeConfig);
            }

            // Enrich violations with WCAG level and version metadata
            let enrichedViolations = results.violations.map(violation => ({
                ...violation,
                wcagLevel: getWCAGLevelFromTags(violation.tags),
                wcagVersions: getWCAGVersionsFromTags(violation.tags),
                resultType: 'violation'
            }));

            // CRITICAL: Also capture incomplete results (issues needing human review)
            let incompleteIssues = results.incomplete.map(incomplete => ({
                ...incomplete,
                wcagLevel: getWCAGLevelFromTags(incomplete.tags),
                wcagVersions: getWCAGVersionsFromTags(incomplete.tags),
                resultType: 'incomplete',
                impact: incomplete.impact || 'moderate',
                help: `[Needs Review] ${incomplete.help}`,
                description: `${incomplete.description || ''} This issue requires manual review or AI analysis to confirm.`
            }));

            // Run Custom Validators
            try {
                const customIssues = runAllCustomValidators();
                if (customIssues && customIssues.length > 0) {
                    enrichedViolations = [...enrichedViolations, ...customIssues];
                }
            } catch (customError) {
                console.error('AccessiSense: Custom validation failed', customError);
            }

            // Combine all results
            let allIssues = [...enrichedViolations, ...incompleteIssues];

            // Post-scan filtering
            if (config.levels && config.levels.length > 0) {
                allIssues = allIssues.filter(violation =>
                    matchesWCAGLevels(violation, config.levels, config.includeBestPractices, config.version)
                );
            }

            // Capture Page Metrics for coverage
            const metrics = await getPageMetrics();

            return {
                issues: allIssues,
                metrics: metrics,
                environment: {
                    viewport: {
                        width: window.innerWidth,
                        height: window.innerHeight
                    },
                    userAgent: navigator.userAgent,
                    timestamp: new Date().toISOString()
                }
            };
        } catch (error) {
            console.error('AccessiSense: Scan failed completely', error);
            return { issues: [], error: error.message };
        } finally {
            currentScanPromise = null;
            if (scanTimeout) {
                clearTimeout(scanTimeout);
                scanTimeout = null;
            }
        }
    })();

    return currentScanPromise;
};

/**
 * Capture performance and structure metrics related to accessibility
 */
async function getPageMetrics() {
    const metrics = {
        domDepth: 0,
        totalElements: document.querySelectorAll('*').length,
        interactiveElements: document.querySelectorAll('a, button, input, select, textarea').length,
        scripts: document.querySelectorAll('script').length,
        iframes: document.querySelectorAll('iframe').length,
        pageWeight: 0, // In bytes
        loadTime: 0
    };

    // Calculate DOM depth
    try {
        let maxDepth = 0;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
        while (walker.nextNode()) {
            let depth = 0;
            let node = walker.currentNode;
            while (node.parentElement) {
                depth++;
                node = node.parentElement;
            }
            if (depth > maxDepth) maxDepth = depth;
        }
        metrics.domDepth = maxDepth;
    } catch (e) { }

    // Page weight from performance API
    try {
        const resources = performance.getEntriesByType('resource');
        metrics.pageWeight = resources.reduce((acc, res) => acc + (res.transferSize || 0), 0);

        const navigation = performance.getEntriesByType('navigation')[0];
        if (navigation) {
            metrics.loadTime = navigation.duration;
        }
    } catch (e) { }

    return metrics;
}
