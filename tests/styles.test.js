import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Static checks on the stylesheet.
 *
 * The dialog's close button sat against its title instead of at the right edge
 * because `.as-panel-root h2 { margin: 0 }` scores (0,1,1) and silently beat
 * `.as-dialog-title { margin-right: auto }` at (0,1,0). Nothing caught it: the
 * markup was correct, the rule was present, and it simply lost the cascade.
 */

let css;
beforeAll(() => { css = readFileSync('src/ui/panel.css', 'utf8'); });

/** Strip comments so prose about a past bug is not read as the bug. */
const code = () => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('reset specificity', () => {
    it('resets element styles through :where(), so component rules always win', () => {
        expect(code()).toMatch(/\.as-panel-root\s+:where\([^)]*\bh2\b[^)]*\)/);
    });

    it('has no type-selector reset that could out-specify a component class', () => {
        // e.g. `.as-panel-root h2 { margin: 0 }` — (0,1,1) beats any single class.
        const offenders = code()
            .split('}')
            .map((block) => block.split('{')[0]?.trim())
            .filter(Boolean)
            .filter((selector) =>
                /\.as-panel-root\s+(p|h1|h2|h3|h4|ul|ol|dl|dd|hr|figure)\b/.test(selector) &&
                !selector.includes(':where(')
            );
        expect(offenders).toEqual([]);
    });
});

describe('dialog header layout', () => {
    it('pushes the close button to the edge with flex, not an auto margin', () => {
        // An auto margin is what the reset was able to cancel.
        const rule = code().match(/\.as-dialog-title\s*\{[^}]*\}/)?.[0] || '';
        expect(rule).toMatch(/flex:\s*1/);
        expect(rule).not.toMatch(/margin-right:\s*auto/);
    });

    it('aligns the header to the top so a wrapped title keeps the button on line one', () => {
        const rule = code().match(/\.as-dialog-head\s*\{[^}]*\}/)?.[0] || '';
        expect(rule).toMatch(/align-items:\s*flex-start/);
    });

    it('derives the button offset from the line box rather than a magic number', () => {
        const rule = code().match(/\.as-dialog-title\s*\{[^}]*\}/)?.[0] || '';
        expect(rule).toMatch(/1lh/);
    });
});

describe('painted backgrounds', () => {
    it('paints the root ground, so contrast never depends on the host surface', () => {
        // Left transparent, the popup borrowed whatever Chrome painted behind
        // it and every label's contrast was unspecified.
        const rule = code().match(/\.as-panel-root\s*\{[\s\S]*?\n\}/)?.[0] || '';
        expect(rule).toMatch(/background:\s*var\(--c-surface\)/);
        expect(rule).toMatch(/color-scheme:/);
    });

    it('gives the gradient header a background-color fallback', () => {
        // A gradient is a background-image: invisible to a contrast checker,
        // and it leaves white text on nothing if it fails to paint.
        const rule = code().match(/\.as-popup-head\s*\{[^}]*\}/)?.[0] || '';
        expect(rule).toMatch(/background-color:\s*#[0-9a-f]{6}/i);
        expect(rule).toMatch(/background-image:\s*linear-gradient/);
    });
});

describe('type floor', () => {
    it('declares no font size below 13px', () => {
        const sizes = [...code().matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)]
            .map((m) => Number(m[1]))
            .filter((n) => n < 13);
        expect(sizes).toEqual([]);
    });

    it('defines the micro tier at 13px', () => {
        expect(code()).toMatch(/--fs-micro:\s*13px/);
    });
});

describe('themes', () => {
    it('defines every colour token on bare :root-equivalent, not only in a media query', () => {
        const base = code().split('@media')[0];
        for (const token of ['--c-ink', '--c-surface', '--c-border', '--sev-critical', '--sev-pass']) {
            expect(base, token).toContain(`${token}:`);
        }
    });

    it('guards the dark override so an explicit light choice still wins', () => {
        expect(code()).toMatch(/@media \(prefers-color-scheme: dark\)[\s\S]{0,120}:not\(\[data-theme="light"\]\)/);
    });
});
