/**
 * Keyboard Navigation Tester
 * Comprehensive keyboard accessibility testing
 */

/**
 * Get all focusable elements on the page
 */
function getFocusableElements() {
    const selector = [
        'a[href]',
        'button:not([disabled])',
        'input:not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[tabindex]:not([tabindex="-1"])',
        '[contenteditable="true"]'
    ].join(',');

    return Array.from(document.querySelectorAll(selector))
        .filter(el => {
            // Filter out internal and extension elements
            const excludedSelectors = [
                '#accessisense-root',
                '#accessisense-filters',
                '#accessisense-sidebar-root',
                '.accessisense-overlay',
                '[id^="accessisense-"]',
                '[id^="jam-coms-"]',
                '[id^="jam-root-"]',
                '.jam-extension',
                '#jam-sidebar-root',
                '[class*="accessisense-"]'
            ];

            if (excludedSelectors.some(sel => el.closest(sel))) {
                return false;
            }

            // Filter out hidden elements
            const style = window.getComputedStyle(el);
            return style.display !== 'none' &&
                style.visibility !== 'hidden' &&
                el.offsetParent !== null;
        });
}

/**
 * Helper to get serializable element info
 */
function getElementInfo(el) {
    return {
        tagName: el.tagName.toLowerCase(),
        selector: getSelector(el),
        html: el.outerHTML.substring(0, 100) + (el.outerHTML.length > 100 ? '...' : '')
    };
}

/**
 * Test tab order and sequence
 */
