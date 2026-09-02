/**
 * Custom Accessibility Validators
 *
 * Checks that axe-core does not cover. Two rules govern everything here:
 *
 * 1. Non-destructive. A validator may read the DOM and computed styles. It may
 *    never focus, click, scroll or mutate anything. (validateFocusAppearance()
 *    used to call el.focus() on 20 live elements and return no findings at all.)
 *
 * 2. Honest tiers. `tier: 'wcag'` means a real success criterion is failing.
 *    `tier: 'advisory'` means it is a recommendation with no criterion behind
 *    it. `needsReview: true` means the check is heuristic and a human has to
 *    confirm it. Reporting an opinion as a WCAG failure sends teams to the
 *    wrong remediation, so the tiers are load-bearing.
 */

import {
    getSelector,
    isExcluded,
    queryFiltered,
    isVisible,
    getAccessibleName,
    isKeyboardFocusable,
    truncate,
} from '../utils/dom.js';

/**
 * Success criteria by conformance level (WCAG 2.2).
 *
 * Anything not listed is Level A. Getting this wrong leaks findings across
 * levels: 2.5.5 Target Size (Enhanced) was absent, so it defaulted to Level A
 * and an AAA finding appeared in every Level AA scan.
 */
const AAA_CRITERIA = new Set([
    '1.2.6', '1.2.7', '1.2.8', '1.2.9',
    '1.4.6', '1.4.7', '1.4.8', '1.4.9',
    '2.1.3',
    '2.2.3', '2.2.4', '2.2.5', '2.2.6',
    '2.3.2', '2.3.3',
    '2.4.8', '2.4.9', '2.4.10', '2.4.12', '2.4.13',
    '2.5.5', '2.5.6',
    '3.1.3', '3.1.4', '3.1.5', '3.1.6',
    '3.2.5',
    '3.3.5', '3.3.6', '3.3.9',
]);

const AA_CRITERIA = new Set([
    '1.2.4', '1.2.5',
    '1.3.4', '1.3.5',
    '1.4.3', '1.4.4', '1.4.5', '1.4.10', '1.4.11', '1.4.12', '1.4.13',
    '2.4.5', '2.4.6', '2.4.7', '2.4.11',
    '2.5.7', '2.5.8',
    '3.1.2',
    '3.2.3', '3.2.4', '3.2.6',
    '3.3.3', '3.3.4', '3.3.7', '3.3.8',
]);

/** Exported so the level mapping can be tested against the criteria in use. */
export const CRITERION_LEVELS = { AAA: AAA_CRITERIA, AA: AA_CRITERIA };

/**
 * Conformance level implied by a set of criteria — the highest (least strict
 * to satisfy) level any of them belongs to.
 * @param {string[]} criteria
 * @returns {'A'|'AA'|'AAA'|null}
 */
export function getWCAGLevel(criteria) {
    if (!criteria || criteria.length === 0) return null;
    if (criteria.some((c) => AAA_CRITERIA.has(c))) return 'AAA';
    if (criteria.some((c) => AA_CRITERIA.has(c))) return 'AA';
    return 'A';
}

/**
 * Build an issue in the shape the rest of the app expects (axe-core's).
 *
 * `nodes` may be plain elements, or `[element, detail]` pairs where `detail`
 * is a per-element message. Per-element data belongs on the node, not in the
 * rule text: when runAllCustomValidators() merges same-id issues it keeps the
 * first one's `help`/`description`, which is why every one of forty
 * touch-target nodes used to read "Element is 20x20px".
 *
 * @param {Object} spec
 * @param {string} spec.id
 * @param {string} spec.help - Generic rule text. No per-element numbers.
 * @param {string} spec.impact - critical | serious | moderate | minor
 * @param {Array<Element|[Element,string]>} spec.nodes
 * @param {string[]} [spec.criteria] - Success criteria, when tier is 'wcag'
 * @param {string} spec.description
 * @param {'wcag'|'advisory'} [spec.tier='wcag']
 * @param {boolean} [spec.needsReview=false]
 * @param {string} [spec.helpUrl]
 */
function createIssue({
    id,
    help,
    impact,
    nodes,
    criteria = [],
    description,
    tier = 'wcag',
    needsReview = false,
    helpUrl,
}) {
    const criterionTags = tier === 'wcag'
        // '2.5.8' -> 'wcag258'. String.replace only swaps the FIRST match, so
        // the old `c.replace('.', '')` produced the malformed tag 'wcag25.8'.
        ? criteria.map((c) => `wcag${c.replaceAll('.', '')}`)
        : [];

    return {
        id,
        help,
        impact,
        description,
        wcagCriteria: criteria,
        tier,
        needsReview,
        resultType: needsReview ? 'incomplete' : 'violation',
        helpUrl: helpUrl || RULE_DOCS[id] || null,
        nodes: nodes.map((entry) => {
            const [el, detail] = Array.isArray(entry) ? entry : [entry, null];
            return {
                target: [getSelector(el)],
                html: truncate(el.outerHTML, 200),
                // Per-element detail when there is one, else the rule text.
                failureSummary: detail || description,
            };
        }),
        tags: ['custom-validator', tier === 'advisory' ? 'best-practice' : 'wcag', ...criterionTags],
        wcagLevel: tier === 'wcag' ? getWCAGLevel(criteria) : null,
        source: 'custom-validator',
    };
}

