import axe from 'axe-core';
import {
    buildAxeConfig,
    getWCAGLevelFromTags,
    getWCAGVersionsFromTags,
    WCAG_LEVELS
} from '../utils/wcagConfig.js';

// Track if a scan is currently running
let isScanning = false;

/**
 * Check if a violation matches the selected WCAG levels
 * @param {Object} violation - Axe-core violation object
 * @param {Array<string>} selectedLevels - Selected WCAG levels (e.g., ['wcag-a', 'wcag-aa'])
 * @returns {boolean} True if violation matches selected levels
 */
function matchesWCAGLevels(violation, selectedLevels, includeBestPractices = true) {
    if (!selectedLevels || selectedLevels.length === 0) {
        return true; // No filter, show all
    }

    const violationLevel = getWCAGLevelFromTags(violation.tags);

    // If it's a best practice issue and we're including them, show it
    if (!violationLevel && violation.tags.includes('best-practice')) {
        return includeBestPractices;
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
    // Prevent concurrent scans
    if (isScanning) {
        console.warn('AccessiSense: Scan already in progress, skipping...');
        return [];
    }

    isScanning = true;
    try {
        // Build axe-core configuration based on WCAG preferences
        // Note: We run with tags to optimize, but still need to filter results
        const axeConfig = config.levels && config.version
            ? buildAxeConfig(config.levels, config.version, config.includeBestPractices)
            : {
                runOnly: {
                    type: 'tag',
                    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']
                }
            }; // Use default axe-core rules if no config provided

        // Ensure iframes are scanned initially
        axeConfig.iframes = true;

        // Disable asset preloading to prevent "Couldn't load preload assets" errors
        axeConfig.preload = false;

        // Exclude the extension's own UI from the scan
        const context = {
            exclude: [['#accessisense-root']]
        };

        let results;
        try {
            results = await axe.run(context, axeConfig);
        } catch (initialError) {
            console.warn('AccessiSense: Initial scan failed, retrying without iframes...', initialError);
            // Retry without iframes
            axeConfig.iframes = false;
            results = await axe.run(context, axeConfig);
        }

        // Enrich violations with WCAG level and version metadata
        let enrichedViolations = results.violations.map(violation => ({
            ...violation,
            wcagLevel: getWCAGLevelFromTags(violation.tags),
            wcagVersions: getWCAGVersionsFromTags(violation.tags)
        }));

        // Post-scan filtering: Only show violations matching selected WCAG levels
        if (config.levels && config.levels.length > 0) {
            enrichedViolations = enrichedViolations.filter(violation =>
                matchesWCAGLevels(violation, config.levels, config.includeBestPractices)
            );
        }

        return enrichedViolations;
    } catch (error) {
        console.error('AccessiSense: Scan failed completely', error);
        return [];
    } finally {
        isScanning = false;
    }
};
