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

// Axe-core tag mappings for WCAG levels and versions.
// WCAG conformance is cumulative: AA includes A, AAA includes AA and A.
// A version includes the criteria of every earlier version.
export const AXE_WCAG_TAGS = {
    // WCAG 2.0
    'wcag-a-2.0': ['wcag2a'],
    'wcag-aa-2.0': ['wcag2a', 'wcag2aa'],
    'wcag-aaa-2.0': ['wcag2a', 'wcag2aa', 'wcag2aaa'],

    // WCAG 2.1
    'wcag-a-2.1': ['wcag2a', 'wcag21a'],
    'wcag-aa-2.1': ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    'wcag-aaa-2.1': ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag21aaa'],

    // WCAG 2.2 — note there is no 'wcag22a' or 'wcag22aaa' tag in axe-core,
    // so Level A at 2.2 must NOT pull in the AA-only wcag22aa tag.
    'wcag-a-2.2': ['wcag2a', 'wcag21a'],
    'wcag-aa-2.2': ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    'wcag-aaa-2.2': ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag21aaa', 'wcag22aa'],
};

/**
 * Exact axe-core tags per WCAG version. Used instead of prefix matching:
 * `tag.startsWith('wcag2')` also matches 'wcag21a' and 'wcag22aa', which made
 * every rule report as WCAG 2.0 and turned the version filter into a no-op.
 */
export const VERSION_TAGS = {
    '2.0': ['wcag2a', 'wcag2aa', 'wcag2aaa'],
    '2.1': ['wcag21a', 'wcag21aa', 'wcag21aaa'],
    '2.2': ['wcag22a', 'wcag22aa', 'wcag22aaa'],
};

// Maximum coverage tags for comprehensive scanning
export const MAX_COVERAGE_TAGS = [
    // WCAG 2.0
    'wcag2a', 'wcag2aa', 'wcag2aaa',
    // WCAG 2.1
    'wcag21a', 'wcag21aa', 'wcag21aaa',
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
    if (tags.includes('wcag2aaa') || tags.includes('wcag21aaa') || tags.includes('wcag22aaa')) {
        return 'AAA';
    }
    if (tags.includes('wcag2aa') || tags.includes('wcag21aa') || tags.includes('wcag22aa')) {
        return 'AA';
    }
    if (tags.includes('wcag2a') || tags.includes('wcag21a') || tags.includes('wcag22a')) {
        return 'A';
    }
    // Not a WCAG conformance rule (best-practice, experimental, section508).
    // Previously this fell through to `tags.some(t => t.includes('wcag'))` and
    // returned 'AA', which silently relabelled every custom-validator issue —
    // whose tags are synthesised, not real axe tags — as a Level AA failure.
    return null;
}

/**
 * Extract WCAG version from axe-core violation tags
 * @param {Array<string>} tags - Tags from axe-core violation
 * @returns {Array<string>} WCAG versions that apply
 */
export function getWCAGVersionsFromTags(tags = []) {
    const versions = [];
    for (const [version, versionTags] of Object.entries(VERSION_TAGS)) {
        if (tags.some((tag) => versionTags.includes(tag))) {
            versions.push(version);
        }
    }
    // No WCAG version tag at all (best-practice, experimental, section508).
    return versions;
}

/**
 * The WCAG version a rule was introduced in — the earliest version it carries
 * a tag for. Used for version filtering, where "show me WCAG 2.0" means
 * "exclude rules introduced after 2.0".
 * @param {Array<string>} tags
 * @returns {string|null} '2.0' | '2.1' | '2.2' | null when not a WCAG rule
 */
export function getIntroducedVersion(tags = []) {
    const versions = getWCAGVersionsFromTags(tags);
    if (versions.length === 0) return null;
    return versions.sort((a, b) => parseFloat(a) - parseFloat(b))[0];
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
 * Severity weights for the risk index. Mirrors design/tokens.js SEVERITY.weight
 * (duplicated here so this module stays dependency-free for the CLI).
 */
const SEVERITY_WEIGHTS = { critical: 10, serious: 6, moderate: 3, minor: 1 };

/**
 * Summarise conformance at a level, honestly.
 *
 * WCAG conformance is binary per success criterion: a page either meets a
 * criterion or it does not. The previous implementation returned
 * `100 - issueCount * 2`, which is severity-blind, occurrence-blind and
 * coverage-blind — one issue read as "98% compliant" and fifty read as 0%.
 *
 * This returns the facts instead: which criteria fail, how many elements are
 * affected, and how many findings need human review.
 *
 * @param {Array} levelIssues - Issues at the level being summarised
 * @returns {{passed: boolean, failingRules: number, failingCriteria: string[],
 *            occurrences: number, needsReview: number, bySeverity: Object}}
 */
export function summariseConformance(levelIssues = []) {
    const violations = levelIssues.filter((i) => i.resultType !== 'incomplete');
    const incomplete = levelIssues.filter((i) => i.resultType === 'incomplete');

    const criteria = new Set();
    const bySeverity = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    let occurrences = 0;

    for (const issue of violations) {
        occurrences += issue.nodes?.length || 0;
        if (issue.impact && bySeverity[issue.impact] !== undefined) bySeverity[issue.impact]++;
        for (const c of extractCriteria(issue)) criteria.add(c);
    }

    return {
        passed: violations.length === 0,
        failingRules: violations.length,
        failingCriteria: Array.from(criteria).sort(compareCriteria),
        occurrences,
        needsReview: incomplete.length,
        bySeverity,
    };
}

/**
 * Pull success-criterion numbers ('1.4.3') out of an issue.
 * axe-core encodes them as tags like 'wcag143'; custom validators carry an
 * explicit wcagCriteria array.
 * @param {Object} issue
 * @returns {string[]}
 */
export function extractCriteria(issue) {
    if (Array.isArray(issue?.wcagCriteria) && issue.wcagCriteria.length) {
        return issue.wcagCriteria;
    }
    const out = [];
    for (const tag of issue?.tags || []) {
        // 'wcag143' -> '1.4.3'; 'wcag2aa' and 'wcag21aa' are level tags, not criteria.
        const m = /^wcag(\d{3,4})$/.exec(tag);
        if (!m) continue;
        const digits = m[1];
        out.push(
            digits.length === 3
                ? `${digits[0]}.${digits[1]}.${digits[2]}`
                : `${digits[0]}.${digits[1]}.${digits.slice(2)}`
        );
    }
    return out;
}

/** Sort '1.4.10' after '1.4.3'. */
function compareCriteria(a, b) {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pa[i] || 0) - (pb[i] || 0);
        if (d !== 0) return d;
    }
    return 0;
}

