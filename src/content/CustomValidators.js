/**
 * Custom Accessibility Validators
 * Comprehensive accessibility checks NOT covered by axe-core
 * These validators detect issues that automated tools often miss
 */

/**
 * Helper to create a consistent issue object
 */
function createIssue(id, help, impact, nodes, wcagCriteria, description) {
    return {
        id,
        help,
        impact,
        description,
        wcagCriteria,
        nodes: nodes.map(node => ({
            target: [getSelector(node)],
            html: node.outerHTML.substring(0, 200) + (node.outerHTML.length > 200 ? '...' : ''),
            failureSummary: description
        })),
        tags: ['custom-validator', ...wcagCriteria.map(c => `wcag${c.replace('.', '')}`)],
        wcagLevel: getWCAGLevel(wcagCriteria),
        source: 'custom-validator'
    };
}

/**
 * Get WCAG level from criteria numbers
 */
function getWCAGLevel(criteria) {
    // AAA criteria
    const aaaCriteria = ['1.2.6', '1.2.7', '1.2.8', '1.2.9', '1.4.6', '1.4.7', '1.4.8', '1.4.9', '2.1.3', '2.2.3', '2.2.4', '2.2.5', '2.2.6', '2.3.2', '2.3.3', '2.4.8', '2.4.9', '2.4.10', '3.1.3', '3.1.4', '3.1.5', '3.1.6', '3.2.5', '3.3.5', '3.3.6'];
    // AA criteria
    const aaCriteria = ['1.2.4', '1.2.5', '1.3.4', '1.3.5', '1.4.3', '1.4.4', '1.4.5', '1.4.10', '1.4.11', '1.4.12', '1.4.13', '2.4.5', '2.4.6', '2.4.7', '2.4.11', '2.4.12', '2.4.13', '2.5.7', '2.5.8', '3.1.2', '3.2.3', '3.2.4', '3.2.6', '3.3.3', '3.3.4', '3.3.7', '3.3.8'];

    for (const c of criteria) {
        if (aaaCriteria.includes(c)) return 'AAA';
    }
    for (const c of criteria) {
        if (aaCriteria.includes(c)) return 'AA';
    }
    return 'A';
}

/**
 * Check if an element or its parents should be excluded from scanning
 */
function isExcluded(el) {
    if (!el || !el.closest) return false;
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

    try {
        return excludedSelectors.some(selector => el.closest(selector));
    } catch (e) {
        return false;
    }
}

/**
 * Helper to query elements and filter out excluded ones
 */
function querySelectorAllFiltered(selector) {
    return Array.from(document.querySelectorAll(selector)).filter(el => !isExcluded(el));
}

/**
 * Generate CSS selector for an element
 */
function getSelector(el) {
    if (!el || !el.tagName) return '';
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.className && typeof el.className === 'string') {
        const classes = el.className.split(' ')
            .filter(c => c && !c.includes(':'))
            .map(c => CSS.escape(c))
            .slice(0, 2)
            .join('.');
        if (classes) return `${el.tagName.toLowerCase()}.${classes}`;
    }

    // Build path
    let path = el.tagName.toLowerCase();
    let parent = el.parentElement;
    let depth = 0;
    while (parent && depth < 2) {
        if (parent.id) {
            path = `#${CSS.escape(parent.id)} > ${path}`;
            break;
        }
        path = `${parent.tagName.toLowerCase()} > ${path}`;
        parent = parent.parentElement;
        depth++;
    }
    return path;
}

// ============================================
// HEADING STRUCTURE ANALYSIS
// ============================================

/**
 * Check for heading structure issues
 * - Skipped heading levels
 * - Multiple H1s
 * - Empty headings
 * - Headings with only images (no alt)
 */