/** Documentation targets so every finding has a working "Learn more" link. */
const RULE_DOCS = {
    'empty-heading': 'https://www.w3.org/WAI/tutorials/page-structure/headings/',
    'heading-image-no-alt': 'https://www.w3.org/WAI/tutorials/images/',
    'skipped-heading-level': 'https://www.w3.org/WAI/tutorials/page-structure/headings/',
    'multiple-h1': 'https://www.w3.org/WAI/tutorials/page-structure/headings/',
    'missing-h1': 'https://www.w3.org/WAI/tutorials/page-structure/headings/',
    'empty-link': 'https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html',
    'generic-link-text': 'https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html',
    'short-link-text': 'https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html',
    'link-new-window-no-warning': 'https://www.w3.org/WAI/WCAG22/Understanding/change-on-request.html',
    'radio-group-no-fieldset': 'https://www.w3.org/WAI/tutorials/forms/grouping/',
    'fieldset-no-legend': 'https://www.w3.org/WAI/tutorials/forms/grouping/',
    'required-no-indication': 'https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html',
    'placeholder-as-label': 'https://www.w3.org/WAI/tutorials/forms/labels/',
    'missing-autocomplete': 'https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html',
    'autoplay-with-audio': 'https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html',
    'video-no-captions': 'https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html',
    'audio-no-transcript': 'https://www.w3.org/WAI/WCAG22/Understanding/audio-only-and-video-only-prerecorded.html',
    'iframe-no-title': 'https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html',
    'touch-target-too-small': 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
    'touch-target-small': 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html',
    'animation-long-duration': 'https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html',
    'animated-gif': 'https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html',
    'no-reduced-motion-support': 'https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html',
    'possible-layout-table': 'https://www.w3.org/WAI/tutorials/tables/',
    'data-table-no-headers': 'https://www.w3.org/WAI/tutorials/tables/',
    'missing-main-landmark': 'https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/',
    'missing-nav-landmark': 'https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/',
    'non-semantic-interactive': 'https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html',
    'line-height-too-small': 'https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html',
    'long-paragraph': 'https://www.w3.org/WAI/WCAG22/Understanding/reading-level.html',
    'missing-html-lang': 'https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html',
    'invalid-lang-attribute': 'https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html',
};

/** Only consider elements that are actually rendered. */
function queryVisible(selector, root = document) {
    return queryFiltered(selector, root).filter(isVisible);
}

// ============================================
// HEADING STRUCTURE
// ============================================

/**
 * Heading structure: empty headings, skipped levels, h1 usage.
 *
 * Only rendered headings are considered. Scanning hidden headings reported
 * collapsed accordions, closed menus and visually-hidden section titles as
 * empty or out of sequence — a large false-positive source on real sites.
 */
export function validateHeadingStructure() {
    const issues = [];
    // role="heading" counts too; a div with that role is a heading to AT.
    const headings = queryVisible('h1, h2, h3, h4, h5, h6, [role="heading"]');

    const levels = [];
    const h1s = [];
    const empty = [];
    const imageOnly = [];

    headings.forEach((heading) => {
        const tagLevel = /^H[1-6]$/.test(heading.tagName)
            ? parseInt(heading.tagName[1], 10)
            : parseInt(heading.getAttribute('aria-level') || '2', 10);
        levels.push({ level: tagLevel, element: heading });
        if (tagLevel === 1) h1s.push(heading);

        // The accessible name covers aria-label, aria-labelledby and nested
        // image alt text — all of which the previous textContent-only check
        // treated as "empty".
        const name = getAccessibleName(heading);
        if (!name) {
            const imgWithoutName = heading.querySelector('img:not([alt]), img[alt=""]');
            if (imgWithoutName && !heading.textContent.trim()) {
                imageOnly.push([heading, 'Heading contains only an image with no alt text.']);
            } else {
                empty.push(heading);
            }
        }
    });

    if (empty.length) {
        issues.push(createIssue({
            id: 'empty-heading',
            help: 'Heading has no accessible text',
            impact: 'serious',
            nodes: empty,
            criteria: ['1.3.1'],
            description: 'A heading with no accessible name gives screen-reader users an empty entry in the page outline.',
        }));
    }

    if (imageOnly.length) {
        issues.push(createIssue({
            id: 'heading-image-no-alt',
            help: 'Heading contains only an image without alt text',
            impact: 'critical',
            nodes: imageOnly,
            criteria: ['1.1.1'],
            description: 'An image used as a heading must carry the heading text in its alt attribute.',
        }));
    }

    if (h1s.length > 1) {
        // Not a WCAG failure: HTML5 sectioning permits multiple h1 elements.
        // Previously reported against 1.3.1, which it does not violate.
        issues.push(createIssue({
            id: 'multiple-h1',
            help: 'Page has more than one top-level heading',
            impact: 'minor',
            nodes: h1s.map((h) => [h, `One of ${h1s.length} <h1> elements on this page.`]),
            description: 'A single h1 usually makes the page outline clearer, though HTML5 sectioning permits more than one. Confirm the outline reads correctly before changing anything.',
            tier: 'advisory',
            needsReview: true,
        }));
    }

    if (h1s.length === 0 && headings.length > 0) {
        issues.push(createIssue({
            id: 'missing-h1',
            help: 'Page has headings but no top-level heading',
            impact: 'moderate',
            nodes: [document.body],
            criteria: ['1.3.1'],
            description: 'The page has a heading structure with no h1, so the outline has no root.',
        }));
    }

    const skipped = [];
    for (let i = 1; i < levels.length; i++) {
        const current = levels[i];
        const previous = levels[i - 1];
        if (current.level > previous.level + 1) {
            skipped.push([
                current.element,
                `Level jumps from H${previous.level} to H${current.level}.`,
            ]);
        }
    }
    if (skipped.length) {
        issues.push(createIssue({
            id: 'skipped-heading-level',
            help: 'Heading level is skipped',
            impact: 'moderate',
            nodes: skipped,
            criteria: ['1.3.1'],
            description: 'Skipping a heading level leaves a gap in the outline screen-reader users navigate by.',
        }));
    }

    return issues;
}

