import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    validateHeadingStructure,
    validateLinkText,
    validateFormAccessibility,
    validateMediaAccessibility,
    validateTouchTargets,
    validateSemanticStructure,
    validateLanguage,
    runAllCustomValidators,
} from '../src/content/CustomValidators.js';

const html = (markup) => { document.body.innerHTML = markup; };
const ids = (issues) => issues.map((i) => i.id);
const byId = (issues, id) => issues.find((i) => i.id === id);

/** Give elements a real box, since jsdom computes no layout. */
function stubRects(selector, box) {
    for (const el of document.querySelectorAll(selector)) {
        el.getBoundingClientRect = () => ({
            width: box.w, height: box.h, top: 0, left: 0, right: box.w, bottom: box.h, x: 0, y: 0,
        });
    }
}

beforeEach(() => {
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'en');
});

describe('heading structure (F-36)', () => {
    it('does not report hidden headings as empty', () => {
        // Collapsed accordions and closed menus made this a major false-positive
        // source, because there was no visibility filter at all.
        html('<h1>Real title</h1><div style="display:none"><h2></h2></div>');
        expect(ids(validateHeadingStructure())).not.toContain('empty-heading');
    });

    it('does not report a heading named by aria-label as empty', () => {
        html('<h1 aria-label="Section title"></h1>');
        expect(ids(validateHeadingStructure())).not.toContain('empty-heading');
    });

    it('still reports a genuinely empty visible heading', () => {
        html('<h1>Title</h1><h2></h2>');
        expect(ids(validateHeadingStructure())).toContain('empty-heading');
    });

    it('reports multiple h1 as advisory, not a 1.3.1 failure', () => {
        html('<h1>One</h1><h1>Two</h1>');
        const issue = byId(validateHeadingStructure(), 'multiple-h1');
        expect(issue.tier).toBe('advisory');
        expect(issue.wcagCriteria).toEqual([]);
        expect(issue.needsReview).toBe(true);
    });

    it('reports a skipped level with the actual jump on the node', () => {
        html('<h1>a</h1><h4>b</h4>');
        const issue = byId(validateHeadingStructure(), 'skipped-heading-level');
        expect(issue.nodes[0].failureSummary).toContain('H1 to H4');
    });

    it('does not report a correct heading sequence', () => {
        html('<h1>a</h1><h2>b</h2><h3>c</h3><h2>d</h2>');
        expect(ids(validateHeadingStructure())).not.toContain('skipped-heading-level');
    });
});

describe('link text (F-11)', () => {
    it('does not report a link named by aria-labelledby as an empty link', () => {
        // This was reported as critical `empty-link` because the accessible
        // name chain omitted aria-labelledby entirely.
        html('<span id="l">Close</span><a href="/x" aria-labelledby="l"><svg/></a>');
        expect(ids(validateLinkText())).not.toContain('empty-link');
    });

    it('does not report an icon link with alt text as empty', () => {
        html('<a href="/home"><img src="h.png" alt="Home"></a>');
        expect(ids(validateLinkText())).not.toContain('empty-link');
    });

    it('still reports a truly unnamed link as critical', () => {
        html('<a href="/x"><svg/></a>');
        const issue = byId(validateLinkText(), 'empty-link');
        expect(issue.impact).toBe('critical');
    });

    it('reports generic link text against 2.4.4', () => {
        html('<a href="/x">click here</a>');
        const issue = byId(validateLinkText(), 'generic-link-text');
        expect(issue.wcagCriteria).toContain('2.4.4');
    });

    it('demotes short link text to advisory so pagination is not flooded', () => {
        html('<a href="/1">1</a><a href="/2">2</a><a href="/3">3</a>');
        const issue = byId(validateLinkText(), 'short-link-text');
        expect(issue.tier).toBe('advisory');
        expect(issue.impact).toBe('minor');
    });

    it('does not report "download" or "open" as generic', () => {
        // Both were in the generic list, flagging legitimate download links.
        html('<a href="/f.pdf">Download</a><a href="/o">Open</a>');
        expect(ids(validateLinkText())).not.toContain('generic-link-text');
    });

    it('treats an unannounced new tab as advisory needing review', () => {
        html('<a href="/x" target="_blank">Docs</a>');
        const issue = byId(validateLinkText(), 'link-new-window-no-warning');
        expect(issue.tier).toBe('advisory');
        expect(issue.needsReview).toBe(true);
    });

    it('accepts a new tab announced via aria-describedby', () => {
        html('<span id="d">opens in a new tab</span><a href="/x" target="_blank" aria-describedby="d">Docs</a>');
        expect(ids(validateLinkText())).not.toContain('link-new-window-no-warning');
    });
});

