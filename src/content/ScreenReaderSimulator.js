/**
 * Screen-reader announcement preview.
 *
 * Accessible-name computation is delegated to utils/dom.js, which follows the
 * accname precedence order. The previous local implementation resolved
 * `aria-labelledby` to a single element via getElementById and never handled a
 * space-separated list, and consulted it *after* aria-label rather than before.
 */

import { getAccessibleName, getImplicitRole, isExcluded } from '../utils/dom.js';

/** Roles announced with a spoken name that differs from the role token. */
const SPOKEN_ROLE = {
    link: 'link',
    button: 'button',
    img: 'image',
    textbox: 'edit text',
    combobox: 'combo box',
    checkbox: 'check box',
    radio: 'radio button',
    switch: 'switch',
    tab: 'tab',
    menuitem: 'menu item',
    listitem: 'list item',
    navigation: 'navigation landmark',
    banner: 'banner landmark',
    contentinfo: 'content info landmark',
    complementary: 'complementary landmark',
    main: 'main landmark',
    form: 'form',
    table: 'table',
    dialog: 'dialog',
    list: 'list',
};

export class ScreenReaderSimulator {
    constructor() {
        this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
        this.synth = this.supported ? window.speechSynthesis : null;
        this.voice = null;
        this.lastSpokenElement = null;

        if (this.supported) {
            this.loadVoice();
            // Voices load asynchronously in Chrome.
            if ('onvoiceschanged' in this.synth) {
                this.synth.addEventListener?.('voiceschanged', () => this.loadVoice());
            }
        }
    }

    loadVoice() {
        if (!this.synth) return;
        const voices = this.synth.getVoices();
        if (!voices.length) return;
        const pageLang = (document.documentElement.getAttribute('lang') || 'en').toLowerCase();
        this.voice =
            voices.find((v) => v.lang?.toLowerCase().startsWith(pageLang) && /natural|google|premium/i.test(v.name)) ||
            voices.find((v) => v.lang?.toLowerCase().startsWith(pageLang)) ||
            voices.find((v) => /natural|google/i.test(v.name)) ||
            voices[0];
    }

    /**
     * Speak how an element would be announced.
     *
     * @param {Element} element
     * @param {{force?: boolean}} [options]
     * @returns {string|null} The announcement, or null when nothing was spoken
     */
    speakElement(element, options = {}) {
        if (!element || element.nodeType !== 1) return null;
        if (isExcluded(element)) return null;

        // Do not restart for the same element. The previous guard compared
        // `e.target.dataset.lastSpoken` to `e.target.id` — a value nothing ever
        // wrote — so every mouseover cancelled and restarted speech.
        if (!options.force && element === this.lastSpokenElement) return null;
        this.lastSpokenElement = element;

        const announcement = this.describe(element);
        if (!announcement) return null;

        if (!this.supported) return announcement;

        this.synth.cancel();
        const utterance = new SpeechSynthesisUtterance(announcement);
        if (this.voice) utterance.voice = this.voice;
        utterance.rate = 1.15;
        utterance.pitch = 1;
        utterance.volume = 1;
        this.synth.speak(utterance);

        return announcement;
    }

    /** Stop speaking and forget the last element. */
    cancel() {
        this.lastSpokenElement = null;
        if (this.supported) this.synth.cancel();
    }

    /**
     * Build the announcement text: name, role, state.
     * @param {Element} element
     * @returns {string}
     */
    describe(element) {
        const parts = [];

        if (element.getAttribute('aria-hidden') === 'true') {
            return 'Hidden from assistive technology.';
        }

        const name = getAccessibleName(element).trim();
        const role = element.getAttribute('role') || getImplicitRole(element);

        // Headings announce their level.
        const headingLevel = /^H([1-6])$/.exec(element.tagName)?.[1] ||
            (role === 'heading' ? element.getAttribute('aria-level') : null);

        if (name) parts.push(name);
        else if (role) parts.push('Unlabelled');

        if (headingLevel) parts.push(`heading level ${headingLevel}`);
        else if (role && role !== 'generic') parts.push(SPOKEN_ROLE[role] || role);

        const state = this.describeState(element);
        if (state) parts.push(state);

        if (parts.length === 0) {
            return 'Not announced: this element has no name, role or state.';
        }

        // The gap a name-less control leaves is the point of the preview.
        if (!name && role) {
            return `${parts.join(', ')}. A screen-reader user hears no indication of what this does.`;
        }

        return `${parts.join(', ')}.`;
    }

    /** Spoken state, from ARIA and native properties. */
    describeState(element) {
        const states = [];

        if (element.disabled || element.getAttribute('aria-disabled') === 'true') states.push('unavailable');
        if (element.required || element.getAttribute('aria-required') === 'true') states.push('required');
        if (element.getAttribute('aria-invalid') === 'true') states.push('invalid entry');
        if (element.readOnly) states.push('read only');

        const expanded = element.getAttribute('aria-expanded');
        if (expanded === 'true') states.push('expanded');
        else if (expanded === 'false') states.push('collapsed');

        const checked = element.getAttribute('aria-checked') ?? (element.type === 'checkbox' || element.type === 'radio' ? String(element.checked) : null);
        if (checked === 'true') states.push('checked');
        else if (checked === 'false') states.push('not checked');
        else if (checked === 'mixed') states.push('partially checked');

        const selected = element.getAttribute('aria-selected');
        if (selected === 'true') states.push('selected');

        const pressed = element.getAttribute('aria-pressed');
        if (pressed === 'true') states.push('pressed');
        else if (pressed === 'false') states.push('not pressed');

        const current = element.getAttribute('aria-current');
        if (current && current !== 'false') states.push('current');

        if (element.tagName === 'A' && element.target === '_blank') states.push('opens in a new tab');

        return states.join(', ');
    }
}