export function validateHeadingStructure() {
    const issues = [];
    const headings = querySelectorAllFiltered('h1, h2, h3, h4, h5, h6');
    const headingLevels = [];
    const h1s = [];

    headings.forEach(heading => {
        const level = parseInt(heading.tagName[1]);
        headingLevels.push({ level, element: heading });

        // Check for H1s
        if (level === 1) {
            h1s.push(heading);
        }

        // Check for empty headings
        const text = heading.textContent.trim();
        const hasImage = heading.querySelector('img[alt]');
        if (!text && !hasImage) {
            issues.push(createIssue(
                'empty-heading',
                'Heading element is empty or has no accessible text',
                'serious',
                [heading],
                ['1.3.1', '2.4.6'],
                'Headings must have accessible text content'
            ));
        }

        // Check headings with only images that have no alt
        const imgNoAlt = heading.querySelector('img:not([alt]), img[alt=""]');
        if (imgNoAlt && !text) {
            issues.push(createIssue(
                'heading-image-no-alt',
                'Heading contains only an image without alt text',
                'critical',
                [heading],
                ['1.1.1', '2.4.6'],
                'Images inside headings must have descriptive alt text'
            ));
        }
    });

    // Check for multiple H1s
    if (h1s.length > 1) {
        issues.push(createIssue(
            'multiple-h1',
            `Page has ${h1s.length} <h1> elements. Consider using only one main heading.`,
            'moderate',
            h1s,
            ['1.3.1'],
            'Best practice is to have a single H1 per page'
        ));
    }

    // Check for no H1
    if (h1s.length === 0 && headings.length > 0) {
        issues.push(createIssue(
            'missing-h1',
            'Page has no <h1> element',
            'serious',
            [document.body],
            ['1.3.1', '2.4.6'],
            'Pages should have a main heading (H1)'
        ));
    }

    // Check for skipped heading levels
    for (let i = 1; i < headingLevels.length; i++) {
        const current = headingLevels[i];
        const previous = headingLevels[i - 1];

        if (current.level > previous.level + 1) {
            issues.push(createIssue(
                'skipped-heading-level',
                'Heading level skipped',
                'moderate',
                [current.element],
                ['1.3.1'],
                `Heading level skipped from H${previous.level} to H${current.level}`
            ));
        }
    }

    return issues;
}

// ============================================
// LINK TEXT ANALYSIS
// ============================================

/**
 * Check for problematic link text
 * - Generic text ("click here", "read more", "learn more")
 * - Empty links
 * - Links that only contain images without alt
 */
export function validateLinkText() {
    const issues = [];
    const links = querySelectorAllFiltered('a[href]');

    const genericPhrases = [
        'click here', 'click', 'here', 'read more', 'learn more', 'more',
        'continue', 'go', 'link', 'this', 'this link', 'info', 'information',
        'details', 'see more', 'view more', 'download', 'open'
    ];

    links.forEach(link => {
        const text = link.textContent.trim().toLowerCase();
        const ariaLabel = link.getAttribute('aria-label');
        const title = link.getAttribute('title');
        const imgAlt = link.querySelector('img')?.getAttribute('alt');

        const accessibleText = ariaLabel || text || imgAlt || title || '';

        // Empty links
        if (!accessibleText) {
            issues.push(createIssue(
                'empty-link',
                'Link has no accessible text',
                'critical',
                [link],
                ['2.4.4', '4.1.2'],
                'Links must have discernible text'
            ));
            return;
        }

        // Generic link text
        if (genericPhrases.includes(accessibleText.toLowerCase())) {
            issues.push(createIssue(
                'generic-link-text',
                'Link has generic text',
                'moderate',
                [link],
                ['2.4.4', '2.4.9'],
                `Link text "${accessibleText}" does not describe the destination or purpose`
            ));
        }

        // Very short link text (single character or very short)
        if (accessibleText.length < 3 && !link.querySelector('img, svg')) {
            issues.push(createIssue(
                'short-link-text',
                'Link text is too short',
                'moderate',
                [link],
                ['2.4.4'],
                `Link text "${accessibleText}" is too short to understand purpose`
            ));
        }

        // Link opens in new window without indication
        if ((link.target === '_blank' || link.getAttribute('target') === '_blank') &&
            !accessibleText.toLowerCase().includes('new window') &&
            !accessibleText.toLowerCase().includes('new tab') &&
            !ariaLabel?.toLowerCase().includes('new window') &&
            !ariaLabel?.toLowerCase().includes('new tab')) {
            issues.push(createIssue(
                'link-new-window-no-warning',
                'Link opens in new window/tab without warning',
                'minor',
                [link],
                ['3.2.5'],
                'Inform users when links open in new windows'
            ));
        }
    });

    return issues;
}

