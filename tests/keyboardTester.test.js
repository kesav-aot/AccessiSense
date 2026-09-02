import { describe, it, expect, beforeEach } from 'vitest';
import {
    testTabOrder,
    testFocusIndicators,
    detectKeyboardTraps,
    testSkipLinks,
    testInteractiveElements,
    testAriaStates,
    testLiveRegions,
    scoreKeyboardResults,
    runKeyboardTest,
} from '../src/content/KeyboardTester.js';

const html = (markup) => { document.body.innerHTML = markup; };
const types = (res) => res.issues.map((i) => i.type);

/** Add a real stylesheet so CSSOM-based checks have something to read. */
function addStyle(css) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    return style;
}

beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
});

describe('tab order', () => {
    it('reports a positive tabindex', () => {
        html('<button tabindex="3">a</button>');
        expect(types(testTabOrder())).toContain('positive-tabindex');
    });

    it('accepts tabindex="0" and natural order', () => {
        html('<button tabindex="0">a</button><a href="/x">b</a>');
        expect(testTabOrder().issues).toHaveLength(0);
    });

    it('includes fixed-position elements in the focusable set (F-33)', () => {
        html('<a href="#main" style="position:fixed">Skip</a><button>b</button>');
        expect(testTabOrder().totalFocusable).toBe(2);
    });

    it('caps the emitted sequence so reports do not bloat', () => {
        html(Array.from({ length: 260 }, (_, i) => `<button>b${i}</button>`).join(''));
        const res = testTabOrder();
        expect(res.totalFocusable).toBe(260);
        expect(res.tabOrder).toHaveLength(200);
        expect(res.truncated).toBe(true);
    });
});

describe('focus indicators (F-09)', () => {
    it('does not flag elements whose default focus ring is intact', () => {
        // The old heuristic keyed on `outlineColor !== 'rgb(0, 0, 0)'`, which is
        // true for almost any element, so nothing was ever flagged.
        html('<button>a</button><a href="/x">b</a>');
        expect(testFocusIndicators().issues).toHaveLength(0);
    });

    it('flags an element whose focus outline is removed with no replacement', () => {
        addStyle('button:focus { outline: none; }');
        html('<button>a</button>');
        expect(types(testFocusIndicators())).toContain('no-focus-indicator');
    });

    it('accepts a removed outline when a box-shadow replaces it', () => {
        addStyle('button:focus { outline: none; } button:focus { box-shadow: 0 0 0 3px blue; }');
        html('<button>a</button>');
        expect(testFocusIndicators().issues).toHaveLength(0);
    });

    it('accepts a replacement declared via :focus-visible', () => {
        addStyle('button:focus { outline: none; } button:focus-visible { outline: 2px solid blue; }');
        html('<button>a</button>');
        expect(testFocusIndicators().issues).toHaveLength(0);
    });

    it('scopes rules to the elements they match, not the whole page', () => {
        // A single :focus rule anywhere used to mark every element as covered.
        addStyle('.styled:focus { outline: 2px solid blue; } button:focus { outline: none; }');
        html('<a href="/x" class="styled">ok</a><button>bad</button>');
        const res = testFocusIndicators();
        expect(res.issues).toHaveLength(1);
        expect(res.issues[0].element.tagName).toBe('button');
    });

    it('can actually fail, unlike the previous implementation', () => {
        addStyle('*:focus { outline: 0; }');
        html('<button>a</button><a href="/x">b</a><input>');
        expect(testFocusIndicators().passed).toBe(false);
    });
});

