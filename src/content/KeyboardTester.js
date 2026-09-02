/**
 * Keyboard Navigation Tester
 *
 * All checks are read-only: nothing here focuses, clicks or scrolls the page.
 *
 * Scoring is severity- and occurrence-weighted. The previous score was
 * `passedTests / 10`, and two of those ten tests could not fail — testLiveRegions
 * hardcoded `passed: true`, and testFocusIndicators' heuristic was satisfied by
 * almost any element — which put a floor of 20% under every result and made
 * focus-indicator failures unreportable.
 */

import {
    getSelector,
    isExcluded,
    isVisible,
    isKeyboardFocusable,
    getAccessibleName,
    getImplicitRole,
    truncate,
} from '../utils/dom.js';

const SEVERITY_WEIGHTS = { critical: 10, serious: 6, moderate: 3, minor: 1 };

/**
 * Focusable elements, in DOM order.
 *
 * Visibility is decided by isVisible(), not `offsetParent !== null` —
 * offsetParent is null for position:fixed elements, which silently excluded
 * fixed navigation bars and the very skip links testSkipLinks() looks for.
 */
function getFocusableElements() {
    const selector = [
        'a[href]',
        'button:not([disabled])',
        'input:not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[tabindex]:not([tabindex="-1"])',
        '[contenteditable="true"]',
        'audio[controls]',
        'video[controls]',
        'summary',
    ].join(',');

    return Array.from(document.querySelectorAll(selector))
        .filter((el) => !isExcluded(el))
        .filter(isVisible);
}

/** Serialisable summary of an element, for reporting. */
function getElementInfo(el) {
    return {
        tagName: el.tagName.toLowerCase(),
        selector: getSelector(el),
        name: truncate(getAccessibleName(el), 60),
        html: truncate(el.outerHTML, 100),
    };
}

/** Build one issue record. */
function issue(type, el, message, severity, extra = {}) {
    return {
        type,
        element: el ? getElementInfo(el) : null,
        selector: el ? getSelector(el) : null,
        message,
        severity,
        ...extra,
    };
}

/** Standard result envelope. */
function result(issues, extra = {}) {
    return {
        issues,
        passed: issues.length === 0,
        ...extra,
    };
}

// ============================================
// TAB ORDER
// ============================================

export function testTabOrder() {
    const focusable = getFocusableElements();
    const issues = [];

    // Report the sequence compactly. The previous version emitted a record per
    // element including full class strings, which bloated every AI request and
    // every exported report on link-heavy pages.
    const tabOrder = focusable.slice(0, 200).map((el, index) => ({
        element: el.tagName.toLowerCase(),
        id: el.id || null,
        tabIndex: el.tabIndex,
        position: index,
    }));

    for (const el of focusable) {
        const attr = el.getAttribute('tabindex');
        if (attr !== null && parseInt(attr, 10) > 0) {
            issues.push(issue(
                'positive-tabindex',
                el,
                `Positive tabindex (${attr}) on <${el.tagName.toLowerCase()}> forces a custom tab order ahead of every element in document order. Remove it and let DOM order govern the sequence.`,
                'moderate'
            ));
        }
    }

    return result(issues, {
        totalFocusable: focusable.length,
        tabOrder,
        truncated: focusable.length > 200,
    });
}

// ============================================
// FOCUS INDICATORS
// ============================================

/**
 * Collect focus-related style rules from every readable stylesheet.
 *
 * Returns the base selector (with the :focus pseudo-class stripped) alongside
 * the declarations, so each element can be tested with `element.matches()`
 * against the rules that actually apply to it.
 *
 * The previous implementation set a single page-wide boolean: if *any* selector
 * anywhere contained ':focus', every element on the page was treated as having
 * a focus indicator.
 */
