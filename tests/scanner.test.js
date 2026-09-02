import { describe, it, expect } from 'vitest';
import { matchesWCAGSelection, getPageMetrics } from '../src/content/Scanner.js';

const issue = (over = {}) => ({ id: 'r', tags: [], nodes: [{}], ...over });

describe('level filtering', () => {
    it('shows A failures in an AA audit, because conformance is cumulative', () => {
        expect(matchesWCAGSelection(issue({ tags: ['wcag2a'] }), ['wcag-aa'], true, '2.1')).toBe(true);
    });

    it('hides AA failures in a Level A audit', () => {
        expect(matchesWCAGSelection(issue({ tags: ['wcag2aa'] }), ['wcag-a'], true, '2.1')).toBe(false);
    });

    it('shows everything at AAA', () => {
        for (const tag of ['wcag2a', 'wcag2aa', 'wcag2aaa']) {
            expect(matchesWCAGSelection(issue({ tags: [tag] }), ['wcag-aaa'], true, '2.2')).toBe(true);
        }
    });
});

describe('version filtering (F-07)', () => {
    it('excludes a 2.1 rule when 2.0 is selected', () => {
        // The whole point: this used to return true because every rule was
        // reported as WCAG 2.0.
        expect(matchesWCAGSelection(issue({ tags: ['wcag21a'] }), ['wcag-aa'], true, '2.0')).toBe(false);
    });

    it('excludes a 2.2 rule when 2.1 is selected', () => {
        expect(matchesWCAGSelection(issue({ tags: ['wcag22aa'] }), ['wcag-aa'], true, '2.1')).toBe(false);
    });

    it('includes a 2.0 rule when 2.2 is selected', () => {
        expect(matchesWCAGSelection(issue({ tags: ['wcag2aa'] }), ['wcag-aa'], true, '2.2')).toBe(true);
    });

    it('includes a rule tagged for both 2.0 and 2.1 at version 2.0', () => {
        expect(matchesWCAGSelection(issue({ tags: ['wcag2a', 'wcag21a'] }), ['wcag-a'], true, '2.0')).toBe(true);
    });
});

describe('advisory tier', () => {
    it('hides advisory findings when best practices are off', () => {
        const advisory = issue({ tier: 'advisory', tags: ['best-practice'] });
        expect(matchesWCAGSelection(advisory, ['wcag-aa'], false, '2.1')).toBe(false);
    });

    it('shows advisory findings when best practices are on', () => {
        const advisory = issue({ tier: 'advisory', tags: ['best-practice'] });
        expect(matchesWCAGSelection(advisory, ['wcag-aa'], true, '2.1')).toBe(true);
    });

    it('no longer lets custom validators bypass filtering entirely', () => {
        // The old code had `if (violation.source === 'custom-validator') return true`
        // as its first branch, so an advisory custom rule appeared in a strict
        // Level A / best-practices-off audit.
        const custom = issue({
            source: 'custom-validator',
            tier: 'advisory',
            tags: ['custom-validator', 'best-practice'],
        });
        expect(matchesWCAGSelection(custom, ['wcag-a'], false, '2.0')).toBe(false);
    });

    it('still filters a WCAG-tier custom rule by level', () => {
        const custom = issue({
            source: 'custom-validator',
            tier: 'wcag',
            wcagLevel: 'AA',
            tags: ['custom-validator', 'wcag258'],
        });
        expect(matchesWCAGSelection(custom, ['wcag-a'], true, '2.2')).toBe(false);
        expect(matchesWCAGSelection(custom, ['wcag-aa'], true, '2.2')).toBe(true);
    });
});

describe('no filter', () => {
    it('passes everything through when no levels are selected', () => {
        expect(matchesWCAGSelection(issue({ tags: ['wcag22aa'] }), [], true, '2.0')).toBe(true);
    });
});

describe('page metrics (F-32)', () => {
    it('computes DOM depth in a single pass', () => {
        document.body.innerHTML = '<div><div><div><span>deep</span></div></div></div>';
        const m = getPageMetrics();
        // html > body > div > div > div > span
        expect(m.domDepth).toBeGreaterThanOrEqual(6);
    });

    it('counts interactive elements for the risk-index denominator', () => {
        document.body.innerHTML = '<a href="/x">a</a><button>b</button><div role="button">c</div>';
        expect(getPageMetrics().interactiveElements).toBe(3);
    });

    it('does not throw on an empty document', () => {
        document.body.innerHTML = '';
        expect(() => getPageMetrics()).not.toThrow();
    });
});