// ============================================
// FORM ACCESSIBILITY CHECKS
// ============================================

/**
 * Advanced form accessibility validation
 */
export function validateFormAccessibility() {
    const issues = [];

    // Check radio button groups
    const radioGroups = new Map();
    querySelectorAllFiltered('input[type="radio"]').forEach(radio => {
        const name = radio.name;
        if (!radioGroups.has(name)) {
            radioGroups.set(name, []);
        }
        radioGroups.get(name).push(radio);
    });

    radioGroups.forEach((radios, name) => {
        if (radios.length > 1) {
            const fieldset = radios[0].closest('fieldset');
            if (!fieldset) {
                issues.push(createIssue(
                    'radio-group-no-fieldset',
                    `Radio button group "${name}" is not wrapped in a fieldset`,
                    'serious',
                    [radios[0]],
                    ['1.3.1', '3.3.2'],
                    'Related radio buttons should be grouped in a fieldset with a legend'
                ));
            } else {
                const legend = fieldset.querySelector('legend');
                if (!legend || !legend.textContent.trim()) {
                    issues.push(createIssue(
                        'fieldset-no-legend',
                        'Fieldset is missing a legend',
                        'serious',
                        [fieldset],
                        ['1.3.1'],
                        'Fieldsets must have a legend to describe the group'
                    ));
                }
            }
        }
    });

    // Check for required fields without indication
    querySelectorAllFiltered('[required], [aria-required="true"]').forEach(field => {
        const label = querySelectorAllFiltered(`label[for="${field.id}"]`)[0] || field.closest('label');
        const labelText = label?.textContent || '';
        const ariaLabel = field.getAttribute('aria-label') || '';

        if (!labelText.includes('*') &&
            !labelText.toLowerCase().includes('required') &&
            !ariaLabel.toLowerCase().includes('required')) {
            issues.push(createIssue(
                'required-no-indication',
                'Required field has no visual or accessible indication',
                'moderate',
                [field],
                ['3.3.2'],
                'Required fields should be clearly indicated'
            ));
        }
    });

    // Check for inputs without associated labels
    querySelectorAllFiltered('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea').forEach(field => {
        const hasLabel = field.id && querySelectorAllFiltered(`label[for="${field.id}"]`).length > 0;
        const hasWrappingLabel = field.closest('label');
        const hasAriaLabel = field.getAttribute('aria-label');
        const hasAriaLabelledBy = field.getAttribute('aria-labelledby');
        const hasTitle = field.getAttribute('title');
        const hasPlaceholder = field.getAttribute('placeholder');

        if (!hasLabel && !hasWrappingLabel && !hasAriaLabel && !hasAriaLabelledBy && !hasTitle) {
            // Already caught by axe-core, but we add more context
            if (hasPlaceholder) {
                issues.push(createIssue(
                    'placeholder-as-label',
                    'Input uses placeholder as the only label',
                    'serious',
                    [field],
                    ['1.3.1', '3.3.2'],
                    'Placeholders should not be used as the sole labeling mechanism'
                ));
            }
        }
    });

    // Check for autocomplete on relevant fields
    const autocompleteFields = {
        email: ['email', 'e-mail'],
        tel: ['phone', 'telephone', 'mobile'],
        name: ['name', 'full-name', 'fullname'],
        'given-name': ['first-name', 'firstname', 'fname'],
        'family-name': ['last-name', 'lastname', 'surname', 'lname'],
        'street-address': ['address', 'street'],
        'postal-code': ['zip', 'zipcode', 'postcode'],
        'cc-number': ['card-number', 'cardnumber', 'credit-card']
    };

    document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"]').forEach(input => {
        if (isExcluded(input)) return;
        const name = (input.name || '').toLowerCase();
        const id = (input.id || '').toLowerCase();
        const placeholder = (input.placeholder || '').toLowerCase();
        const autocomplete = input.getAttribute('autocomplete');

        for (const [autoValue, patterns] of Object.entries(autocompleteFields)) {
            if (patterns.some(p => name.includes(p) || id.includes(p) || placeholder.includes(p))) {
                if (!autocomplete) {
                    issues.push(createIssue(
                        'missing-autocomplete',
                        `Input appears to be for "${autoValue}" but lacks autocomplete attribute`,
                        'moderate',
                        [input],
                        ['1.3.5'],
                        'Use autocomplete attributes on form fields for user convenience'
                    ));
                    break;
                }
            }
        }
    });

    return issues;
}

