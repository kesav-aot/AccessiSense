import { describe, it, expect } from 'vitest';
import {
    AXE_WCAG_TAGS,
    buildAxeConfig,
    getWCAGLevelFromTags,
    getWCAGVersionsFromTags,
    getIntroducedVersion,
    summariseConformance,
    extractCriteria,
    calculateRiskIndex,
    groupIssuesByLevel,
    issuesAtOrBelow,
} from '../src/utils/wcagConfig.js';

const issue = (over = {}) => ({
    id: 'rule',
    impact: 'serious',
    tags: ['wcag2aa', 'wcag143'],
    nodes: [{ target: ['div'] }],
    ...over,
});

describe('version detection (F-07)', () => {
    it('does not report a 2.1-only rule as WCAG 2.0', () => {
        // The old prefix test `tag.startsWith('wcag2')` matched 'wcag21a',
        // so every rule claimed 2.0 and the version filter never excluded anything.
        expect(getWCAGVersionsFromTags(['wcag21a'])).toEqual(['2.1']);
        expect(getWCAGVersionsFromTags(['wcag21a'])).not.toContain('2.0');
    });

    it('does not report a 2.2-only rule as WCAG 2.0', () => {
        expect(getWCAGVersionsFromTags(['wcag22aa'])).toEqual(['2.2']);
    });

    it('reports genuine 2.0 tags as 2.0', () => {
        expect(getWCAGVersionsFromTags(['wcag2a', 'wcag2aa'])).toEqual(['2.0']);
    });

    it('returns no version for non-WCAG rules instead of defaulting to 2.0', () => {
        expect(getWCAGVersionsFromTags(['best-practice'])).toEqual([]);
        expect(getWCAGVersionsFromTags(['cat.aria', 'experimental'])).toEqual([]);
    });

    it('reports the earliest version a rule was introduced in', () => {
        expect(getIntroducedVersion(['wcag21aa', 'wcag2a'])).toBe('2.0');
        expect(getIntroducedVersion(['wcag22aa'])).toBe('2.2');
        expect(getIntroducedVersion(['best-practice'])).toBeNull();
    });
});

describe('level inference (F-28)', () => {
    it('returns null for non-WCAG rules rather than guessing AA', () => {
        expect(getWCAGLevelFromTags(['best-practice'])).toBeNull();
        // Synthesised custom-validator tags used to hit a `includes('wcag')`
        // fallback that relabelled them AA.
        expect(getWCAGLevelFromTags(['custom-validator', 'wcag255'])).toBeNull();
    });

    it('still reads real axe level tags', () => {
        expect(getWCAGLevelFromTags(['wcag2a'])).toBe('A');
        expect(getWCAGLevelFromTags(['wcag21aa'])).toBe('AA');
        expect(getWCAGLevelFromTags(['wcag2aaa'])).toBe('AAA');
    });
});