describe('keyboard traps (F-35)', () => {
    it('ignores a hidden .modal', () => {
        html('<div class="modal" style="display:none"><button>x</button></div>');
        expect(detectKeyboardTraps().issues).toHaveLength(0);
    });

    it('accepts a dialog with a reachable Close button', () => {
        html('<div role="dialog"><button>Close</button><input></div>');
        expect(detectKeyboardTraps().issues).toHaveLength(0);
    });

    it('accepts a native <dialog>, which handles Escape itself', () => {
        html('<dialog open><input></dialog>');
        expect(detectKeyboardTraps().issues).toHaveLength(0);
    });

    it('reports an open dialog with no escape route, as needing review', () => {
        html('<div role="dialog"><input><button>Submit</button></div>');
        const res = detectKeyboardTraps();
        expect(types(res)).toContain('potential-keyboard-trap');
        expect(res.issues[0].needsReview).toBe(true);
        // Downgraded from critical: an addEventListener Escape handler is
        // undetectable from here.
        expect(res.issues[0].severity).toBe('serious');
    });

    it('accepts a dismiss control named by aria-label', () => {
        html('<div role="dialog"><button aria-label="Dismiss notification"></button><input></div>');
        expect(detectKeyboardTraps().issues).toHaveLength(0);
    });
});

describe('skip links (F-34)', () => {
    it('does not treat href="#" as a broken skip link', () => {
        html('<a href="#">Skip</a>');
        expect(types(testSkipLinks())).not.toContain('broken-skip-link');
    });

    it('reports a skip link pointing at a missing id', () => {
        html('<a href="#nope">Skip to content</a>');
        expect(types(testSkipLinks())).toContain('broken-skip-link');
    });

    it('accepts a skip link whose target is focusable', () => {
        html('<a href="#main">Skip to content</a><main id="main" tabindex="-1">x</main>');
        expect(testSkipLinks().issues).toHaveLength(0);
    });

    it('reports a target that cannot receive focus', () => {
        html('<a href="#main">Skip to content</a><main id="main">x</main>');
        expect(types(testSkipLinks())).toContain('skip-link-target-not-focusable');
    });

    it('decodes percent-encoded fragment ids', () => {
        html('<a href="#caf%C3%A9">Skip to café</a><div id="café" tabindex="-1">x</div>');
        expect(types(testSkipLinks())).not.toContain('broken-skip-link');
    });

    it('recognises non-English skip links', () => {
        html('<a href="#c">Passer au contenu</a><div id="c" tabindex="-1">x</div>');
        expect(testSkipLinks().hasSkipLinks).toBe(true);
    });
});

describe('interactive elements (F-10)', () => {
    it('does not flag a native button carrying role="button"', () => {
        html('<button role="button">Go</button>');
        expect(types(testInteractiveElements())).not.toContain('non-keyboard-accessible');
    });

    it('does not flag an anchor carrying role="link"', () => {
        html('<a role="link" href="/x">Go</a>');
        expect(types(testInteractiveElements())).not.toContain('non-keyboard-accessible');
    });

    it('still flags an unreachable div with role="button"', () => {
        html('<div role="button">Go</div>');
        const res = testInteractiveElements();
        expect(types(res)).toContain('non-keyboard-accessible');
        expect(res.issues[0].severity).toBe('critical');
    });

    it('accepts tabindex="-1" inside a composite widget', () => {
        html('<div role="tablist"><div role="tab" tabindex="-1">One</div><div role="tab" tabindex="0">Two</div></div>');
        expect(types(testInteractiveElements())).not.toContain('non-keyboard-accessible');
    });

    it('does not demand a key handler on a native button', () => {
        html('<button role="button" onclick="void 0">Go</button>');
        expect(types(testInteractiveElements())).not.toContain('missing-keyboard-handler');
    });

    it('reports a div with a click handler and no key handler', () => {
        html('<div role="button" tabindex="0" onclick="void 0">Go</div>');
        expect(types(testInteractiveElements())).toContain('missing-keyboard-handler');
    });
});

describe('aria states', () => {
    it('reports an invalid aria-expanded value', () => {
        html('<button aria-expanded="yes">x</button>');
        expect(types(testAriaStates())).toContain('invalid-aria-expanded-value');
    });

    it('reports aria-expanded on a non-focusable element', () => {
        html('<div aria-expanded="false">x</div>');
        expect(types(testAriaStates())).toContain('static-aria-expanded');
    });

    it('accepts aria-expanded on a button', () => {
        html('<button aria-expanded="false">x</button>');
        expect(testAriaStates().issues).toHaveLength(0);
    });

    it('validates aria-checked, not just aria-expanded', () => {
        html('<div role="checkbox" tabindex="0" aria-checked="maybe">x</div>');
        expect(types(testAriaStates())).toContain('invalid-aria-checked-value');
    });

    it('accepts aria-checked="mixed"', () => {
        html('<div role="checkbox" tabindex="0" aria-checked="mixed">x</div>');
        expect(testAriaStates().issues).toHaveLength(0);
    });
});