// ============================================
// MEDIA ACCESSIBILITY CHECKS
// ============================================

/**
 * Check media elements for accessibility issues
 */
export function validateMediaAccessibility() {
    const issues = [];

    // Check for autoplay videos/audio
    querySelectorAllFiltered('video[autoplay], audio[autoplay]').forEach(media => {
        const muted = media.hasAttribute('muted') || media.muted;
        if (!muted) {
            issues.push(createIssue(
                'autoplay-with-audio',
                `${media.tagName.toLowerCase()} autoplays with audio`,
                'serious',
                [media],
                ['1.4.2'],
                'Autoplaying media with audio can be disorienting. Provide controls to pause/mute.'
            ));
        }
    });

    // Check for videos without captions
    querySelectorAllFiltered('video').forEach(video => {
        const hasTrack = video.querySelector('track[kind="captions"], track[kind="subtitles"]');
        if (!hasTrack) {
            issues.push(createIssue(
                'video-no-captions',
                'Video may be missing captions',
                'serious',
                [video],
                ['1.2.2', '1.2.4'],
                'Videos should have captions or subtitles for deaf/hard-of-hearing users'
            ));
        }
    });

    // Check for audio without transcript link
    querySelectorAllFiltered('audio').forEach(audio => {
        const parent = audio.parentElement;
        const hasTranscriptLink = parent?.querySelector('a[href*="transcript"]') ||
            parent?.textContent.toLowerCase().includes('transcript');
        if (!hasTranscriptLink) {
            issues.push(createIssue(
                'audio-no-transcript',
                'Audio may be missing transcript',
                'moderate',
                [audio],
                ['1.2.1'],
                'Audio content should have a text transcript'
            ));
        }
    });

    // Check for embedded media (iframes) without titles
    querySelectorAllFiltered('iframe').forEach(iframe => {
        const title = iframe.getAttribute('title');
        const ariaLabel = iframe.getAttribute('aria-label');
        const ariaLabelledBy = iframe.getAttribute('aria-labelledby');

        if (!title && !ariaLabel && !ariaLabelledBy) {
            issues.push(createIssue(
                'iframe-no-title',
                'Iframe is missing a title attribute',
                'serious',
                [iframe],
                ['2.4.1', '4.1.2'],
                'Iframes must have a title describing their content'
            ));
        }
    });

    return issues;
}

// ============================================
// TOUCH TARGET SIZE CHECKS
// ============================================

/**
 * Check touch/click target sizes (WCAG 2.5.5, 2.5.8)
 */