function collectFocusRules() {
    const rules = [];
    let unreadable = 0;
    const sheets = Array.from(document.styleSheets);

    const visit = (list) => {
        for (const rule of list) {
            // Examine this rule's own selector first, then recurse.
            //
            // Since CSS nesting shipped, a plain CSSStyleRule also exposes a
            // (usually empty) `cssRules` list in Chrome. Treating the presence
            // of `cssRules` as "this is a grouping rule, skip it" therefore
            // skipped *every* style rule in a real browser — jsdom has no such
            // property, so unit tests could not catch it.
            if (rule.cssRules && rule.cssRules.length) {
                visit(Array.from(rule.cssRules));
            }

            if (!rule.selectorText || !rule.style) continue;
            if (!/:focus(-visible|-within)?\b/.test(rule.selectorText)) continue;

            // Read declarations from cssText rather than typed property
            // accessors: shorthand support varies by CSSOM implementation
            // (box-shadow, for instance, is absent under jsdom), while
            // cssText round-trips reliably everywhere.
            const cssText = rule.style.cssText || '';
            for (const part of rule.selectorText.split(',')) {
                const base = part.replace(/:focus(-visible|-within)?/g, '').trim();
                rules.push({ base: base || '*', cssText });
            }
        }
    };

    for (const sheet of sheets) {
        try {
            const list = sheet.cssRules;
            if (!list) { unreadable++; continue; }
            visit(Array.from(list));
        } catch {
            // Cross-origin stylesheet.
            unreadable++;
        }
    }

    return { rules, unreadableSheets: unreadable, totalSheets: sheets.length };
}

/** `outline: none`, `outline: 0` or `outline-width: 0` — the focus ring removed. */
function suppressesOutline(cssText) {
    return /outline(-width|-style)?\s*:\s*(none|0(px|em|rem)?)\s*(;|$)/i.test(cssText) ||
        /outline\s*:\s*0\b/i.test(cssText);
}

/** True when a rule's declarations would produce a visible focus indicator. */
function declaresVisibleIndicator(cssText) {
    if (!cssText) return false;
    const hasOutline = /outline/i.test(cssText) && !suppressesOutline(cssText);
    const hasShadow = /box-shadow\s*:/i.test(cssText) && !/box-shadow\s*:\s*none/i.test(cssText);
    const hasBorder = /border(-\w+)?\s*:/i.test(cssText) && !/border\s*:\s*(none|0)/i.test(cssText);
    const hasBackground = /background(-color|-image)?\s*:/i.test(cssText);
    const hasTextDecoration = /text-decoration/i.test(cssText) && !/text-decoration\s*:\s*none/i.test(cssText);
    return hasOutline || hasShadow || hasBorder || hasBackground || hasTextDecoration;
}

/**
 * Focus indicators (WCAG 2.4.7).
 *
 * Non-destructive: works from the CSSOM, matching each element against the
 * focus rules that apply to it rather than focusing anything.
 *
 * When stylesheets are cross-origin the evidence is incomplete, so the test
 * reports that explicitly instead of asserting a pass or a failure.
 */
export function testFocusIndicators() {
    const { rules, unreadableSheets, totalSheets } = collectFocusRules();
    const focusable = getFocusableElements();
    const sampled = focusable.slice(0, 100);
    const issues = [];

    // The UA stylesheet supplies a default focus ring, so an element is only a
    // problem when a rule explicitly removes it and nothing puts one back.
    const indicatorRules = rules.filter((r) => declaresVisibleIndicator(r.cssText));
    const suppressionRules = rules.filter((r) => suppressesOutline(r.cssText));

    const matchesAny = (el, list) =>
        list.some((rule) => {
            try {
                return rule.base === '*' || el.matches(rule.base);
            } catch {
                return false;
            }
        });

    for (const el of sampled) {
        const suppressed = matchesAny(el, suppressionRules);
        if (!suppressed) continue; // default UA ring is intact

        const restored = matchesAny(el, indicatorRules);
        if (restored) continue;

        // Also accept an inline outline or box-shadow on the element.
        const inline = el.getAttribute('style') || '';
        if (/outline|box-shadow/i.test(inline)) continue;

        issues.push(issue(
            'no-focus-indicator',
            el,
            `Focus outline is removed for <${el.tagName.toLowerCase()}> and no replacement indicator (outline, box-shadow, border or background change) was found on :focus. Sighted keyboard users cannot tell where they are.`,
            'serious'
        ));
    }

    const incomplete = unreadableSheets > 0;
    return result(issues, {
        testedElements: sampled.length,
        totalFocusable: focusable.length,
        focusRulesFound: rules.length,
        incomplete,
        // An informational note when the evidence is partial, so the score does
        // not silently treat unverifiable as passing.
        note: incomplete
            ? `${unreadableSheets} of ${totalSheets} stylesheets are cross-origin and could not be read; focus styles defined in them are invisible to this check.`
            : 'Analysed from the CSSOM without focusing any element.',
    });
}

// ============================================
// KEYBOARD TRAPS
// ============================================