describe('axe tag maps (F-20)', () => {
    it('does not put an AA-only tag under Level A at 2.2', () => {
        expect(AXE_WCAG_TAGS['wcag-a-2.2']).not.toContain('wcag22aa');
    });

    it('includes wcag21aaa at AAA/2.1', () => {
        expect(AXE_WCAG_TAGS['wcag-aaa-2.1']).toContain('wcag21aaa');
    });

    it('builds a cumulative tag set', () => {
        const cfg = buildAxeConfig(['wcag-aa'], '2.1', false);
        expect(cfg.runOnly.values).toEqual(
            expect.arrayContaining(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        );
        expect(cfg.runOnly.values).not.toContain('best-practice');
    });
});

describe('conformance summary (F-08)', () => {
    it('reports pass when there are no violations', () => {
        expect(summariseConformance([]).passed).toBe(true);
    });

    it('is binary, not a percentage that decays by 2 per issue', () => {
        const one = summariseConformance([issue()]);
        const fifty = summariseConformance(Array.from({ length: 50 }, () => issue()));
        expect(one.passed).toBe(false);
        expect(fifty.passed).toBe(false);
        expect(one).not.toHaveProperty('score');
    });

    it('counts occurrences, not just rules', () => {
        const s = summariseConformance([
            issue({ nodes: [{}, {}, {}] }),
            issue({ nodes: [{}] }),
        ]);
        expect(s.failingRules).toBe(2);
        expect(s.occurrences).toBe(4);
    });

    it('separates needs-review from failures', () => {
        const s = summariseConformance([issue(), issue({ resultType: 'incomplete' })]);
        expect(s.failingRules).toBe(1);
        expect(s.needsReview).toBe(1);
    });

    it('lists the failing success criteria', () => {
        const s = summariseConformance([
            issue({ tags: ['wcag2aa', 'wcag143'] }),
            issue({ tags: ['wcag2a', 'wcag111'] }),
        ]);
        expect(s.failingCriteria).toEqual(['1.1.1', '1.4.3']);
    });

    it('sorts criteria numerically, not lexically', () => {
        const s = summariseConformance([
            issue({ tags: ['wcag1410'] }),
            issue({ tags: ['wcag143'] }),
        ]);
        expect(s.failingCriteria).toEqual(['1.4.3', '1.4.10']);
    });
});

describe('criterion extraction', () => {
    it('decodes 3- and 4-digit axe criterion tags', () => {
        expect(extractCriteria({ tags: ['wcag143'] })).toEqual(['1.4.3']);
        expect(extractCriteria({ tags: ['wcag1410'] })).toEqual(['1.4.10']);
    });

    it('ignores level tags', () => {
        expect(extractCriteria({ tags: ['wcag2aa', 'wcag21aa'] })).toEqual([]);
    });

    it('prefers an explicit wcagCriteria array', () => {
        expect(extractCriteria({ wcagCriteria: ['2.5.8'], tags: ['wcag143'] })).toEqual(['2.5.8']);
    });
});

describe('risk index', () => {
    it('is null without a denominator, rather than a made-up number', () => {
        expect(calculateRiskIndex([issue()], 0)).toBeNull();
    });

    it('weights critical above minor', () => {
        const crit = calculateRiskIndex([issue({ impact: 'critical' })], 100);
        const minor = calculateRiskIndex([issue({ impact: 'minor' })], 100);
        expect(crit).toBeLessThan(minor);
    });

    it('ignores needs-review findings', () => {
        const withReview = calculateRiskIndex(
            [issue(), issue({ resultType: 'incomplete', impact: 'critical' })],
            100
        );
        expect(withReview).toBe(calculateRiskIndex([issue()], 100));
    });

    it('stays within 0-100', () => {
        const many = Array.from({ length: 500 }, () => issue({ impact: 'critical' }));
        expect(calculateRiskIndex(many, 10)).toBe(0);
    });
});

describe('level grouping', () => {
    it('honours an explicit wcagLevel over tag inference', () => {
        const grouped = groupIssuesByLevel([
            { wcagLevel: 'AAA', tags: ['custom-validator'], nodes: [] },
        ]);
        expect(grouped.AAA).toHaveLength(1);
        expect(grouped['Non-WCAG']).toHaveLength(0);
    });

    it('puts best-practice rules in Non-WCAG', () => {
        const grouped = groupIssuesByLevel([{ tags: ['best-practice'], nodes: [] }]);
        expect(grouped['Non-WCAG']).toHaveLength(1);
    });

    it('treats conformance as cumulative', () => {
        const grouped = groupIssuesByLevel([
            { tags: ['wcag2a'], nodes: [] },
            { tags: ['wcag2aa'], nodes: [] },
            { tags: ['wcag2aaa'], nodes: [] },
        ]);
        expect(issuesAtOrBelow(grouped, 'A')).toHaveLength(1);
        expect(issuesAtOrBelow(grouped, 'AA')).toHaveLength(2);
        expect(issuesAtOrBelow(grouped, 'AAA')).toHaveLength(3);
    });
});