describe('live regions', () => {
    it('is no longer a guaranteed pass', () => {
        html('<div aria-live="loud">x</div>');
        const res = testLiveRegions();
        expect(res.passed).toBe(false);
        expect(types(res)).toContain('invalid-aria-live');
    });

    it('reports an aria-hidden live region', () => {
        html('<div aria-live="polite" aria-hidden="true">x</div>');
        expect(types(testLiveRegions())).toContain('hidden-live-region');
    });

    it('reports role="alert" combined with aria-live="polite"', () => {
        html('<div role="alert" aria-live="polite">x</div>');
        expect(types(testLiveRegions())).toContain('conflicting-live-politeness');
    });

    it('accepts a correct live region', () => {
        html('<div role="status" aria-live="polite">x</div>');
        expect(testLiveRegions().issues).toHaveLength(0);
    });
});

describe('scoring (F-09)', () => {
    const empty = () => ({ issues: [], passed: true });

    it('gives a clean page 100', () => {
        const { score } = scoreKeyboardResults({ a: empty(), b: empty() }, 50);
        expect(score).toBe(100);
    });

    it('weights a critical issue more heavily than a minor one', () => {
        const crit = scoreKeyboardResults(
            { a: { issues: [{ severity: 'critical' }] } }, 50
        ).score;
        const minor = scoreKeyboardResults(
            { a: { issues: [{ severity: 'minor' }] } }, 50
        ).score;
        expect(crit).toBeLessThan(minor);
    });

    it('scales with occurrence count, not just pass/fail', () => {
        const one = scoreKeyboardResults({ a: { issues: [{ severity: 'serious' }] } }, 50).score;
        const many = scoreKeyboardResults(
            { a: { issues: Array.from({ length: 20 }, () => ({ severity: 'serious' })) } }, 50
        ).score;
        expect(many).toBeLessThan(one);
    });

    it('counts needs-review findings at half weight', () => {
        const confirmed = scoreKeyboardResults({ a: { issues: [{ severity: 'serious' }] } }, 50).weightedIssues;
        const review = scoreKeyboardResults(
            { a: { issues: [{ severity: 'serious', needsReview: true }] } }, 50
        ).weightedIssues;
        expect(review).toBe(confirmed / 2);
    });

    it('has no 20% floor from tests that cannot fail', () => {
        const many = Array.from({ length: 200 }, () => ({ severity: 'critical' }));
        expect(scoreKeyboardResults({ a: { issues: many } }, 10).score).toBe(0);
    });
});

describe('full run', () => {
    it('reports a clean page honestly', async () => {
        html('<main id="m"><button>Save</button><a href="/x">Link</a></main>');
        const res = await runKeyboardTest();
        expect(res.overallScore).toBe(100);
        expect(res.totalIssues).toBe(0);
        expect(res.scoreBasis).toBeTruthy();
    });

    it('separates confirmed issues from those needing review', async () => {
        html('<div role="dialog"><input><button>Submit</button></div><div role="button">unreachable</div>');
        const res = await runKeyboardTest();
        expect(res.needsReview).toBeGreaterThan(0);
        expect(res.confirmedIssues).toBeGreaterThan(0);
        expect(res.confirmedIssues + res.needsReview).toBe(res.totalIssues);
    });

    it('never moves focus', async () => {
        html('<button id="mine">keep</button><a href="/x">l</a><input>');
        const mine = document.getElementById('mine');
        mine.focus();
        await runKeyboardTest();
        expect(document.activeElement).toBe(mine);
    });

    it('lists tests whose evidence was incomplete', async () => {
        html('<button>a</button>');
        const res = await runKeyboardTest();
        expect(Array.isArray(res.incompleteTests)).toBe(true);
    });
});