/**
 * Dialogs without an escape route.
 *
 * Only open, visible dialogs are considered, and an escape route is anything a
 * keyboard user could actually reach: a focusable control whose accessible
 * name reads as close/dismiss/cancel, a <dialog> element (Escape is built in),
 * or an explicit onkeydown handler.
 *
 * Previously this required an aria-label matching "close"/"dismiss" *or* a
 * `data-keyboard-trap-handled` attribute that no real site sets, and it matched
 * hidden `.modal` elements — so most dialogs were reported as critical traps.
 */
export function detectKeyboardTraps() {
    const candidates = Array.from(
        document.querySelectorAll('[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog, .modal')
    ).filter((el) => !isExcluded(el));

    const open = candidates.filter((el) => {
        if (el.tagName === 'DIALOG') return el.hasAttribute('open');
        return isVisible(el);
    });

    const issues = [];

    for (const modal of open) {
        const focusableInside = Array.from(
            modal.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')
        ).filter(isKeyboardFocusable);

        if (focusableInside.length === 0) continue;

        // <dialog> handles Escape natively.
        if (modal.tagName === 'DIALOG') continue;

        const hasDismissControl = focusableInside.some((el) => {
            const name = getAccessibleName(el).toLowerCase();
            return /close|dismiss|cancel|back|done|ok\b/.test(name);
        });
        const hasKeyHandler =
            modal.hasAttribute('onkeydown') ||
            modal.hasAttribute('onkeyup') ||
            typeof modal.onkeydown === 'function';

        if (!hasDismissControl && !hasKeyHandler) {
            issues.push(issue(
                'potential-keyboard-trap',
                modal,
                'This dialog contains focusable controls but no reachable dismiss control was found and no key handler is declared inline. Keyboard users may be unable to leave it. An Escape listener attached with addEventListener cannot be detected from here, so confirm manually.',
                'serious',
                { needsReview: true }
            ));
        }
    }

    return result(issues, { modalsFound: candidates.length, openModals: open.length });
}

// ============================================
// SKIP LINKS
// ============================================

export function testSkipLinks() {
    const anchors = Array.from(document.querySelectorAll('a[href^="#"]')).filter((el) => !isExcluded(el));

    const skipLinks = anchors.filter((link) => {
        const href = link.getAttribute('href') || '';
        // href="#" is a placeholder, not a skip link — the old code resolved it
        // to getElementById('') and reported it as broken.
        if (href === '#' || href.length < 2) return false;
        const name = getAccessibleName(link).toLowerCase();
        // Text match plus a structural signal: a fragment link in the first few
        // focusable elements is a skip link regardless of language.
        const looksLikeSkip = /skip|jump|saltar|passer|überspringen|перейти|跳转|跳過/.test(name);
        const isEarly = anchors.indexOf(link) === 0 && !!link.closest('body');
        return looksLikeSkip || (isEarly && name.length > 0 && name.length < 40);
    });

    const issues = [];

    for (const link of skipLinks) {
        const href = link.getAttribute('href') || '';
        let targetId = href.slice(1);
        try {
            targetId = decodeURIComponent(targetId);
        } catch { /* keep the raw value */ }

        const target =
            document.getElementById(targetId) ||
            document.getElementsByName(targetId)[0] ||
            null;

        if (!target) {
            issues.push(issue(
                'broken-skip-link',
                link,
                `Skip link points at "#${targetId}", which does not exist in the document. Give the target element that id.`,
                'serious'
            ));
            continue;
        }

        // The target must be able to receive focus for the skip to work.
        const canReceiveFocus =
            target.tabIndex >= 0 ||
            target.hasAttribute('tabindex') ||
            ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);

        if (!canReceiveFocus) {
            issues.push(issue(
                'skip-link-target-not-focusable',
                target,
                `Skip link target <${target.tagName.toLowerCase()}> cannot receive focus, so activating the link moves the viewport but not the keyboard position. Add tabindex="-1" to the target.`,
                'moderate'
            ));
        }
    }

    return result(issues, {
        skipLinksFound: skipLinks.length,
        hasSkipLinks: skipLinks.length > 0,
    });
}

// ============================================
// INTERACTIVE ELEMENTS
// ============================================

/**
 * Custom controls that keyboard users cannot reach.
 *
 * Focusability is decided by the computed `tabIndex` property. Reading the
 * `tabindex` *attribute* meant a correct `<button role="button">` or
 * `<a role="link" href="/x">` — both natively focusable, neither carrying the
 * attribute — was reported as a critical keyboard blocker.
 */