// ============================================
// LINK TEXT
// ============================================

const GENERIC_LINK_PHRASES = new Set([
    'click here', 'click', 'here', 'read more', 'learn more', 'more',
    'continue', 'go', 'link', 'this', 'this link', 'see more', 'view more',
]);

/**
 * Link purpose. Accessible names are computed properly here — the previous
 * `ariaLabel || text || imgAlt || title` chain omitted aria-labelledby, which
 * outranks all of them, so any icon link named that way was reported as a
 * critical empty link.
 */
export function validateLinkText() {
    const issues = [];
    const links = queryVisible('a[href]');

    const empty = [];
    const generic = [];
    const short = [];
    const newWindow = [];

    links.forEach((link) => {
        const name = getAccessibleName(link).trim();

        if (!name) {
            empty.push(link);
            return;
        }

        const lower = name.toLowerCase();

        if (GENERIC_LINK_PHRASES.has(lower)) {
            generic.push([link, `Link text is "${name}", which does not describe the destination.`]);
        } else if (name.length < 3 && !link.querySelector('img, svg')) {
            // Advisory: pagination controls, breadcrumb chevrons and footnote
            // markers are legitimately short, and their purpose is clear from
            // context — which 2.4.4 explicitly allows.
            short.push([link, `Link text is "${name}". Confirm the purpose is clear from surrounding context.`]);
        }

        if (link.target === '_blank') {
            const described = link.getAttribute('aria-describedby');
            const announcesTarget = /new (window|tab)/i.test(name) ||
                (described && /new (window|tab)/i.test(document.getElementById(described)?.textContent || ''));
            // Many sites signal this with an icon, which cannot be detected
            // reliably — so this is advisory and flagged for review rather
            // than reported as a failure of 3.2.5 (which is Level AAA).
            if (!announcesTarget) {
                newWindow.push([link, `"${truncate(name, 60)}" opens in a new tab with no announced indication.`]);
            }
        }
    });

    if (empty.length) {
        issues.push(createIssue({
            id: 'empty-link',
            help: 'Link has no accessible text',
            impact: 'critical',
            nodes: empty,
            criteria: ['2.4.4', '4.1.2'],
            description: 'A link with no accessible name is announced only as "link", giving no indication of where it goes.',
        }));
    }
    if (generic.length) {
        issues.push(createIssue({
            id: 'generic-link-text',
            help: 'Link text does not describe its destination',
            impact: 'moderate',
            nodes: generic,
            criteria: ['2.4.4'],
            description: 'Screen-reader users often navigate by pulling up a list of links out of context, where generic text conveys nothing.',
        }));
    }
    if (short.length) {
        issues.push(createIssue({
            id: 'short-link-text',
            help: 'Link text is very short',
            impact: 'minor',
            nodes: short,
            description: 'Very short link text can be unclear out of context. Legitimate for pagination and breadcrumbs.',
            tier: 'advisory',
            needsReview: true,
        }));
    }
    if (newWindow.length) {
        issues.push(createIssue({
            id: 'link-new-window-no-warning',
            help: 'Link opens in a new tab without an announced indication',
            impact: 'minor',
            nodes: newWindow,
            description: 'Consider announcing the new tab in the accessible name or via aria-describedby. An icon alone is not announced.',
            tier: 'advisory',
            needsReview: true,
        }));
    }

    return issues;
}

// ============================================
// FORMS
// ============================================

