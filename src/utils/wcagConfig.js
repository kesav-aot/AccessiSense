/**
 * WCAG Configuration Utility
 * Provides configuration and metadata for WCAG conformance level testing
 */

// WCAG Conformance Levels
export const WCAG_LEVELS = {
    A: 'wcag-a',
    AA: 'wcag-aa',
    AAA: 'wcag-aaa'
};

// WCAG Versions
export const WCAG_VERSIONS = {
    WCAG_2_0: '2.0',
    WCAG_2_1: '2.1',
    WCAG_2_2: '2.2'
};

// Axe-core tag mappings for WCAG levels and versions
export const AXE_WCAG_TAGS = {
    // WCAG 2.0
    'wcag-a-2.0': ['wcag2a'],
    'wcag-aa-2.0': ['wcag2a', 'wcag2aa'],
    'wcag-aaa-2.0': ['wcag2a', 'wcag2aa', 'wcag2aaa'],

    // WCAG 2.1
    'wcag-a-2.1': ['wcag2a', 'wcag21a'],
    'wcag-aa-2.1': ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    'wcag-aaa-2.1': ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa'],

    // WCAG 2.2
    'wcag-a-2.2': ['wcag2a', 'wcag21a', 'wcag22aa'],
    'wcag-aa-2.2': ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    'wcag-aaa-2.2': ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa']
};

// Maximum coverage tags for comprehensive scanning
export const MAX_COVERAGE_TAGS = [
    // WCAG 2.0
    'wcag2a', 'wcag2aa', 'wcag2aaa',
    // WCAG 2.1
    'wcag21a', 'wcag21aa',
    // WCAG 2.2
    'wcag22aa',
    // Additional standards
    'section508',
    'best-practice',
    'experimental',
    // Categories
    'cat.aria', 'cat.color', 'cat.forms', 'cat.keyboard',
    'cat.language', 'cat.name-role-value', 'cat.parsing',
    'cat.semantics', 'cat.sensory-and-visual-cues',
    'cat.structure', 'cat.tables', 'cat.text-alternatives',
    'cat.time-and-media'
];

// WCAG Level Descriptions
export const WCAG_LEVEL_INFO = {
    A: {
        name: 'Level A',
        description: 'The minimum level of conformance. Addresses the most basic web accessibility features.',
        color: '#10b981', // green
        examples: [
            'All images have alt text',
            'Form inputs have labels',
            'Keyboard navigation is possible',
            'No keyboard traps exist'
        ]
    },
    AA: {
        name: 'Level AA',
        description: 'The recommended level of conformance. Addresses the biggest and most common barriers for disabled users.',
        color: '#3b82f6', // blue
        examples: [
            'Sufficient color contrast (4.5:1 for normal text)',
            'Text can be resized up to 200%',
            'Multiple ways to find pages',
            'Consistent navigation across pages'
        ]
    },
    AAA: {
        name: 'Level AAA',
        description: 'The highest level of conformance. Provides the highest level of accessibility but may not be achievable for all content.',
        color: '#8b5cf6', // purple
        examples: [
            'Enhanced color contrast (7:1 for normal text)',
            'Sign language interpretation for videos',
            'Extended audio descriptions',
            'No time limits on content'
        ]
    }
};

// WCAG Version Information
export const WCAG_VERSION_INFO = {
    '2.0': {
        name: 'WCAG 2.0',
        releaseYear: 2008,
        description: 'The original standard with 12 guidelines organized under 4 principles: Perceivable, Operable, Understandable, and Robust.'
    },
    '2.1': {
        name: 'WCAG 2.1',
        releaseYear: 2018,
        description: 'Extends WCAG 2.0 with additional criteria for mobile accessibility, low vision, and cognitive disabilities.',
        newCriteria: 17
    },
    '2.2': {
        name: 'WCAG 2.2',
        releaseYear: 2023,
        description: 'The latest version with improvements for mobile, cognitive, and low vision accessibility.',
        newCriteria: 9
    }
};

/**
 * Build axe-core configuration for specific WCAG levels and versions
 * @param {Array<string>} levels - WCAG levels to test (e.g., ['wcag-a', 'wcag-aa'])
 * @param {string} version - WCAG version (e.g., '2.1')
 * @param {boolean} includeBestPractices - Whether to include best practice rules
 * @returns {Object} axe-core run options
 */
export function buildAxeConfig(levels = ['wcag-aa'], version = '2.1', includeBestPractices = true) {
    const tags = new Set();

    levels.forEach(level => {
        const key = `${level}-${version}`;
        const levelTags = AXE_WCAG_TAGS[key] || [];
        levelTags.forEach(tag => tags.add(tag));
    });

    if (includeBestPractices) {
        tags.add('best-practice');
    }

    return {
        runOnly: {
            type: 'tag',
            values: Array.from(tags)
        }
    };
}

/**
 * Extract WCAG level from axe-core violation tags
 * @param {Array<string>} tags - Tags from axe-core violation
 * @returns {string} Highest WCAG level violated (A, AA, or AAA)
 */