export function testInteractiveElements() {
    const controls = Array.from(
        document.querySelectorAll('[role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"]')
    ).filter((el) => !isExcluded(el)).filter(isVisible);

    const issues = [];

    for (const el of controls) {
        const role = el.getAttribute('role');

        // Roles managed by a composite parent are reachable via the parent's
        // arrow-key handling, so tabindex="-1" on them is correct practice.
        const inComposite = !!el.closest('[role="tablist"], [role="menu"], [role="menubar"], [role="listbox"], [role="radiogroup"], [role="tree"], [role="grid"]');

        if (!isKeyboardFocusable(el) && !inComposite) {
            issues.push(issue(
                'non-keyboard-accessible',
                el,
                `Element with role="${role}" is not in the tab sequence. Add tabindex="0", or use the native element for this role.`,
                'critical'
            ));
        }

        // Only inline handlers are visible from here; listeners added with
        // addEventListener cannot be detected.
        const hasClickHandler = typeof el.onclick === 'function' || el.hasAttribute('onclick');
        const hasKeyHandler =
            typeof el.onkeydown === 'function' ||
            typeof el.onkeyup === 'function' ||
            typeof el.onkeypress === 'function' ||
            el.hasAttribute('onkeydown') ||
            el.hasAttribute('onkeyup');

        // A native button or link activates on Enter/Space without any handler.
        const nativelyActivates = getImplicitRole(el) === role;

        if (hasClickHandler && !hasKeyHandler && !nativelyActivates) {
            issues.push(issue(
                'missing-keyboard-handler',
                el,
                'This element has an inline click handler and no keyboard equivalent. Users who cannot use a pointer cannot trigger it. Add a keydown listener for Enter and Space, or use a <button>.',
                'serious'
            ));
        }
    }

    return result(issues, { testedElements: controls.length });
}

// ============================================
// ACCESS KEYS
// ============================================

export function testKeyboardShortcuts() {
    const withAccessKey = Array.from(document.querySelectorAll('[accesskey]')).filter((el) => !isExcluded(el));
    const shortcuts = [];
    const byKey = new Map();

    for (const el of withAccessKey) {
        const key = el.getAttribute('accesskey');
        shortcuts.push({
            element: getSelector(el),
            key,
            label: truncate(getAccessibleName(el) || '(no label)', 60),
        });
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key).push(el);
    }

    const issues = [];
    byKey.forEach((elements, key) => {
        if (elements.length > 1) {
            issues.push(issue(
                'duplicate-accesskey',
                elements[0],
                `Access key "${key}" is assigned to ${elements.length} elements, so only one of them is reachable by that shortcut.`,
                'moderate',
                { elements: elements.map((el) => getSelector(el)) }
            ));
        }
    });

    return result(issues, { shortcutsFound: shortcuts.length, shortcuts });
}

// ============================================
// ARIA STATES
// ============================================

/**
 * ARIA state attributes on elements that cannot change them.
 *
 * The previous version collected aria-selected and aria-checked elements into
 * variables it never used, and only validated aria-expanded.
 */
export function testAriaStates() {
    const issues = [];

    const check = (attr, requiresInteractive) => {
        const els = Array.from(document.querySelectorAll(`[${attr}]`))
            .filter((el) => !isExcluded(el))
            .filter(isVisible);

        for (const el of els) {
            const value = el.getAttribute(attr);
            if (value !== 'true' && value !== 'false' && !(attr === 'aria-checked' && value === 'mixed')) {
                issues.push(issue(
                    `invalid-${attr}-value`,
                    el,
                    `${attr}="${value}" is not a valid value. Use "true" or "false"${attr === 'aria-checked' ? ' or "mixed"' : ''}.`,
                    'moderate'
                ));
                continue;
            }
            if (requiresInteractive && !isKeyboardFocusable(el)) {
                const inComposite = !!el.closest('[role="tablist"], [role="menu"], [role="listbox"], [role="radiogroup"], [role="tree"]');
                if (inComposite) continue;
                issues.push(issue(
                    `static-${attr}`,
                    el,
                    `This element carries ${attr} but cannot take keyboard focus, so a keyboard user can never change the state it advertises. Make it focusable, or move the attribute to the control that toggles it.`,
                    'moderate'
                ));
            }
        }
        return els.length;
    };

    const checked = check('aria-expanded', true) + check('aria-checked', true) + check('aria-selected', false);

    return result(issues, { elementsChecked: checked });
}