export function validateFormAccessibility() {
    const issues = [];

    // --- Radio groups ---
    const radioGroups = new Map();
    queryVisible('input[type="radio"]').forEach((radio) => {
        const name = radio.name || '(unnamed)';
        if (!radioGroups.has(name)) radioGroups.set(name, []);
        radioGroups.get(name).push(radio);
    });

    const ungrouped = [];
    const noLegend = [];
    radioGroups.forEach((radios, name) => {
        if (radios.length < 2) return;
        const fieldset = radios[0].closest('fieldset');
        const group = radios[0].closest('[role="radiogroup"], [role="group"]');
        if (!fieldset && !group) {
            ungrouped.push([radios[0], `Radio group "${name}" (${radios.length} options) is not grouped.`]);
            return;
        }
        if (fieldset && !getAccessibleName(fieldset)) {
            noLegend.push([fieldset, `Fieldset for radio group "${name}" has no legend.`]);
        }
    });

    if (ungrouped.length) {
        issues.push(createIssue({
            id: 'radio-group-no-fieldset',
            help: 'Radio group is not wrapped in a fieldset or radiogroup',
            impact: 'serious',
            nodes: ungrouped,
            criteria: ['1.3.1'],
            description: 'Without a group, screen-reader users hear each option with no shared question.',
        }));
    }
    if (noLegend.length) {
        issues.push(createIssue({
            id: 'fieldset-no-legend',
            help: 'Fieldset has no legend',
            impact: 'serious',
            nodes: noLegend,
            criteria: ['1.3.1'],
            description: 'A fieldset gets its accessible name from its legend; without one, the grouping conveys nothing.',
        }));
    }

    // --- Required fields ---
    const unmarkedRequired = [];
    queryVisible('[required], [aria-required="true"]').forEach((field) => {
        const name = getAccessibleName(field);
        const described = field.getAttribute('aria-describedby');
        const describedText = described
            ? described.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ')
            : '';
        const haystack = `${name} ${describedText}`.toLowerCase();
        // aria-required / the required attribute are themselves announced by
        // screen readers, so this is only about a *visible* indication.
        if (!haystack.includes('*') && !haystack.includes('required')) {
            unmarkedRequired.push([field, `Required field "${truncate(name, 40) || '(unnamed)'}" has no visible required marker.`]);
        }
    });
    if (unmarkedRequired.length) {
        issues.push(createIssue({
            id: 'required-no-indication',
            help: 'Required field has no visible indication that it is required',
            impact: 'moderate',
            nodes: unmarkedRequired,
            criteria: ['3.3.2'],
            description: 'Sighted users who are not using a screen reader need a visible marker before submitting.',
        }));
    }

    // --- Placeholder used as the only label ---
    const placeholderOnly = [];
    queryVisible(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea'
    ).forEach((field) => {
        const hasRealLabel =
            (field.labels && field.labels.length > 0) ||
            field.closest('label') !== null ||
            field.getAttribute('aria-label') ||
            field.getAttribute('aria-labelledby');
        if (!hasRealLabel && field.getAttribute('placeholder')) {
            placeholderOnly.push([field, `Only label is the placeholder "${field.getAttribute('placeholder')}".`]);
        }
    });
    if (placeholderOnly.length) {
        issues.push(createIssue({
            id: 'placeholder-as-label',
            help: 'Input uses its placeholder as the only label',
            impact: 'serious',
            nodes: placeholderOnly,
            criteria: ['1.3.1', '3.3.2'],
            description: 'Placeholder text disappears as soon as the user types, leaving no label to refer back to.',
        }));
    }

    // --- Autocomplete on identity fields ---
    const AUTOCOMPLETE_HINTS = {
        email: ['email', 'e-mail'],
        tel: ['phone', 'telephone', 'mobile'],
        name: ['fullname', 'full-name'],
        'given-name': ['first-name', 'firstname', 'fname'],
        'family-name': ['last-name', 'lastname', 'surname', 'lname'],
        'street-address': ['address', 'street'],
        'postal-code': ['zip', 'zipcode', 'postcode'],
        'cc-number': ['card-number', 'cardnumber', 'credit-card'],
    };
    const missingAutocomplete = [];
    queryVisible('input[type="text"], input[type="email"], input[type="tel"]').forEach((input) => {
        if (input.getAttribute('autocomplete')) return;
        const haystack = [input.name, input.id, input.placeholder, getAccessibleName(input)]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        for (const [value, patterns] of Object.entries(AUTOCOMPLETE_HINTS)) {
            if (patterns.some((p) => haystack.includes(p))) {
                missingAutocomplete.push([input, `Looks like a "${value}" field; add autocomplete="${value}".`]);
                break;
            }
        }
    });
    if (missingAutocomplete.length) {
        issues.push(createIssue({
            id: 'missing-autocomplete',
            help: 'Identity field is missing an autocomplete attribute',
            impact: 'moderate',
            nodes: missingAutocomplete,
            criteria: ['1.3.5'],
            description: 'autocomplete lets assistive technology and password managers fill fields, which matters for users with motor or memory impairments.',
            needsReview: true,
        }));
    }

    return issues;
}

// ============================================
// MEDIA
// ============================================

export function validateMediaAccessibility() {
    const issues = [];

    const autoplaying = [];
    queryFiltered('video[autoplay], audio[autoplay]').forEach((media) => {
        if (!media.hasAttribute('muted') && !media.muted) {
            autoplaying.push([media, `<${media.tagName.toLowerCase()}> autoplays unmuted.`]);
        }
    });
    if (autoplaying.length) {
        issues.push(createIssue({
            id: 'autoplay-with-audio',
            help: 'Media autoplays with sound',
            impact: 'serious',
            nodes: autoplaying,
            criteria: ['1.4.2'],
            description: 'Audio that starts on its own masks screen-reader speech. Provide a way to pause or mute it, or do not autoplay.',
        }));
    }

    const noCaptions = [];
    queryFiltered('video').forEach((video) => {
        if (!video.querySelector('track[kind="captions"], track[kind="subtitles"]')) {
            noCaptions.push([video, 'No <track kind="captions"> found. Captions may be burned in or supplied by the player.']);
        }
    });
    if (noCaptions.length) {
        issues.push(createIssue({
            id: 'video-no-captions',
            help: 'Video has no caption track',
            impact: 'serious',
            nodes: noCaptions,
            criteria: ['1.2.2'],
            description: 'No caption track is declared in the markup. Confirm captions are not supplied by the player or burned into the video before treating this as a failure.',
            needsReview: true,
        }));
    }

    const noTranscript = [];
    queryFiltered('audio').forEach((audio) => {
        const scope = audio.closest('figure, section, article, div') || audio.parentElement;
        const hasTranscript =
            scope?.querySelector('a[href*="transcript" i], [id*="transcript" i]') ||
            /transcript/i.test(scope?.textContent || '');
        if (!hasTranscript) noTranscript.push([audio, 'No transcript link or text found nearby.']);
    });
    if (noTranscript.length) {
        issues.push(createIssue({
            id: 'audio-no-transcript',
            help: 'Audio may have no transcript',
            impact: 'moderate',
            nodes: noTranscript,
            criteria: ['1.2.1'],
            description: 'No transcript was found near this audio. A transcript may exist elsewhere on the page.',
            needsReview: true,
        }));
    }

    const unnamedFrames = [];
    queryFiltered('iframe').forEach((iframe) => {
        // A presentational iframe hidden from AT does not need a name.
        if (iframe.getAttribute('aria-hidden') === 'true') return;
        if (!getAccessibleName(iframe)) unnamedFrames.push(iframe);
    });
    if (unnamedFrames.length) {
        issues.push(createIssue({
            id: 'iframe-no-title',
            help: 'Iframe has no accessible name',
            impact: 'serious',
            nodes: unnamedFrames,
            criteria: ['4.1.2'],
            description: 'Screen-reader users navigating by frame hear only "frame" with no indication of its content.',
        }));
    }

    return issues;
}

