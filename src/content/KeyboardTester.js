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
                message: `Positive tabindex (${tabIndex}) can cause unexpected tab order`,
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
 * Test focus indicators visibility
 */
export function testFocusIndicators() {
    const focusableElements = getFocusableElements();
    const issues = [];
    let testedCount = 0;

    focusableElements.forEach(el => {
        // Temporarily focus element to test
        const originalFocus = document.activeElement;
        el.focus();

        const styles = window.getComputedStyle(el);
        const outlineWidth = styles.outlineWidth;
        const outlineStyle = styles.outlineStyle;
        const outlineColor = styles.outlineColor;
        const boxShadow = styles.boxShadow;

        // Check if there's a visible focus indicator
        const hasOutline = outlineStyle !== 'none' && outlineWidth !== '0px';
        const hasBoxShadow = boxShadow !== 'none';
        const hasBorder = styles.borderWidth !== '0px';

        if (!hasOutline && !hasBoxShadow && !hasBorder) {
            issues.push({
                element: getElementInfo(el),
                type: 'no-focus-indicator',
                message: 'Element has no visible focus indicator',
                severity: 'serious',
                selector: getSelector(el)
            });
        }

        // Restore original focus
        if (originalFocus) {
            originalFocus.focus();
        }

        testedCount++;
    });

    return {
        testedElements: testedCount,
        issues,
        passed: issues.length === 0,
        passRate: ((testedCount - issues.length) / testedCount * 100).toFixed(1)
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
                    message: 'Modal may trap keyboard focus without escape mechanism',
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
                message: `Skip link target "${targetId}" not found`,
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
                    message: 'Skip link target is not focusable',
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
                message: `Element with role="${role}" is not keyboard accessible`,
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
                message: `Interactive element has inline click handler but no keyboard handler`,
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
                message: 'Element has aria-expanded but is not interactive',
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
                        message: 'Scrollable region is not keyboard accessible (needs tabindex="0")',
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
                message: 'Draggable element may lack keyboard alternative instructions',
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