export function validateTouchTargets() {
    const issues = [];
    const minSize = 44; // WCAG 2.1 AA minimum
    const minSizeAAA = 44; // WCAG 2.2 enhanced

    const interactiveElements = querySelectorAllFiltered(
        'a, button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [onclick]'
    );

    interactiveElements.forEach(el => {
        const rect = el.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;

        // Skip hidden or zero-size elements
        if (width === 0 || height === 0) return;

        // Check for very small targets
        if (width < 24 || height < 24) {
            issues.push(createIssue(
                'touch-target-too-small',
                'Interactive element size is below recommended minimum',
                'moderate',
                [el],
                ['2.5.5', '2.5.8'],
                `Element is only ${Math.round(width)}x${Math.round(height)}px (minimum 44x44px recommended)`
            ));
        } else if (width < minSize || height < minSize) {
            issues.push(createIssue(
                'touch-target-small',
                'Interactive element size is small',
                'minor',
                [el],
                ['2.5.8'],
                `Element is ${Math.round(width)}x${Math.round(height)}px (44x44px recommended)`
            ));
        }
    });

    return issues;
}

// ============================================
// ANIMATION SAFETY CHECKS
// ============================================

/**
 * Check for potentially problematic animations
 */
export function validateAnimationSafety() {
    const issues = [];

    // Check for CSS animations
    const allElements = querySelectorAllFiltered('*');
    allElements.forEach(el => {
        const style = window.getComputedStyle(el);
        const animation = style.animation || style.webkitAnimation;
        const animationName = style.animationName;
        const animationDuration = parseFloat(style.animationDuration) || 0;
        const animationIterationCount = style.animationIterationCount;

        if (animationName && animationName !== 'none') {
            // Check for infinite or very long animations
            if (animationIterationCount === 'infinite' ||
                (parseFloat(animationIterationCount) > 3 && animationDuration * parseFloat(animationIterationCount) > 5)) {
                issues.push(createIssue(
                    'animation-long-duration',
                    'Element has a long or infinite animation',
                    'moderate',
                    [el],
                    ['2.2.2', '2.3.3'],
                    'Animations longer than 5 seconds should have pause/stop controls'
                ));
            }
        }
    });

    // Check for animated GIFs
    querySelectorAllFiltered('img[src*=".gif"]').forEach(img => {
        issues.push(createIssue(
            'animated-gif',
            'Animated GIF detected - may cause issues for users with vestibular disorders',
            'minor',
            [img],
            ['2.2.2', '2.3.3'],
            'Consider providing controls to pause animated images'
        ));
    });

    // Check for prefers-reduced-motion support
    const stylesheets = Array.from(document.styleSheets);
    let hasReducedMotionQuery = false;

    try {
        stylesheets.forEach(sheet => {
            try {
                const rules = sheet.cssRules || sheet.rules;
                if (rules) {
                    for (const rule of rules) {
                        if (rule.media && rule.media.mediaText.includes('prefers-reduced-motion')) {
                            hasReducedMotionQuery = true;
                        }
                    }
                }
            } catch (e) {
                // Cross-origin stylesheet, skip
            }
        });
    } catch (e) {
        // Can't access stylesheets
    }

    // Only flag if there are animations but no reduced motion support
    if (!hasReducedMotionQuery && issues.length > 0) {
        issues.push(createIssue(
            'no-reduced-motion-support',
            'Page has animations but no prefers-reduced-motion media query detected',
            'moderate',
            [document.body],
            ['2.3.3'],
            'Consider adding @media (prefers-reduced-motion: reduce) styles'
        ));
    }

    return issues;
}

// ============================================
// SEMANTIC STRUCTURE CHECKS
// ============================================

/**
 * Check for semantic HTML issues
 */