export function getWCAGLevelFromTags(tags = []) {
    // Check for AAA level tags first (most specific)
    if (tags.includes('wcag2aaa') || tags.includes('wcag21aaa') || tags.includes('wcag22aaa')) {
        return 'AAA';
    }

    // Check for AA level tags
    if (tags.includes('wcag2aa') || tags.includes('wcag21aa') || tags.includes('wcag22aa')) {
        return 'AA';
    }

    // Check for A level tags
    if (tags.includes('wcag2a') || tags.includes('wcag21a') || tags.includes('wcag22a')) {
        return 'A';
    }

    // For rules without explicit WCAG tags, check if they're best practices
    // Best practices are typically not part of WCAG conformance
    if (tags.includes('best-practice')) {
        return null; // Not a WCAG rule
    }

    // Default to AA for WCAG-related rules without specific level tags
    // This is conservative - most common accessibility issues are AA
    if (tags.some(tag => tag.includes('wcag'))) {
        return 'AA';
    }

    // For non-WCAG rules (experimental, best-practice, etc.)
    return null;
}

/**
 * Extract WCAG version from axe-core violation tags
 * @param {Array<string>} tags - Tags from axe-core violation
 * @returns {Array<string>} WCAG versions that apply
 */
export function getWCAGVersionsFromTags(tags = []) {
    const versions = [];

    if (tags.some(tag => tag.startsWith('wcag2'))) {
        versions.push('2.0');
    }
    if (tags.some(tag => tag.startsWith('wcag21'))) {
        versions.push('2.1');
    }
    if (tags.some(tag => tag.startsWith('wcag22'))) {
        versions.push('2.2');
    }

    return versions.length > 0 ? versions : ['2.0']; // Default to 2.0
}

/**
 * Get default WCAG preferences
 * @returns {Object} Default preferences
 */
export function getDefaultWCAGPreferences() {
    return {
        levels: ['wcag-aa'], // Default to AA
        version: '2.1',
        includeBestPractices: true,
        showEducation: true
    };
}

/**
 * Calculate compliance percentage for a set of issues
 * @param {Array} allIssues - All detected issues
 * @param {Array} filteredIssues - Issues for specific level
 * @returns {number} Compliance percentage (0-100)
 */
export function calculateCompliance(allIssues, filteredIssues) {
    if (allIssues.length === 0) return 100;
    const issueCount = filteredIssues.length;
    // This is a simplified calculation - in reality, compliance is binary (pass/fail)
    // But for UI purposes, we show relative issue count
    return Math.max(0, Math.min(100, 100 - (issueCount * 2)));
}

/**
 * Group issues by WCAG level
 * @param {Array} issues - Array of axe-core violations
 * @returns {Object} Issues grouped by level
 */
export function groupIssuesByLevel(issues) {
    const grouped = {
        A: [],
        AA: [],
        AAA: [],
        'Non-WCAG': [] // For best-practice and other non-WCAG rules
    };

    issues.forEach(issue => {
        const level = getWCAGLevelFromTags(issue.tags || []);
        if (level && grouped[level]) {
            grouped[level].push(issue);
        } else if (!level) {
            grouped['Non-WCAG'].push(issue);
        }
    });

    return grouped;
}

// Issue Categories for UI Grouping
export const ISSUE_CATEGORIES = {
    'cat.text-alternatives': { name: 'Text Alternatives', icon: 'Image' },
    'cat.time-and-media': { name: 'Time & Media', icon: 'Video' },
    'cat.structure': { name: 'Structure', icon: 'Layout' },
    'cat.semantics': { name: 'Semantics', icon: 'Tag' },
    'cat.keyboard': { name: 'Keyboard', icon: 'Keyboard' },
    'cat.aria': { name: 'ARIA', icon: 'Code' },
    'cat.color': { name: 'Color & Contrast', icon: 'Palette' },
    'cat.forms': { name: 'Forms', icon: 'FormInput' },
    'cat.language': { name: 'Language', icon: 'Languages' },
    'cat.name-role-value': { name: 'Name, Role, Value', icon: 'Fingerprint' },
    'cat.parsing': { name: 'Parsing', icon: 'FileCode' },
    'cat.sensory-and-visual-cues': { name: 'Sensory & Visual', icon: 'Eye' },
    'cat.tables': { name: 'Tables', icon: 'Table' },
    'best-practice': { name: 'Best Practices', icon: 'Star' },
    'other': { name: 'Other', icon: 'HelpCircle' }
};

/**
 * Group issues by Category
 * @param {Array} issues - Array of axe-core violations
 * @returns {Object} Issues grouped by category
 */
export function groupIssuesByCategory(issues) {
    const grouped = {};

    issues.forEach(issue => {
        // Find the first matching category tag
        let categoryKey = 'other';
        if (issue.tags) {
            for (const tag of issue.tags) {
                if (ISSUE_CATEGORIES[tag]) {
                    categoryKey = tag;
                    break;
                }
            }
            // Fallback for best practices if no specific category found
            if (categoryKey === 'other' && issue.tags.includes('best-practice')) {
                categoryKey = 'best-practice';
            }
        }

        if (!grouped[categoryKey]) {
            grouped[categoryKey] = {
                ...ISSUE_CATEGORIES[categoryKey],
                id: categoryKey,
                issues: []
            };
        }
        grouped[categoryKey].issues.push(issue);
    });

    // Sort categories by name
    return Object.values(grouped).sort((a, b) => a.name.localeCompare(b.name));
}