export function testTabOrder() {
    const focusableElements = getFocusableElements();
    const tabOrder = [];
    const issues = [];

    focusableElements.forEach((el, index) => {
        const tabIndex = el.getAttribute('tabindex');
        const computedTabIndex = el.tabIndex;

        tabOrder.push({
            element: el.tagName.toLowerCase(),
            id: el.id || null,
            class: el.className || null,
            tabIndex: computedTabIndex,
            position: index
        });

        // Check for problematic tabindex values
        if (tabIndex && parseInt(tabIndex) > 0) {
            issues.push({
                element: getElementInfo(el),
                type: 'positive-tabindex',
                message: `Positive tabindex (${tabIndex}) found on <${el.tagName.toLowerCase()}>. This forces a custom tab order that overrides the logical document sequence, often confusing keyboard users. Remove positive tabindex for a natural, DOM-order navigation experience.`,
                severity: 'moderate'
            });
        }
    });

    return {
        totalFocusable: focusableElements.length,
        tabOrder,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Test focus indicators visibility (NON-DESTRUCTIVE)
 * Uses CSS analysis instead of actually focusing elements to avoid side effects
 */
export function testFocusIndicators() {
    const focusableElements = getFocusableElements();
    const issues = [];
    let testedCount = 0;

    // Sample a subset to avoid performance issues (test first 50 elements)
    const sampled = focusableElements.slice(0, 50);

    sampled.forEach(el => {
        // NON-DESTRUCTIVE: Analyze CSS without actually focusing
        const styles = window.getComputedStyle(el);

        // Check for existing focus styles in the stylesheet
        // This is a heuristic - we check if the element has focus-related CSS defined
        const hasFocusOutlineStyle = styles.outlineStyle !== 'none' ||
            styles.outlineWidth !== '0px' ||
            styles.outlineColor !== 'rgb(0, 0, 0)'; // Default color

        const hasFocusBoxShadow = styles.boxShadow !== 'none';
        const hasBorderStyle = styles.borderWidth !== '0px';

        // Check for :focus-visible support by examining CSS rules
        let hasFocusVisibleRule = false;
        try {
            // Check if element has focus-visible styles defined
            const sheets = Array.from(document.styleSheets);
            for (const sheet of sheets) {
                try {
                    const rules = sheet.cssRules || sheet.rules;
                    if (rules) {
                        for (const rule of rules) {
                            if (rule.selectorText && rule.selectorText.includes(':focus')) {
                                hasFocusVisibleRule = true;
                                break;
                            }
                        }
                    }
                } catch (e) {
                    // Cross-origin stylesheet, skip
                }
                if (hasFocusVisibleRule) break;
            }
        } catch (e) {
            // Can't access stylesheets
        }

        // If no focus indicators detected, flag as potential issue
        // Note: This is conservative - some elements may have focus styles we can't detect
        if (!hasFocusOutlineStyle && !hasFocusBoxShadow && !hasBorderStyle && !hasFocusVisibleRule) {
            // Only flag interactive elements that should have focus indicators
            const tagName = el.tagName.toLowerCase();
            if (['a', 'button', 'input', 'select', 'textarea'].includes(tagName) ||
                el.hasAttribute('tabindex')) {
                issues.push({
                    element: getElementInfo(el),
                    type: 'no-focus-indicator',
                    message: `No visible focus indicator detected for <${el.tagName.toLowerCase()}>. Sighted keyboard users rely on focus indicators (like outlines or borders) to know which element they are interacting with. Ensure :focus or :focus-visible styles are defined.`,
                    severity: 'moderate', // Reduced from 'serious' due to heuristic nature
                    selector: getSelector(el)
                });
            }
        }

        testedCount++;
    });

    return {
        testedElements: testedCount,
        issues,
        passed: issues.length === 0,
        passRate: testedCount > 0 ? ((testedCount - issues.length) / testedCount * 100).toFixed(1) : '100.0',
        note: 'Non-destructive test - some focus styles may not be detected'
    };
}

/**
 * Detect keyboard traps
 */
export function detectKeyboardTraps() {
    const modals = document.querySelectorAll('[role="dialog"], [role="alertdialog"], .modal, [aria-modal="true"]');
    const issues = [];

    modals.forEach(modal => {
        const focusableInModal = modal.querySelectorAll(
            'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );

        if (focusableInModal.length > 0) {
            // Check if modal has proper focus management
            const hasCloseButton = modal.querySelector('[aria-label*="close" i], [aria-label*="dismiss" i]');
            const hasEscapeHandler = modal.hasAttribute('data-keyboard-trap-handled');

            if (!hasCloseButton && !hasEscapeHandler) {
                issues.push({
                    element: getElementInfo(modal),
                    type: 'potential-keyboard-trap',
                    message: 'Potential keyboard trap: This modal/dialog may lack an escape mechanism (close button or ESC key handler). Keyboard users can become "stuck" inside modals if they cannot easily dismiss them.',
                    severity: 'critical',
                    selector: getSelector(modal)
                });
            }
        }
    });

    return {
        modalsFound: modals.length,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Test skip links
 */
export function testSkipLinks() {
    const skipLinks = Array.from(document.querySelectorAll('a[href^="#"]'))
        .filter(link => {
            const text = link.textContent.toLowerCase();
            return text.includes('skip') || text.includes('jump');
        });

    const issues = [];

    skipLinks.forEach(link => {
        const href = link.getAttribute('href');
        const targetId = href.substring(1);
        const target = document.getElementById(targetId);

        if (!target) {
            issues.push({
                element: getElementInfo(link),
                type: 'broken-skip-link',
                message: `Broken skip link: The target "#${targetId}" was not found in the document. Skip links must point to a valid ID (usually the main content area) to be effective.`,
                severity: 'serious',
                selector: getSelector(link)
            });
        } else {
            // Check if target is focusable
            const isFocusable = target.tabIndex >= 0 ||
                target.hasAttribute('tabindex') ||
                ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);

            if (!isFocusable) {
                issues.push({
                    element: getElementInfo(target),
                    type: 'skip-link-target-not-focusable',
                    message: `Ineffective skip link: The target element <${target.tagName.toLowerCase()}> is not focusable. For a skip link to work, the target must have a tabindex (usually -1 or 0) so the browser can move focus to it.`,
                    severity: 'moderate',
                    selector: getSelector(target)
                });
            }
        }
    });

    return {
        skipLinksFound: skipLinks.length,
        issues,
        passed: issues.length === 0,
        hasSkipLinks: skipLinks.length > 0
    };
}

/**
 * Test interactive elements keyboard accessibility
 */
export function testInteractiveElements() {
    const customControls = document.querySelectorAll('[role="button"], [role="link"], [role="tab"], [role="menuitem"]');
    const issues = [];

    customControls.forEach(el => {
        const role = el.getAttribute('role');
        const tabIndex = el.getAttribute('tabindex');

        // Custom interactive elements should be keyboard accessible
        if (!tabIndex || parseInt(tabIndex) < 0) {
            issues.push({
                element: getElementInfo(el),
                type: 'non-keyboard-accessible',
                message: `Accessibility blocker: Element with role="${role}" is not in the tab sequence. Interactive components must be reachable via the Tab key, usually by adding tabindex="0".`,
                severity: 'critical',
                selector: getSelector(el)
            });
        }

        // Check for keyboard event handlers
        // Note: We can only reliably check for inline handlers (onclick).
        // We cannot easily detect event listeners added via addEventListener without more invasive techniques.
        // So we focus on elements that have an onclick but no keyboard handler (onkeydown/up/press).
        const hasClickHandler = el.onclick;
        const hasKeyHandler = el.onkeydown || el.onkeypress || el.onkeyup;

        if (hasClickHandler && !hasKeyHandler) {
            issues.push({
                element: getElementInfo(el),
                type: 'missing-keyboard-handler',
                message: `Missing keyboard support: This element has a click handler but no keyboard equivalent (Space/Enter). Users who cannot use a mouse will be unable to trigger this action. Add a keydown listener.`,
                severity: 'serious',
                selector: getSelector(el)
            });
        }
    });

    return {
        testedElements: customControls.length,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Test keyboard shortcuts and access keys
 */
export function testKeyboardShortcuts() {
    const elementsWithAccessKey = document.querySelectorAll('[accesskey]');
    const shortcuts = [];
    const duplicates = new Map();

    elementsWithAccessKey.forEach(el => {
        const key = el.getAttribute('accesskey');
        shortcuts.push({
            element: getSelector(el),
            key,
            label: el.textContent || el.getAttribute('aria-label') || 'No label'
        });

        // Track duplicates
        if (duplicates.has(key)) {
            duplicates.get(key).push(el);
        } else {
            duplicates.set(key, [el]);
        }
    });

    const issues = [];
    duplicates.forEach((elements, key) => {
        if (elements.length > 1) {
            issues.push({
                type: 'duplicate-accesskey',
                message: `Access key "${key}" is used ${elements.length} times`,
                severity: 'moderate',
                elements: elements.map(el => getSelector(el))
            });
        }
    });

    return {
        shortcutsFound: shortcuts.length,
        shortcuts,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Helper function to generate CSS selector for an element
 */
function getSelector(el) {
    if (el.id) return `#${el.id}`;
    if (el.className) {
        const classes = el.className.split(' ').filter(c => c).join('.');
        return `${el.tagName.toLowerCase()}.${classes}`;
    }
    return el.tagName.toLowerCase();
}

/**
 * Run comprehensive keyboard navigation test
 */
export async function runKeyboardTest() {
    const results = {
        timestamp: new Date().toISOString(),
        url: window.location.href,
        tests: {
            tabOrder: testTabOrder(),
            focusIndicators: testFocusIndicators(),
            keyboardTraps: detectKeyboardTraps(),
            skipLinks: testSkipLinks(),
            interactiveElements: testInteractiveElements(),
            keyboardShortcuts: testKeyboardShortcuts(),
            ariaStates: testAriaStates(),
            liveRegions: testLiveRegions(),
            scrollableRegions: testScrollableRegions(),
            dragAndDrop: testDragDrop()
        }
    };

    // Calculate overall score
    const totalTests = Object.keys(results.tests).length;
    const passedTests = Object.values(results.tests).filter(t => t.passed).length;
    results.overallScore = ((passedTests / totalTests) * 100).toFixed(1);

    // Count total issues
    results.totalIssues = Object.values(results.tests)
        .reduce((sum, test) => sum + (test.issues?.length || 0), 0);

    return results;
}

/**
 * Test ARIA state changes
 */
export function testAriaStates() {
    const expandedElements = document.querySelectorAll('[aria-expanded]');
    const selectedElements = document.querySelectorAll('[aria-selected]');
    const checkedElements = document.querySelectorAll('[aria-checked]');

    const issues = [];

    // Check if aria-expanded elements are interactive
    expandedElements.forEach(el => {
        if (!isInteractive(el)) {
            issues.push({
                element: getSelector(el),
                type: 'static-aria-expanded',
                message: `Invalid ARIA state: Element has "aria-expanded" but does not appear to be interactive. Only buttons, links, or custom controls should have expansion states. Ensure the element is focusable and has a click/key handler.`,
                severity: 'moderate'
            });
        }
    });

    return {
        elementsChecked: expandedElements.length + selectedElements.length + checkedElements.length,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Test Live Regions
 */
export function testLiveRegions() {
    const liveRegions = document.querySelectorAll('[aria-live]');
    const issues = [];

    liveRegions.forEach(el => {
        const role = el.getAttribute('role');
        if (role === 'alert' && el.getAttribute('aria-live') !== 'assertive') {
            // Alerts are implicitly assertive, but explicit mismatch is worth noting
        }

        // Check if live region is empty initially (common pattern, not necessarily an issue but good to know)
    });

    return {
        liveRegionsFound: liveRegions.length,
        issues,
        passed: true // Mostly informational for now
    };
}

/**
 * Test Scrollable Regions
 */
export function testScrollableRegions() {
    const allElements = document.querySelectorAll('*');
    const scrollable = [];
    const issues = [];

    allElements.forEach(el => {
        if (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) {
            const style = window.getComputedStyle(el);
            if (style.overflow !== 'hidden' && style.overflow !== 'visible') {
                scrollable.push(el);

                // Scrollable regions must be keyboard accessible
                if (el.tabIndex < 0 && el.tagName !== 'BODY' && el.tagName !== 'HTML') {
                    issues.push({
                        element: getSelector(el),
                        type: 'inaccessible-scrollable-region',
                        message: 'Inaccessible scrollable area: This region has overflow content but is not reachable by keyboard. Add tabindex="0" so keyboard users can scroll through the content using arrow keys.',
                        severity: 'serious'
                    });
                }
            }
        }
    });

    return {
        scrollableRegionsFound: scrollable.length,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Test Drag and Drop
 */
export function testDragDrop() {
    const draggable = document.querySelectorAll('[draggable="true"]');
    const issues = [];

    draggable.forEach(el => {
        // Check for keyboard alternative (usually aria-describedby pointing to instructions)
        const describedBy = el.getAttribute('aria-describedby');
        const role = el.getAttribute('role');

        if (!describedBy && role !== 'application') {
            issues.push({
                element: getSelector(el),
                type: 'draggable-no-keyboard-alt',
                message: 'Non-inclusive drag & drop: This element is draggable but may lack a keyboard-based alternative. Provide instructions (via aria-describedby) on how to move this item using the keyboard (e.g., "Press Space to pick up, arrows to move, Enter to drop").',
                severity: 'moderate'
            });
        }
    });

    return {
        draggableElements: draggable.length,
        issues,
        passed: issues.length === 0
    };
}

/**
 * Helper to check if element is interactive
 */
function isInteractive(el) {
    return el.tagName === 'BUTTON' ||
        el.tagName === 'A' ||
        el.tagName === 'INPUT' ||
        el.tagName === 'SELECT' ||
        el.tagName === 'TEXTAREA' ||
        el.hasAttribute('onclick') ||
        el.getAttribute('role') === 'button' ||
        el.getAttribute('role') === 'link' ||
        el.tabIndex >= 0;
}