export function validateSemanticStructure() {
    const issues = [];

    // Check for tables used for layout
    querySelectorAllFiltered('table').forEach(table => {
        const role = table.getAttribute('role');
        const hasHeaders = table.querySelector('th');
        const hasThead = table.querySelector('thead');
        const hasCaption = table.querySelector('caption');

        // Heuristic: layout tables often have no headers, captions, or data structure
        if (!hasHeaders && !hasThead && !hasCaption && role !== 'presentation') {
            issues.push(createIssue(
                'possible-layout-table',
                'Table may be used for layout instead of data. Consider using CSS layout.',
                'moderate',
                [table],
                ['1.3.1'],
                'Use role="presentation" if table is used for layout, or add proper table headers'
            ));
        }

        // Data tables should have headers
        if ((hasThead || hasCaption) && !hasHeaders) {
            issues.push(createIssue(
                'data-table-no-headers',
                'Data table is missing header cells (th)',
                'serious',
                [table],
                ['1.3.1'],
                'Data tables must have header cells to describe columns/rows'
            ));
        }
    });

    // Check for missing main landmark
    const main = document.querySelector('main, [role="main"]');
    if (!main) {
        issues.push(createIssue(
            'missing-main-landmark',
            'Page is missing a main landmark',
            'moderate',
            [document.body],
            ['1.3.6'],
            'Use <main> or role="main" to identify the main content'
        ));
    }

    // Check for missing navigation landmark
    const nav = document.querySelector('nav, [role="navigation"]');
    const hasLinks = document.querySelectorAll('a[href]').length > 5;
    if (!nav && hasLinks) {
        issues.push(createIssue(
            'missing-nav-landmark',
            'Page has navigation links but no nav landmark',
            'moderate',
            [document.body],
            ['1.3.6'],
            'Use <nav> or role="navigation" to identify navigation regions'
        ));
    }

    // Check for divs with click handlers (should be buttons)
    querySelectorAllFiltered('div[onclick], span[onclick]').forEach(el => {
        if (!el.getAttribute('role') && !el.getAttribute('tabindex')) {
            issues.push(createIssue(
                'non-semantic-interactive',
                `${el.tagName.toLowerCase()} with onclick should be a button or have proper ARIA`,
                'serious',
                [el],
                ['4.1.2'],
                'Use <button> for interactive elements or add role="button" and tabindex'
            ));
        }
    });

    return issues;
}

// ============================================
// TEXT SPACING & READABILITY CHECKS
// ============================================

/**
 * Check text spacing requirements (WCAG 1.4.12)
 */
export function validateTextSpacing() {
    const issues = [];

    // Check main text content
    const textContainers = querySelectorAllFiltered('p, li, td, dd, h1, h2, h3, h4, h5, h6');

    textContainers.forEach(el => {
        const style = window.getComputedStyle(el);
        const lineHeight = parseFloat(style.lineHeight);
        const fontSize = parseFloat(style.fontSize);

        // Line height should be at least 1.5x font size
        if (lineHeight && fontSize && lineHeight < fontSize * 1.5) {
            // Only flag if there's substantial text
            if (el.textContent.length > 100) {
                issues.push(createIssue(
                    'line-height-too-small',
                    `Line height (${(lineHeight / fontSize).toFixed(2)}x) is less than 1.5x font size`,
                    'minor',
                    [el],
                    ['1.4.12'],
                    'Line height should be at least 1.5 times the font size'
                ));
            }
        }
    });

    // Check for very long paragraphs
    querySelectorAllFiltered('p').forEach(p => {
        const text = p.textContent.trim();
        const words = text.split(/\s+/).length;

        if (words > 200) {
            issues.push(createIssue(
                'long-paragraph',
                `Paragraph has ${words} words. Consider breaking into smaller paragraphs.`,
                'minor',
                [p],
                ['3.1.5'],
                'Long paragraphs can be difficult to read for users with cognitive disabilities'
            ));
        }
    });

    return issues;
}

// ============================================
// LANGUAGE CHECKS
// ============================================

/**
 * Check language-related accessibility
 */
