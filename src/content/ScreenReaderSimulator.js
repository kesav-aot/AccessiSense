/**
 * ScreenReaderSimulator provides audio representation of how elements 
 * would be announced by screen readers.
 */
export class ScreenReaderSimulator {
    constructor() {
        this.synth = window.speechSynthesis;
        this.voice = null;
        this.supported = 'speechSynthesis' in window;

        if (this.supported) {
            // Trigger voice loading
            this.synth.getVoices();
            if (speechSynthesis.onvoiceschanged !== undefined) {
                speechSynthesis.onvoiceschanged = () => this.loadVoice();
            } else {
                this.loadVoice();
            }
        }
    }

    loadVoice() {
        const voices = this.synth.getVoices();
        // Prefer natural-sounding or high-quality voices
        this.voice = voices.find(v => v.name.includes('Natural') || v.name.includes('Google')) || voices[0];
    }

    speakElement(element) {
        if (!this.supported || !element) return;

        // Cancel any current speaking
        this.synth.cancel();

        const announcement = this.generateAnnouncement(element);

        const utterance = new SpeechSynthesisUtterance(announcement);
        if (this.voice) utterance.voice = this.voice;
        utterance.rate = 1.1; // Screen readers are often fast
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        this.synth.speak(utterance);
        return announcement;
    }

    generateAnnouncement(element) {
        const tagName = element.tagName.toLowerCase();
        const role = element.getAttribute('role') || this.getDefaultRole(tagName);
        const label = this.getAccessibleName(element);
        const state = this.getState(element);

        let announcement = '';

        // Structure: [Label] [Role] [State]
        if (label) announcement += `${label}. `;
        if (role && role !== 'generic') announcement += `${role}. `;
        if (state) announcement += `${state}. `;

        if (!announcement) announcement = 'Unlabeled element.';

        return announcement;
    }

    getDefaultRole(tagName) {
        const roles = {
            'button': 'button',
            'a': 'link',
            'img': 'image',
            'input': 'edit text',
            'select': 'combo box',
            'textarea': 'edit text',
            'h1': 'heading level 1',
            'h2': 'heading level 2',
            'h3': 'heading level 3',
            'nav': 'navigation',
            'header': 'banner',
            'footer': 'content info',
            'main': 'main'
        };
        return roles[tagName] || 'generic';
    }

    getAccessibleName(element) {
        // 1. aria-labelledby
        const labelledBy = element.getAttribute('aria-labelledby');
        if (labelledBy) {
            const labelEl = document.getElementById(labelledBy);
            if (labelEl) return labelEl.textContent.trim();
        }

        // 2. aria-label
        const ariaLabel = element.getAttribute('aria-label');
        if (ariaLabel) return ariaLabel;

        // 3. Alt text for images
        if (element.tagName === 'IMG') {
            return element.getAttribute('alt') || null;
        }

        // 4. Label for inputs
        if (element.tagName === 'INPUT' || element.tagName === 'SELECT' || element.tagName === 'TEXTAREA') {
            const id = element.id;
            if (id) {
                const label = document.querySelector(`label[for="${id}"]`);
                if (label) return label.textContent.trim();
            }
        }

        // 5. Text content
        const text = element.textContent.trim();
        if (text) return text;

        // 6. Title attribute
        return element.getAttribute('title') || null;
    }

    getState(element) {
        const states = [];

        if (element.disabled) states.push('disabled');
        if (element.getAttribute('aria-expanded') === 'true') states.push('expanded');
        if (element.getAttribute('aria-expanded') === 'false') states.push('collapsed');
        if (element.getAttribute('aria-checked') === 'true') states.push('checked');
        if (element.getAttribute('aria-selected') === 'true') states.push('selected');
        if (element.getAttribute('aria-required') === 'true') states.push('required');
        if (element.getAttribute('aria-hidden') === 'true') states.push('hidden');

        return states.join(', ');
    }
}