describe('forms', () => {
    it('accepts a radio group in a role="radiogroup" container', () => {
        html('<div role="radiogroup"><input type="radio" name="a"><input type="radio" name="a"></div>');
        expect(ids(validateFormAccessibility())).not.toContain('radio-group-no-fieldset');
    });

    it('reports an ungrouped radio group', () => {
        html('<input type="radio" name="a"><input type="radio" name="a">');
        expect(ids(validateFormAccessibility())).toContain('radio-group-no-fieldset');
    });

    it('accepts a required field marked in its aria-describedby text', () => {
        html('<label for="n">Name</label><input id="n" required aria-describedby="h"><span id="h">required</span>');
        expect(ids(validateFormAccessibility())).not.toContain('required-no-indication');
    });

    it('reports placeholder used as the only label', () => {
        html('<input placeholder="Email">');
        expect(ids(validateFormAccessibility())).toContain('placeholder-as-label');
    });

    it('does not report placeholder-as-label when a real label exists', () => {
        html('<label for="e">Email</label><input id="e" placeholder="you@example.com">');
        expect(ids(validateFormAccessibility())).not.toContain('placeholder-as-label');
    });
});

describe('media', () => {
    it('marks a missing caption track as needing review, not a confirmed failure', () => {
        html('<video src="v.mp4"></video>');
        const issue = byId(validateMediaAccessibility(), 'video-no-captions');
        expect(issue.needsReview).toBe(true);
        expect(issue.resultType).toBe('incomplete');
    });

    it('accepts a video with a caption track', () => {
        html('<video src="v.mp4"><track kind="captions" src="c.vtt"></video>');
        expect(ids(validateMediaAccessibility())).not.toContain('video-no-captions');
    });

    it('accepts an iframe named by aria-label', () => {
        html('<iframe aria-label="Payment form" src="/p"></iframe>');
        expect(ids(validateMediaAccessibility())).not.toContain('iframe-no-title');
    });

    it('skips an aria-hidden iframe', () => {
        html('<iframe aria-hidden="true" src="/ad"></iframe>');
        expect(ids(validateMediaAccessibility())).not.toContain('iframe-no-title');
    });

    it('reports an unnamed iframe', () => {
        html('<iframe src="/p"></iframe>');
        expect(ids(validateMediaAccessibility())).toContain('iframe-no-title');
    });
});