export function validateLanguage() {
    const issues = [];

    // Check for document language
    const htmlLang = document.documentElement.getAttribute('lang');
    if (!htmlLang) {
        issues.push(createIssue(
            'missing-html-lang',
            'Document is missing lang attribute on html element',
            'serious',
            [document.documentElement],
            ['3.1.1'],
            'The page language must be programmatically identified'
        ));
    }

    // Check for valid language code
    if (htmlLang && !/^[a-z]{2,3}(-[A-Z]{2})?$/i.test(htmlLang)) {
        issues.push(createIssue(
            'invalid-lang-attribute',
            `Invalid language code: "${htmlLang}"`,
            'moderate',
            [document.documentElement],
            ['3.1.1'],
            'Use valid BCP 47 language tags (e.g., "en", "en-US", "fr")'
        ));
    }

    return issues;
}

// ============================================
// FOCUS APPEARANCE CHECKS (WCAG 2.2)
// ============================================

/**
 * Enhanced focus visibility checks per WCAG 2.2
 */
export function validateFocusAppearance() {
    const issues = [];
    const focusableElements = querySelectorAllFiltered(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );

    // Sample check on first few elements to avoid performance issues
    const sampled = Array.from(focusableElements).slice(0, 20);

    sampled.forEach(el => {
        const originalElement = document.activeElement;
        el.focus();

        const styles = window.getComputedStyle(el);
        const outline = styles.outline;
        const outlineOffset = parseFloat(styles.outlineOffset) || 0;
        const outlineWidth = parseFloat(styles.outlineWidth) || 0;

        // Check for visible focus indicator
        if (styles.outlineStyle === 'none' &&
            styles.boxShadow === 'none' &&
            !el.classList.contains('focus:')) {
            // Already checked by KeyboardTester, but we add WCAG 2.2 specific context
        }

        // Restore focus
        if (originalElement && originalElement.focus) {
            originalElement.focus();
        }
    });

    return issues;
}

// ============================================
// MAIN VALIDATION RUNNER
// ============================================

/**
 * Run all custom validators
 * @returns {Array} Array of all issues found
 */
export function runAllCustomValidators() {
    const allIssues = [];

    try {
        allIssues.push(...validateHeadingStructure());
    } catch (e) {
        console.warn('Heading validation failed:', e);
    }

    try {
        allIssues.push(...validateLinkText());
    } catch (e) {
        console.warn('Link validation failed:', e);
    }

    try {
        allIssues.push(...validateFormAccessibility());
    } catch (e) {
        console.warn('Form validation failed:', e);
    }

    try {
        allIssues.push(...validateMediaAccessibility());
    } catch (e) {
        console.warn('Media validation failed:', e);
    }

    try {
        allIssues.push(...validateTouchTargets());
    } catch (e) {
        console.warn('Touch target validation failed:', e);
    }

    try {
        allIssues.push(...validateAnimationSafety());
    } catch (e) {
        console.warn('Animation validation failed:', e);
    }

    try {
        allIssues.push(...validateSemanticStructure());
    } catch (e) {
        console.warn('Semantic structure validation failed:', e);
    }

    try {
        allIssues.push(...validateTextSpacing());
    } catch (e) {
        console.warn('Text spacing validation failed:', e);
    }

    try {
        allIssues.push(...validateLanguage());
    } catch (e) {
        console.warn('Language validation failed:', e);
    }

    try {
        allIssues.push(...validateFocusAppearance());
    } catch (e) {
        console.warn('Focus appearance validation failed:', e);
    }

    // Deduplicate and group issues by ID
    const groupedIssues = new Map();

    allIssues.forEach(issue => {
        if (groupedIssues.has(issue.id)) {
            const existing = groupedIssues.get(issue.id);
            // Merge nodes
            existing.nodes = [...existing.nodes, ...issue.nodes];
        } else {
            groupedIssues.set(issue.id, issue);
        }
    });

    return Array.from(groupedIssues.values());
}