// ============================================
// TOUCH TARGETS
// ============================================

const MIN_TARGET = 24;   // 2.5.8 Target Size (Minimum), AA
const IDEAL_TARGET = 44; // 2.5.5 Target Size (Enhanced), AAA

/**
 * True when the target is not a pointer target at all.
 *
 * A 1x1 clipped element is the visually-hidden idiom — a skip link that only
 * becomes visible on focus. Reporting it as an undersized touch target is
 * always wrong.
 */
function isNotAPointerTarget(el, rect) {
    if (rect.width <= 4 || rect.height <= 4) return true;
    const style = window.getComputedStyle(el);
    if (style.clipPath && style.clipPath !== 'none' && rect.width < MIN_TARGET) return true;
    return false;
}

/**
 * The "inline" exception: the target sits in a sentence or block of text, where
 * its height is constrained by the surrounding line-height.
 *
 * 2.5.8 exempts these explicitly. Without the exception, every inline link in
 * body copy is reported.
 */
function isInlineInText(el) {
    const style = window.getComputedStyle(el);
    if (style.display !== 'inline') return false;

    const block = el.parentElement;
    if (!block) return false;

    // There must be text around the target that is not part of it.
    const ownText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const parentText = (block.textContent || '').replace(/\s+/g, ' ').trim();
    const surroundingText = parentText.replace(ownText, '').trim();

    // A run of prose around the link, not just a separator or a sibling label.
    return surroundingText.length >= 15;
}

/**
 * The "user agent control" exception: size is determined by the browser and
 * not modified by the author.
 *
 * Native radio buttons and checkboxes are about 13x13px in every browser at
 * default styling, so flagging them reports the browser, not the page.
 */
function isUserAgentSized(el) {
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (el.tagName !== 'INPUT' || (type !== 'radio' && type !== 'checkbox')) return false;
    const style = window.getComputedStyle(el);
    // Author-set dimensions mean the size is no longer the UA's decision.
    const authored = ['width', 'height', 'padding', 'transform', 'appearance']
        .some((prop) => el.style[prop]);
    if (authored) return false;
    return style.appearance === 'auto' || style.appearance === '' || style.webkitAppearance === 'auto';
}

/**
 * The "spacing" exception: an undersized target passes when a 24px-diameter
 * circle centred on it does not overlap the circle of any other target.
 *
 * This is the exception that makes the difference between a useful check and a
 * noisy one — a lone small button with clear space around it conforms to 2.5.8,
 * while two small buttons crammed together do not. Omitting it reported every
 * short nav link and every icon button on a normal page.
 *
 * @param {DOMRect} rect - The undersized target
 * @param {DOMRect[]} others - Every other target's rect
 */
function passesSpacingException(rect, others) {
    // Coordinates default to 0: a partial rect must not produce NaN, which
    // would silently make every comparison false and grant the exception.
    const cx = (rect.left ?? 0) + rect.width / 2;
    const cy = (rect.top ?? 0) + rect.height / 2;

    for (const other of others) {
        if (other === rect) continue;
        const ox = (other.left ?? 0) + other.width / 2;
        const oy = (other.top ?? 0) + other.height / 2;
        // Two 24px-diameter circles overlap when their centres are closer than 24px.
        if (Math.hypot(cx - ox, cy - oy) < MIN_TARGET) return false;
    }
    return true;
}