describe('touch targets (F-30)', () => {
    it('exempts an inline link inside a block of text', () => {
        // 2.5.8 exempts targets in a sentence or block of text; without this,
        // every inline link in body copy was reported.
        html('<p>Some long sentence of body copy with <a href="/x" style="display:inline">a link</a> inside it that continues.</p>');
        stubRects('a', { w: 40, h: 16 });
        expect(ids(validateTouchTargets())).not.toContain('touch-target-too-small');
    });

    it('grants an isolated small control the 2.5.8 spacing exception', () => {
        // A lone 16px button with clear space around it conforms at Level AA
        // through the spacing exception; it only falls short of AAA's 44px.
        html('<div><button style="display:block">x</button></div>');
        stubRects('button', { w: 16, h: 16 });
        const found = ids(validateTouchTargets());
        expect(found).not.toContain('touch-target-too-small');
        expect(found).toContain('touch-target-small');
    });

    it('reports a small control that is crowded against another', () => {
        html('<div><button id="a" style="display:block">a</button><button id="b" style="display:block">b</button></div>');
        document.getElementById('a').getBoundingClientRect = () => ({ width: 16, height: 16, left: 0, top: 0, right: 16, bottom: 16, x: 0, y: 0 });
        document.getElementById('b').getBoundingClientRect = () => ({ width: 16, height: 16, left: 10, top: 0, right: 26, bottom: 16, x: 10, y: 0 });
        expect(ids(validateTouchTargets())).toContain('touch-target-too-small');
    });

    it('accepts a 44px target', () => {
        html('<div><button style="display:block">ok</button></div>');
        stubRects('button', { w: 44, h: 44 });
        expect(validateTouchTargets()).toHaveLength(0);
    });

    it('reports 24-43px as the enhanced-size tier only', () => {
        html('<div><button style="display:block">ok</button></div>');
        stubRects('button', { w: 30, h: 30 });
        const found = ids(validateTouchTargets());
        expect(found).toContain('touch-target-small');
        expect(found).not.toContain('touch-target-too-small');
    });

    it('puts each element size on its own node, not in the shared rule text', () => {
        // Merging same-id issues kept the first element's numbers, so all
        // nodes read "Element is 20x20px".
        // Overlapping rects, so neither gets the spacing exception.
        html('<div><button id="a" style="display:block">a</button><button id="b" style="display:block">b</button></div>');
        document.getElementById('a').getBoundingClientRect = () => ({ width: 10, height: 10, left: 0, top: 0, right: 10, bottom: 10, x: 0, y: 0 });
        document.getElementById('b').getBoundingClientRect = () => ({ width: 20, height: 20, left: 5, top: 0, right: 25, bottom: 20, x: 5, y: 0 });
        const issue = byId(validateTouchTargets(), 'touch-target-too-small');
        expect(issue.nodes[0].failureSummary).toContain('10×10');
        expect(issue.nodes[1].failureSummary).toContain('20×20');
        // The shared rule text may state the threshold, but must not carry any
        // single element's measurements.
        expect(issue.help).not.toContain('10×10');
        expect(issue.help).not.toContain('20×20');
        expect(issue.description).not.toContain('10×10');
    });
});

describe('semantic structure (F-31)', () => {
    it('reports landmarks as advisory, not against 1.3.6', () => {
        html('<div>content</div>');
        const issue = byId(validateSemanticStructure(), 'missing-main-landmark');
        expect(issue.tier).toBe('advisory');
        expect(issue.wcagCriteria).toEqual([]);
    });

    it('accepts role="main"', () => {
        html('<div role="main">content</div>');
        expect(ids(validateSemanticStructure())).not.toContain('missing-main-landmark');
    });

    it('reports a layout table as advisory needing review', () => {
        html('<table><tr><td>a</td></tr></table>');
        const issue = byId(validateSemanticStructure(), 'possible-layout-table');
        expect(issue.tier).toBe('advisory');
        expect(issue.needsReview).toBe(true);
    });

    it('skips a table marked role="presentation"', () => {
        html('<table role="presentation"><tr><td>a</td></tr></table>');
        expect(ids(validateSemanticStructure())).not.toContain('possible-layout-table');
    });
});

describe('language (F-37)', () => {
    it('accepts valid BCP-47 tags the old regex rejected', () => {
        for (const tag of ['zh-Hans-CN', 'sr-Latn', 'en-GB', 'pt-BR', 'de']) {
            document.documentElement.setAttribute('lang', tag);
            expect(ids(validateLanguage()), tag).not.toContain('invalid-lang-attribute');
        }
    });

    it('rejects a genuinely malformed tag', () => {
        document.documentElement.setAttribute('lang', 'not a language!!');
        expect(ids(validateLanguage())).toContain('invalid-lang-attribute');
    });

    it('reports a missing lang attribute', () => {
        document.documentElement.removeAttribute('lang');
        expect(ids(validateLanguage())).toContain('missing-html-lang');
    });
});