// ============================================
// LIVE REGIONS
// ============================================

/**
 * Live region configuration.
 *
 * This test previously had an empty loop body and returned `passed: true`
 * unconditionally, which contributed a guaranteed pass to the overall score.
 */
export function testLiveRegions() {
    const regions = Array.from(document.querySelectorAll('[aria-live], [role="alert"], [role="status"], [role="log"]'))
        .filter((el) => !isExcluded(el));

    const issues = [];
    const VALID = ['off', 'polite', 'assertive'];

    for (const el of regions) {
        const live = el.getAttribute('aria-live');
        const role = el.getAttribute('role');

        if (live !== null && !VALID.includes(live)) {
            issues.push(issue(
                'invalid-aria-live',
                el,
                `aria-live="${live}" is not valid. Use "polite", "assertive" or "off".`,
                'moderate'
            ));
        }

        // role="alert" is implicitly assertive; declaring polite alongside it
        // is contradictory and behaves inconsistently across screen readers.
        if (role === 'alert' && live === 'polite') {
            issues.push(issue(
                'conflicting-live-politeness',
                el,
                'role="alert" is implicitly assertive but aria-live="polite" is also set. Remove the aria-live attribute.',
                'minor'
            ));
        }

        // A live region has to exist before the content it announces changes.
        if (el.getAttribute('aria-hidden') === 'true') {
            issues.push(issue(
                'hidden-live-region',
                el,
                'This live region is aria-hidden, so its announcements never reach assistive technology.',
                'serious'
            ));
        }
    }

    return result(issues, { liveRegionsFound: regions.length });
}

// ============================================
// SCROLLABLE REGIONS
// ============================================

/**
 * Scrollable containers a keyboard user cannot scroll.
 *
 * Candidates are narrowed by computed overflow *before* reading scrollHeight.
 * The previous version walked `document.querySelectorAll('*')` reading
 * scrollHeight/clientHeight on every node, forcing a synchronous layout per
 * element — seconds of frozen main thread on a large page.
 */
export function testScrollableRegions() {
    const issues = [];
    const scrollable = [];

    // Elements whose own styles could make them a scroll container.
    const candidates = Array.from(
        document.querySelectorAll('[style*="overflow"], [class*="scroll"], [class*="overflow"], main, section, article, aside, div[tabindex]')
    ).filter((el) => !isExcluded(el));

    // Plus anything a stylesheet gives a scrolling overflow.
    for (const sheet of Array.from(document.styleSheets)) {
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
            if (!rule.selectorText || !rule.style) continue;
            const overflow = `${rule.style.overflow} ${rule.style.overflowY} ${rule.style.overflowX}`;
            if (!/auto|scroll/.test(overflow)) continue;
            try {
                for (const el of document.querySelectorAll(rule.selectorText)) {
                    if (!isExcluded(el)) candidates.push(el);
                }
            } catch { /* unsupported selector */ }
        }
    }

    const seen = new Set();
    for (const el of candidates) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (el === document.body || el === document.documentElement) continue;
        if (!isVisible(el)) continue;

        const style = window.getComputedStyle(el);
        const overflowY = style.overflowY;
        const overflowX = style.overflowX;
        const scrolls = /auto|scroll/.test(overflowY) || /auto|scroll/.test(overflowX);
        if (!scrolls) continue;

        const overflowsVertically = el.scrollHeight > el.clientHeight + 1;
        const overflowsHorizontally = el.scrollWidth > el.clientWidth + 1;
        if (!overflowsVertically && !overflowsHorizontally) continue;

        scrollable.push(el);

        // Focusable content inside is itself a way to reach the content, so the
        // container only needs tabindex when it holds non-focusable content.
        const hasFocusableContent = Array.from(
            el.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')
        ).some(isKeyboardFocusable);

        if (el.tabIndex < 0 && !hasFocusableContent) {
            issues.push(issue(
                'inaccessible-scrollable-region',
                el,
                'This region scrolls but cannot be focused and contains nothing focusable, so keyboard users cannot reach the hidden content. Add tabindex="0" and an accessible name.',
                'serious'
            ));
        }
    }

    return result(issues, { scrollableRegionsFound: scrollable.length });
}

// ============================================
// DRAG AND DROP
// ============================================