export function validateTouchTargets() {
    const issues = [];
    const belowMinimum = [];
    const belowIdeal = [];

    const targets = queryVisible(
        'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="radio"]'
    );

    // Measure once: getBoundingClientRect forces layout, and the spacing
    // exception needs every rect anyway.
    const measured = targets
        .map((el) => ({ el, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0 && rect.height > 0);

    const allRects = measured.map((m) => m.rect);

    for (const { el, rect } of measured) {
        if (isNotAPointerTarget(el, rect)) continue;
        if (isInlineInText(el)) continue;
        if (isUserAgentSized(el)) continue;

        const w = Math.round(rect.width);
        const h = Math.round(rect.height);

        if (w < MIN_TARGET || h < MIN_TARGET) {
            if (passesSpacingException(rect, allRects)) {
                // Conforms to 2.5.8 via the spacing exception, but is still
                // below the enhanced size.
                belowIdeal.push([el, `Target is ${w}×${h}px. It meets 2.5.8 through the spacing exception, but is below the ${IDEAL_TARGET}px enhanced size.`]);
            } else {
                belowMinimum.push([el, `Target is ${w}×${h}px and sits within ${MIN_TARGET}px of another target, so the spacing exception does not apply.`]);
            }
        } else if (w < IDEAL_TARGET || h < IDEAL_TARGET) {
            belowIdeal.push([el, `Target is ${w}×${h}px; ${IDEAL_TARGET}×${IDEAL_TARGET}px meets the enhanced 2.5.5 threshold.`]);
        }
    }

    if (belowMinimum.length) {
        issues.push(createIssue({
            id: 'touch-target-too-small',
            help: 'Target is smaller than 24×24px with no spacing to compensate',
            impact: 'moderate',
            nodes: belowMinimum,
            criteria: ['2.5.8'],
            description: 'Small targets packed closely together are hard to hit accurately for users with tremor or limited dexterity. Either enlarge them to 24×24px or space them at least 24px apart.',
        }));
    }
    if (belowIdeal.length) {
        issues.push(createIssue({
            id: 'touch-target-small',
            help: 'Target is below the enhanced 44×44px size',
            impact: 'minor',
            nodes: belowIdeal,
            criteria: ['2.5.5'],
            description: 'This conforms at Level AA but not at the AAA enhanced target size.',
        }));
    }

    return issues;
}

// ============================================
// ANIMATION SAFETY
// ============================================

/**
 * Inspect stylesheets, reporting whether any were unreadable.
 *
 * Cross-origin stylesheets throw on cssRules access. The previous code
 * swallowed that in a catch and concluded the query was absent — so every
 * site serving CSS from a CDN was told it lacked prefers-reduced-motion
 * support. Now the caller is told the evidence was incomplete instead.
 *
 * @returns {{hasReducedMotion: boolean, unreadableSheets: number, totalSheets: number}}
 */
function inspectStylesheets() {
    let hasReducedMotion = false;
    let unreadable = 0;
    const sheets = Array.from(document.styleSheets);

    const walk = (rules) => {
        for (const rule of rules) {
            if (rule.media && /prefers-reduced-motion/.test(rule.media.mediaText || '')) {
                hasReducedMotion = true;
                return;
            }
            if (rule.conditionText && /prefers-reduced-motion/.test(rule.conditionText)) {
                hasReducedMotion = true;
                return;
            }
            // Recurse into @media, @supports and @layer, which the previous
            // top-level-only scan skipped.
            if (rule.cssRules) walk(Array.from(rule.cssRules));
            if (hasReducedMotion) return;
        }
    };

    for (const sheet of sheets) {
        try {
            const rules = sheet.cssRules;
            if (!rules) { unreadable++; continue; }
            walk(Array.from(rules));
        } catch {
            unreadable++;
        }
        if (hasReducedMotion) break;
    }

    return { hasReducedMotion, unreadableSheets: unreadable, totalSheets: sheets.length };
}

/**
 * Animation safety.
 *
 * Only elements that declare an animation or transition in a stylesheet are
 * inspected, found by querying the selectors of animation rules — rather than
 * calling getComputedStyle on every node in the document, which forced a
 * synchronous layout per element and froze large pages for seconds.
 */
export function validateAnimationSafety() {
    const issues = [];
    const { hasReducedMotion, unreadableSheets } = inspectStylesheets();

    // Candidates: elements matching a selector that mentions animation, plus
    // anything with an inline animation style or a known animation attribute.
    const candidates = new Set();
    for (const sheet of Array.from(document.styleSheets)) {
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
            if (!rule.selectorText || !rule.style) continue;
            const name = rule.style.animationName || rule.style.animation;
            if (!name || name === 'none') continue;
            try {
                for (const el of document.querySelectorAll(rule.selectorText)) {
                    if (!isExcluded(el)) candidates.add(el);
                }
            } catch { /* invalid or unsupported selector */ }
        }
    }
    for (const el of queryFiltered('[style*="animation"]')) candidates.add(el);

    const longRunning = [];
    for (const el of candidates) {
        const style = window.getComputedStyle(el);
        const name = style.animationName;
        if (!name || name === 'none') continue;

        const duration = parseFloat(style.animationDuration) || 0;
        const iterations = style.animationIterationCount;
        const infinite = iterations === 'infinite';
        const total = infinite ? Infinity : duration * (parseFloat(iterations) || 1);

        if (infinite || total > 5) {
            longRunning.push([
                el,
                infinite
                    ? `Animation "${name}" repeats indefinitely.`
                    : `Animation "${name}" runs for about ${total.toFixed(1)}s.`,
            ]);
        }
    }

    if (longRunning.length) {
        issues.push(createIssue({
            id: 'animation-long-duration',
            help: 'Animation runs longer than five seconds or repeats indefinitely',
            impact: 'moderate',
            nodes: longRunning,
            criteria: ['2.2.2'],
            description: 'Motion lasting more than five seconds needs a mechanism to pause, stop or hide it.',
        }));
    }

    const gifs = queryFiltered('img[src*=".gif" i]');
    if (gifs.length) {
        issues.push(createIssue({
            id: 'animated-gif',
            help: 'GIF image may be animated',
            impact: 'minor',
            nodes: gifs.map((img) => [img, 'GIF detected. Static GIFs are fine; animated ones need pause controls.']),
            description: 'Whether a GIF animates cannot be determined from markup. Confirm before acting on this.',
            tier: 'advisory',
            needsReview: true,
        }));
    }

    // Only report missing reduced-motion support when we could actually read
    // every stylesheet, and when there is motion to reduce.
    if (!hasReducedMotion && longRunning.length > 0) {
        if (unreadableSheets === 0) {
            issues.push(createIssue({
                id: 'no-reduced-motion-support',
                help: 'Page animates but declares no prefers-reduced-motion styles',
                impact: 'moderate',
                nodes: [document.body],
                criteria: ['2.3.3'],
                description: 'Add @media (prefers-reduced-motion: reduce) rules so users who ask for less motion get it.',
            }));
        } else {
            issues.push(createIssue({
                id: 'no-reduced-motion-support',
                help: 'Could not verify prefers-reduced-motion support',
                impact: 'minor',
                nodes: [document.body],
                description: `${unreadableSheets} stylesheet(s) are cross-origin and could not be read, so reduced-motion support could not be confirmed either way. Check manually.`,
                tier: 'advisory',
                needsReview: true,
            }));
        }
    }

    return issues;
}

// ============================================
// SEMANTIC STRUCTURE
// ============================================

export function validateSemanticStructure() {
    const issues = [];

    const layoutTables = [];
    const headerlessTables = [];
    queryVisible('table').forEach((table) => {
        const role = table.getAttribute('role');
        if (role === 'presentation' || role === 'none') return;

        const hasHeaders = table.querySelector('th');
        const hasThead = table.querySelector('thead');
        const hasCaption = table.querySelector('caption');

        if (!hasHeaders && !hasThead && !hasCaption) {
            layoutTables.push([table, `Table with ${table.rows?.length || 0} rows has no th, thead or caption.`]);
        } else if ((hasThead || hasCaption) && !hasHeaders) {
            headerlessTables.push([table, 'Table looks like a data table but has no th cells.']);
        }
    });

    if (layoutTables.length) {
        // Not a 1.3.1 failure on its own — it is a heuristic about intent.
        issues.push(createIssue({
            id: 'possible-layout-table',
            help: 'Table may be used for layout rather than data',
            impact: 'minor',
            nodes: layoutTables,
            description: 'If this table is presentational, add role="presentation". If it holds data, add th cells and a caption.',
            tier: 'advisory',
            needsReview: true,
        }));
    }
    if (headerlessTables.length) {
        issues.push(createIssue({
            id: 'data-table-no-headers',
            help: 'Data table has no header cells',
            impact: 'serious',
            nodes: headerlessTables,
            criteria: ['1.3.1'],
            description: 'Without th cells, screen readers cannot associate a data cell with the column or row it belongs to.',
        }));
    }

    // Landmarks are an established best practice, not a WCAG criterion.
    // Previously attributed to 1.3.6 Identify Purpose (AAA), which is unrelated.
    if (!document.querySelector('main, [role="main"]')) {
        issues.push(createIssue({
            id: 'missing-main-landmark',
            help: 'Page has no main landmark',
            impact: 'moderate',
            nodes: [document.body],
            description: 'A <main> element lets screen-reader and keyboard users jump straight to the primary content.',
            tier: 'advisory',
        }));
    }

    if (!document.querySelector('nav, [role="navigation"]') &&
        document.querySelectorAll('a[href]').length > 5) {
        issues.push(createIssue({
            id: 'missing-nav-landmark',
            help: 'Page has navigation links but no nav landmark',
            impact: 'minor',
            nodes: [document.body],
            description: 'Wrapping the primary link group in <nav> makes it discoverable as a landmark.',
            tier: 'advisory',
        }));
    }

    const nonSemantic = [];
    queryVisible('div[onclick], span[onclick]').forEach((el) => {
        if (!el.getAttribute('role') && !isKeyboardFocusable(el)) {
            nonSemantic.push([el, `<${el.tagName.toLowerCase()}> has a click handler but no role and no keyboard focus.`]);
        }
    });
    if (nonSemantic.length) {
        issues.push(createIssue({
            id: 'non-semantic-interactive',
            help: 'Clickable element is not exposed as a control',
            impact: 'serious',
            nodes: nonSemantic,
            criteria: ['4.1.2'],
            description: 'Use a <button>, or add role="button", tabindex="0" and a keydown handler.',
        }));
    }

    return issues;
}

// ============================================
// TEXT SPACING & READABILITY
// ============================================

/**
 * Readability advisories.
 *
 * Both checks here are advisory. Authored line-height below 1.5 is not a
 * failure of 1.4.12 (which is about whether the page survives a user
 * *overriding* spacing), and paragraph length is not what 3.1.5 Reading Level
 * measures — both were previously reported as those criteria.
 */
export function validateTextSpacing() {
    const issues = [];

    const tight = [];
    // Only substantial blocks of text, and capped so a very long page does not
    // pay for thousands of getComputedStyle calls.
    const containers = queryVisible('p, li, td, dd').slice(0, 300);
    containers.forEach((el) => {
        const text = (el.textContent || '').trim();
        if (text.length <= 100) return;

        const style = window.getComputedStyle(el);
        const lineHeight = parseFloat(style.lineHeight);
        const fontSize = parseFloat(style.fontSize);
        if (!lineHeight || !fontSize) return; // 'normal' resolves to NaN

        const ratio = lineHeight / fontSize;
        if (ratio < 1.5) {
            tight.push([el, `Line height is ${ratio.toFixed(2)}× the font size.`]);
        }
    });
    if (tight.length) {
        issues.push(createIssue({
            id: 'line-height-too-small',
            help: 'Body text uses a line height below 1.5',
            impact: 'minor',
            nodes: tight,
            description: 'Line height of at least 1.5 improves readability for users with dyslexia and low vision. This is a recommendation, not a conformance failure.',
            tier: 'advisory',
        }));
    }

    const long = [];
    queryVisible('p').slice(0, 300).forEach((p) => {
        const words = (p.textContent || '').trim().split(/\s+/).filter(Boolean).length;
        if (words > 200) long.push([p, `Paragraph is ${words} words long.`]);
    });
    if (long.length) {
        issues.push(createIssue({
            id: 'long-paragraph',
            help: 'Paragraph is very long',
            impact: 'minor',
            nodes: long,
            description: 'Shorter paragraphs are easier to follow for users with cognitive disabilities. A recommendation, not a conformance failure.',
            tier: 'advisory',
        }));
    }

    return issues;
}

// ============================================
// LANGUAGE
// ============================================

/**
 * True when `tag` is a well-formed BCP 47 language tag.
 *
 * The previous regex `^[a-z]{2,3}(-[A-Z]{2})?$` rejected valid tags including
 * zh-Hans-CN, sr-Latn and en-GB-oxendict, reporting them as invalid.
 */
function isValidLanguageTag(tag) {
    if (!tag || !tag.trim()) return false;
    try {
        const canonical = Intl.getCanonicalLocales(tag.trim());
        return canonical.length > 0;
    } catch {
        return false;
    }
}

export function validateLanguage() {
    const issues = [];
    const htmlLang = document.documentElement.getAttribute('lang');

    if (!htmlLang) {
        issues.push(createIssue({
            id: 'missing-html-lang',
            help: 'Document has no lang attribute',
            impact: 'serious',
            nodes: [document.documentElement],
            criteria: ['3.1.1'],
            description: 'Without a lang attribute, screen readers may read the page with the wrong pronunciation rules.',
        }));
    } else if (!isValidLanguageTag(htmlLang)) {
        issues.push(createIssue({
            id: 'invalid-lang-attribute',
            help: 'Document lang attribute is not a valid language tag',
            impact: 'moderate',
            nodes: [[document.documentElement, `lang="${htmlLang}" is not a well-formed BCP 47 tag.`]],
            criteria: ['3.1.1'],
            description: 'Use a valid BCP 47 tag such as "en", "en-US" or "zh-Hans-CN".',
        }));
    }

    return issues;
}

// ============================================
// RUNNER
// ============================================

/**
 * Every validator, in the order they run.
 *
 * validateFocusAppearance() was removed: it called el.focus() on up to twenty
 * live page elements — scrolling the page, firing the site's focus handlers and
 * stealing focus from the user — and its only conditional had an empty body, so
 * it returned no findings at all. Focus-indicator analysis lives in
 * KeyboardTester.testFocusIndicators(), which is genuinely non-destructive.
 */
const VALIDATORS = [
    ['heading structure', validateHeadingStructure],
    ['link text', validateLinkText],
    ['forms', validateFormAccessibility],
    ['media', validateMediaAccessibility],
    ['touch targets', validateTouchTargets],
    ['animation safety', validateAnimationSafety],
    ['semantic structure', validateSemanticStructure],
    ['text spacing', validateTextSpacing],
    ['language', validateLanguage],
];

/**
 * Run every custom validator, merging findings that share a rule id.
 *
 * @param {{includeAdvisory?: boolean}} [options]
 * @returns {Array} Issues in axe-core's shape
 */
export function runAllCustomValidators(options = {}) {
    const { includeAdvisory = true } = options;
    const all = [];
    const failures = [];

    for (const [name, validator] of VALIDATORS) {
        try {
            all.push(...validator());
        } catch (error) {
            // Report the failure instead of only logging it, so a broken
            // validator is visible in the results rather than silently absent.
            console.warn(`AccessiSense: ${name} validation failed`, error);
            failures.push({ name, message: error?.message || String(error) });
        }
    }

    const merged = new Map();
    for (const issue of all) {
        if (!includeAdvisory && issue.tier === 'advisory') continue;
        const existing = merged.get(issue.id);
        if (existing) {
            existing.nodes = [...existing.nodes, ...issue.nodes];
        } else {
            merged.set(issue.id, issue);
        }
    }

    const results = Array.from(merged.values());
    if (failures.length) {
        results.push({
            id: 'validator-error',
            help: 'Some accessibility checks could not run',
            impact: 'minor',
            description: `${failures.length} validator(s) threw an error: ${failures
                .map((f) => `${f.name} (${f.message})`)
                .join('; ')}. Results are incomplete.`,
            tier: 'advisory',
            needsReview: true,
            resultType: 'incomplete',
            helpUrl: null,
            wcagCriteria: [],
            nodes: [{ target: ['html'], html: '<html>', failureSummary: 'Scan coverage is incomplete.' }],
            tags: ['custom-validator', 'best-practice'],
            wcagLevel: null,
            source: 'custom-validator',
        });
    }

    return results;
}