describe('issue shape (F-28, F-50)', () => {
    it('synthesises criterion tags with every dot removed', () => {
        // `c.replace('.', '')` only replaced the first dot, producing 'wcag25.8'.
        html('<div><button id="a" style="display:block">a</button><button id="b" style="display:block">b</button></div>');
        document.getElementById('a').getBoundingClientRect = () => ({ width: 10, height: 10, left: 0, top: 0, right: 10, bottom: 10, x: 0, y: 0 });
        document.getElementById('b').getBoundingClientRect = () => ({ width: 10, height: 10, left: 8, top: 0, right: 18, bottom: 10, x: 8, y: 0 });
        const issue = byId(validateTouchTargets(), 'touch-target-too-small');
        expect(issue.tags).toContain('wcag258');
        expect(issue.tags.some((t) => t.includes('.'))).toBe(false);
    });

    it('gives every issue a helpUrl so "Learn more" is never undefined', () => {
        html('<h1>a</h1><h4>b</h4><a href="/x"><svg/></a><iframe src="/p"></iframe>');
        const issues = [
            ...validateHeadingStructure(),
            ...validateLinkText(),
            ...validateMediaAccessibility(),
        ];
        expect(issues.length).toBeGreaterThan(0);
        for (const issue of issues) {
            expect(issue.helpUrl, issue.id).toBeTruthy();
        }
    });

    it('marks advisory issues as best-practice so level filters exclude them', () => {
        html('<div>content</div>');
        const issue = byId(validateSemanticStructure(), 'missing-main-landmark');
        expect(issue.tags).toContain('best-practice');
        expect(issue.wcagLevel).toBeNull();
    });
});

describe('runner (F-06)', () => {
    it('no longer exports a validator that focuses live elements', async () => {
        const mod = await import('../src/content/CustomValidators.js');
        expect(mod.validateFocusAppearance).toBeUndefined();
    });

    it('never moves focus while running', () => {
        html('<button id="mine">keep focus</button><a href="/x">link</a><input>');
        const mine = document.getElementById('mine');
        mine.focus();
        runAllCustomValidators();
        expect(document.activeElement).toBe(mine);
    });

    it('merges issues sharing a rule id', () => {
        html('<a href="/a"><svg/></a><a href="/b"><svg/></a>');
        const merged = runAllCustomValidators().filter((i) => i.id === 'empty-link');
        expect(merged).toHaveLength(1);
        expect(merged[0].nodes).toHaveLength(2);
    });

    it('can exclude the advisory tier', () => {
        html('<div>content</div><table><tr><td>a</td></tr></table>');
        const withAdvisory = runAllCustomValidators({ includeAdvisory: true });
        const without = runAllCustomValidators({ includeAdvisory: false });
        expect(withAdvisory.some((i) => i.tier === 'advisory')).toBe(true);
        expect(without.some((i) => i.tier === 'advisory')).toBe(false);
    });

    it('surfaces a broken validator instead of silently dropping it', () => {
        const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const original = Intl.getCanonicalLocales;
        // Force validateLanguage to throw.
        document.documentElement.setAttribute('lang', 'en');
        Object.defineProperty(document.documentElement, 'getAttribute', {
            value: () => { throw new Error('boom'); },
            configurable: true,
        });
        const results = runAllCustomValidators();
        delete document.documentElement.getAttribute;
        Intl.getCanonicalLocales = original;
        spy.mockRestore();
        expect(results.some((i) => i.id === 'validator-error')).toBe(true);
    });
});