/**
 * A single trend number for the History view — explicitly AccessiSense's own
 * metric, not a WCAG compliance figure.
 *
 * Weighted defect density: severity-weighted occurrences per 100 interactive
 * elements, clamped to 0-100 and inverted so higher is better.
 *
 * @param {Array} issues
 * @param {number} interactiveElements - Denominator from scan metrics
 * @returns {number|null} 0-100, or null when there is no denominator
 */
export function calculateRiskIndex(issues = [], interactiveElements = 0) {
    if (!interactiveElements || interactiveElements <= 0) return null;
    let weighted = 0;
    for (const issue of issues) {
        if (issue.resultType === 'incomplete') continue;
        const weight = SEVERITY_WEIGHTS[issue.impact] ?? 1;
        weighted += weight * Math.max(1, issue.nodes?.length || 1);
    }
    const density = (weighted / interactiveElements) * 100;
    return Math.round(Math.max(0, Math.min(100, 100 - density)));
}

/**
 * Group issues by WCAG level
 * @param {Array} issues - Array of axe-core violations
 * @returns {Object} Issues grouped by level
 */
export function groupIssuesByLevel(issues) {
    const grouped = { A: [], AA: [], AAA: [], 'Non-WCAG': [] };

    issues.forEach((issue) => {
        // Trust an explicitly-set wcagLevel (custom validators compute their own
        // from real criterion numbers); only fall back to tag inference for
        // axe-core results, which is what the tags are actually for.
        const level = issue.wcagLevel || getWCAGLevelFromTags(issue.tags || []);
        if (level && grouped[level]) {
            grouped[level].push(issue);
        } else {
            grouped['Non-WCAG'].push(issue);
        }
    });

    return grouped;
}

/**
 * Issues at or below a conformance level, since WCAG is cumulative:
 * an AA audit reports A failures too.
 * @param {Object} grouped - Output of groupIssuesByLevel
 * @param {string} level - 'A' | 'AA' | 'AAA'
 * @returns {Array}
 */
export function issuesAtOrBelow(grouped, level) {
    if (level === 'A') return grouped.A;
    if (level === 'AA') return [...grouped.A, ...grouped.AA];
    return [...grouped.A, ...grouped.AA, ...grouped.AAA];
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

/**
 * Should this finding be reported under the selected configuration?
 *
 * @param {Object} issue
 * @param {Array<string>} selectedLevels
 * @param {boolean} includeBestPractices
 * @param {string} selectedVersion
 * @returns {boolean}
 */
export function matchesWCAGSelection(issue, selectedLevels, includeBestPractices = true, selectedVersion = '2.1') {
    if (!selectedLevels || selectedLevels.length === 0) return true;

    const tags = issue.tags || [];
    const isAdvisory = issue.tier === 'advisory' || tags.includes('best-practice');

    // Advisory findings are governed by the best-practices toggle. Custom
    // validators previously bypassed filtering entirely via a
    // `source === 'custom-validator'` early return, so advisory rules such as
    // link-new-window-no-warning appeared even in a strict Level A audit.
    if (isAdvisory) return includeBestPractices;

    // --- Version filter ---
    // Exclude rules introduced after the selected version.
    if (selectedVersion) {
        const introduced = getIntroducedVersion(tags) || issue.introducedVersion || null;
        if (introduced && parseFloat(introduced) > parseFloat(selectedVersion)) {
            return false;
        }
    }

    // --- Level filter (cumulative: AA includes A, AAA includes AA and A) ---
    const level = issue.wcagLevel || getWCAGLevelFromTags(tags);
    if (!level) return includeBestPractices;

    const names = new Set(
        selectedLevels
            .map((l) => {
                if (l === WCAG_LEVELS.A || l === 'wcag-a') return 'A';
                if (l === WCAG_LEVELS.AA || l === 'wcag-aa') return 'AA';
                if (l === WCAG_LEVELS.AAA || l === 'wcag-aaa') return 'AAA';
                return null;
            })
            .filter(Boolean)
    );

    if (names.has('AAA')) return true;
    if (names.has('AA')) return level === 'A' || level === 'AA';
    if (names.has('A')) return level === 'A';
    return false;
}