export function testDragDrop() {
    const draggable = Array.from(document.querySelectorAll('[draggable="true"]'))
        .filter((el) => !isExcluded(el))
        .filter(isVisible);

    const issues = [];

    for (const el of draggable) {
        const describedBy = el.getAttribute('aria-describedby');
        const role = el.getAttribute('role');
        const hasInstructions = describedBy || el.getAttribute('aria-roledescription');

        if (!hasInstructions && role !== 'application') {
            issues.push(issue(
                'draggable-no-keyboard-alt',
                el,
                'This element is draggable with no documented keyboard alternative. Describe one via aria-describedby, for example "Press Space to pick up, arrow keys to move, Enter to drop". A keyboard path may exist but be undocumented, so confirm manually.',
                'moderate',
                { needsReview: true }
            ));
        }
    }

    return result(issues, { draggableElements: draggable.length });
}

// ============================================
// RUNNER
// ============================================

const TESTS = {
    tabOrder: testTabOrder,
    focusIndicators: testFocusIndicators,
    keyboardTraps: detectKeyboardTraps,
    skipLinks: testSkipLinks,
    interactiveElements: testInteractiveElements,
    keyboardShortcuts: testKeyboardShortcuts,
    ariaStates: testAriaStates,
    liveRegions: testLiveRegions,
    scrollableRegions: testScrollableRegions,
    dragAndDrop: testDragDrop,
};

/**
 * Severity- and occurrence-weighted keyboard score.
 *
 * Replaces `passedTests / totalTests`, which weighted a single positive
 * tabindex the same as forty unreachable controls, and counted
 * informational tests as passes.
 *
 * @param {Object} tests - Map of test name to result
 * @param {number} focusableCount - Denominator: how much surface was tested
 * @returns {{score: number, weightedIssues: number, breakdown: Object}}
 */
export function scoreKeyboardResults(tests, focusableCount) {
    let weighted = 0;
    const breakdown = {};

    for (const [name, res] of Object.entries(tests)) {
        let testWeight = 0;
        for (const iss of res.issues || []) {
            // Needs-review findings count at half weight: they may not be real.
            const factor = iss.needsReview ? 0.5 : 1;
            testWeight += (SEVERITY_WEIGHTS[iss.severity] ?? 1) * factor;
        }
        breakdown[name] = {
            issues: res.issues?.length || 0,
            weight: Math.round(testWeight * 10) / 10,
            incomplete: !!res.incomplete,
        };
        weighted += testWeight;
    }

    // Normalise against the interactive surface, so a large page with a few
    // problems does not score the same as a tiny page with the same few.
    const denominator = Math.max(10, focusableCount);
    const penalty = (weighted / denominator) * 100;
    const score = Math.round(Math.max(0, Math.min(100, 100 - penalty)));

    return { score, weightedIssues: Math.round(weighted * 10) / 10, breakdown };
}

/**
 * Run the full keyboard suite.
 * @returns {Promise<Object>}
 */
export async function runKeyboardTest() {
    const tests = {};
    const failed = [];

    for (const [name, fn] of Object.entries(TESTS)) {
        try {
            tests[name] = fn();
        } catch (error) {
            console.warn(`AccessiSense: keyboard test "${name}" failed`, error);
            failed.push({ name, message: error?.message || String(error) });
            tests[name] = { issues: [], passed: null, error: error?.message || String(error) };
        }
    }

    const focusableCount = tests.tabOrder?.totalFocusable ?? 0;
    const { score, weightedIssues, breakdown } = scoreKeyboardResults(tests, focusableCount);

    const totalIssues = Object.values(tests).reduce((sum, t) => sum + (t.issues?.length || 0), 0);
    const needsReview = Object.values(tests).reduce(
        (sum, t) => sum + (t.issues || []).filter((i) => i.needsReview).length,
        0
    );

    return {
        timestamp: new Date().toISOString(),
        url: window.location.href,
        tests,
        // Named to make the basis explicit rather than implying WCAG conformance.
        overallScore: score,
        scoreBasis: 'Severity-weighted issues per focusable element, 100 = none found.',
        weightedIssues,
        breakdown,
        totalIssues,
        confirmedIssues: totalIssues - needsReview,
        needsReview,
        focusableElements: focusableCount,
        incompleteTests: Object.entries(tests)
            .filter(([, t]) => t.incomplete || t.error)
            .map(([name]) => name),
        failedTests: failed,
    };
}