describe('criterion level mapping', () => {
    it('classifies every criterion the validators cite at the right level', async () => {
        const { getWCAGLevel } = await import('../src/content/CustomValidators.js');

        // Spot-checks for the criteria this codebase actually references.
        // 2.5.5 was missing from the table, so it defaulted to Level A and an
        // AAA finding appeared in every AA scan.
        const expected = {
            '1.1.1': 'A', '1.3.1': 'A', '1.2.1': 'A', '1.2.2': 'A',
            '1.4.2': 'A', '2.4.4': 'A', '3.1.1': 'A', '3.3.2': 'A', '4.1.2': 'A',
            '2.2.2': 'A',
            '1.3.5': 'AA', '1.4.3': 'AA', '1.4.12': 'AA', '2.4.6': 'AA',
            '2.4.7': 'AA', '2.5.7': 'AA', '2.5.8': 'AA',
            '2.3.3': 'AAA', '2.5.5': 'AAA', '3.1.5': 'AAA', '3.2.5': 'AAA',
            '1.4.8': 'AAA', '2.4.9': 'AAA',
        };

        for (const [criterion, level] of Object.entries(expected)) {
            expect(getWCAGLevel([criterion]), criterion).toBe(level);
        }
    });

    it('takes the strictest level when several criteria are cited', () => {
        // A rule citing both an A and an AAA criterion is reported at AAA, so
        // it does not surface in a Level A audit.
        return import('../src/content/CustomValidators.js').then(({ getWCAGLevel }) => {
            expect(getWCAGLevel(['1.1.1', '2.5.5'])).toBe('AAA');
            expect(getWCAGLevel(['1.1.1', '1.4.3'])).toBe('AA');
        });
    });

    it('returns null when no criteria are cited', async () => {
        const { getWCAGLevel } = await import('../src/content/CustomValidators.js');
        expect(getWCAGLevel([])).toBeNull();
    });
});

describe('touch targets: normative exceptions (F-30)', () => {
    const stub = (selector, box, pos = {}) => {
        for (const el of document.querySelectorAll(selector)) {
            el.getBoundingClientRect = () => ({
                width: box.w, height: box.h,
                left: pos.x ?? 0, top: pos.y ?? 0,
                right: (pos.x ?? 0) + box.w, bottom: (pos.y ?? 0) + box.h,
                x: pos.x ?? 0, y: pos.y ?? 0,
            });
        }
    };

    it('exempts a visually-hidden skip link', () => {
        document.body.innerHTML = '<a href="#main" class="vh">Skip to content</a>';
        stub('a', { w: 1, h: 1 });
        expect(validateTouchTargets()).toHaveLength(0);
    });

    it('exempts an unstyled native radio button as user-agent sized', () => {
        document.body.innerHTML = '<label for="r">Standard</label><input type="radio" id="r">';
        stub('input', { w: 13, h: 13 });
        const found = validateTouchTargets().map((i) => i.id);
        expect(found).not.toContain('touch-target-too-small');
    });

    it('applies the spacing exception to an isolated small target', () => {
        document.body.innerHTML = '<div><button style="display:block">x</button></div>';
        stub('button', { w: 16, h: 16 }, { x: 0, y: 0 });
        const issue = validateTouchTargets().find((i) => i.id === 'touch-target-small');
        // Conforms at AA through spacing; still below the AAA enhanced size.
        expect(issue).toBeTruthy();
        expect(issue.wcagCriteria).toEqual(['2.5.5']);
    });

    it('reports small targets crowded together, where spacing cannot apply', () => {
        document.body.innerHTML = '<div><button id="a" style="display:block">a</button><button id="b" style="display:block">b</button></div>';
        document.getElementById('a').getBoundingClientRect = () => ({ width: 16, height: 16, left: 0, top: 0, right: 16, bottom: 16, x: 0, y: 0 });
        document.getElementById('b').getBoundingClientRect = () => ({ width: 16, height: 16, left: 18, top: 0, right: 34, bottom: 16, x: 18, y: 0 });
        const found = validateTouchTargets().map((i) => i.id);
        expect(found).toContain('touch-target-too-small');
    });
});
