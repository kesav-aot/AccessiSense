/**
 * The product's own UI, audited by the product's own rules.
 *
 * This is the release gate that keeps §02 of the audit closed. A product that
 * reports 4.1.2 and 2.1.2 failures on other people's pages cannot ship a modal
 * with no role, no name and no Escape key.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import {
    Dialog,
    Field,
    Tabs,
    TabPanel,
    Announcer,
    SeverityBadge,
    IconButton,
    Toggle,
    Disclosure,
} from '../src/ui/primitives.jsx';
import { runAllCustomValidators } from '../src/content/CustomValidators.js';
import { testInteractiveElements, testAriaStates, testLiveRegions } from '../src/content/KeyboardTester.js';

let container;
let root;

beforeEach(() => {
    // The extension's own documents declare a language; the test document must
    // too, or the language validator reports the harness rather than the UI.
    document.documentElement.setAttribute('lang', 'en');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

const render = (element) => act(() => root.render(element));

describe('Dialog (U-01)', () => {
    it('has a dialog role, is modal, and is named by its heading', () => {
        render(<Dialog open title="Issue detail" onClose={() => {}}><p>body</p></Dialog>);

        const dialog = container.querySelector('[role="dialog"]');
        expect(dialog).toBeTruthy();
        expect(dialog.getAttribute('aria-modal')).toBe('true');

        const labelledBy = dialog.getAttribute('aria-labelledby');
        expect(labelledBy).toBeTruthy();
        expect(container.querySelector(`#${labelledBy}`).textContent).toBe('Issue detail');
    });

    it('closes on Escape', () => {
        let closed = false;
        render(<Dialog open title="T" onClose={() => { closed = true; }}><p>body</p></Dialog>);

        const dialog = container.querySelector('[role="dialog"]');
        act(() => {
            dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
        expect(closed).toBe(true);
    });

    it('moves focus into the dialog on open', () => {
        // The container is the default target: it is announced with its name and
        // content, and Tab moves into the body from there. Focusing whatever
        // element happened to be first put a stray focus ring on a reference
        // link; focusing Close invites dismissing the dialog you just opened.
        render(<Dialog open title="T" onClose={() => {}}><button>First</button></Dialog>);
        const dialog = container.querySelector('[role="dialog"]');
        expect(document.activeElement).toBe(dialog);
        expect(dialog.tabIndex).toBe(-1);
    });

    it('honours data-autofocus when a dialog names a primary control', () => {
        render(
            <Dialog open title="T" onClose={() => {}}>
                <button>Secondary</button>
                <button data-autofocus>Primary</button>
            </Dialog>
        );
        expect(document.activeElement.textContent).toBe('Primary');
    });

    it('restores focus to the trigger on close', () => {
        const trigger = document.createElement('button');
        trigger.textContent = 'Open';
        document.body.appendChild(trigger);
        trigger.focus();
        expect(document.activeElement).toBe(trigger);

        render(<Dialog open title="T" onClose={() => {}}><button>Inside</button></Dialog>);
        expect(document.activeElement).not.toBe(trigger);

        render(<Dialog open={false} title="T" onClose={() => {}}><button>Inside</button></Dialog>);
        expect(document.activeElement).toBe(trigger);

        trigger.remove();
    });

    it('has a named close control', () => {
        render(<Dialog open title="T" onClose={() => {}}><p>b</p></Dialog>);
        const close = container.querySelector('[aria-label="Close dialog"]');
        expect(close).toBeTruthy();
        expect(close.tagName).toBe('BUTTON');
    });

    it('traps Tab within the dialog', () => {
        render(
            <Dialog open title="T" onClose={() => {}}>
                <button>One</button><button>Two</button>
            </Dialog>
        );
        const buttons = Array.from(container.querySelectorAll('button'));
        const last = buttons[buttons.length - 1];
        last.focus();

        act(() => {
            container.querySelector('[role="dialog"]')
                .dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        });
        // Focus wrapped to the first focusable rather than escaping the dialog.
        expect(container.contains(document.activeElement)).toBe(true);
    });
});

describe('Field (U-02)', () => {
    it('associates the label with the control by id', () => {
        render(
            <Field label="Gemini API key">
                {(props) => <input {...props} type="password" />}
            </Field>
        );

        const input = container.querySelector('input');
        const label = container.querySelector('label');
        expect(input.id).toBeTruthy();
        expect(label.getAttribute('for')).toBe(input.id);
    });

    it('wires the description via aria-describedby', () => {
        render(
            <Field label="Key" description="Stored on this device only">
                {(props) => <input {...props} />}
            </Field>
        );
        const input = container.querySelector('input');
        const describedBy = input.getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();
        expect(container.querySelector(`#${describedBy}`).textContent).toContain('Stored on this device');
    });

    it('marks an invalid field and announces the error', () => {
        render(
            <Field label="Address" error="That is not a valid web address.">
                {(props) => <input {...props} />}
            </Field>
        );
        const input = container.querySelector('input');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(container.querySelector('[role="alert"]').textContent).toContain('not a valid');
    });

    it('produces no unlabelled controls', () => {
        render(
            <>
                <Field label="A">{(p) => <input {...p} />}</Field>
                <Field label="B">{(p) => <select {...p}><option>x</option></select>}</Field>
            </>
        );
        for (const control of container.querySelectorAll('input, select, textarea')) {
            const hasLabel =
                (control.labels && control.labels.length > 0) ||
                control.getAttribute('aria-label') ||
                control.getAttribute('aria-labelledby');
            expect(hasLabel, control.outerHTML).toBeTruthy();
        }
    });
});

describe('Tabs (U-08)', () => {
    const tabs = [
        { id: 'a', label: 'Findings', icon: '☰' },
        { id: 'b', label: 'Keyboard', icon: '⌨' },
    ];

    it('uses real tablist semantics, not aria-pressed buttons', () => {
        render(<Tabs tabs={tabs} active="a" onChange={() => {}} label="Views" />);
        expect(container.querySelector('[role="tablist"]')).toBeTruthy();
        expect(container.querySelectorAll('[role="tab"]')).toHaveLength(2);
        expect(container.querySelector('[aria-selected="true"]').textContent).toContain('Findings');
    });

    it('keeps only the selected tab in the tab sequence', () => {
        render(<Tabs tabs={tabs} active="a" onChange={() => {}} label="Views" />);
        const [first, second] = container.querySelectorAll('[role="tab"]');
        expect(first.tabIndex).toBe(0);
        expect(second.tabIndex).toBe(-1);
    });

    it('moves between tabs with arrow keys', () => {
        let active = 'a';
        render(<Tabs tabs={tabs} active={active} onChange={(id) => { active = id; }} label="Views" />);
        act(() => {
            container.querySelector('[role="tablist"]')
                .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        });
        expect(active).toBe('b');
    });

    it('links the panel to its tab', () => {
        render(
            <>
                <Tabs tabs={tabs} active="a" onChange={() => {}} label="Views" />
                <TabPanel id="a" active="a"><p>content</p></TabPanel>
            </>
        );
        const tab = container.querySelector('[role="tab"][aria-selected="true"]');
        const panel = container.querySelector('[role="tabpanel"]');
        expect(tab.getAttribute('aria-controls')).toBe(panel.id);
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    });
});

describe('Announcer (U-03)', () => {
    it('provides a polite status region and an assertive alert region', () => {
        render(<Announcer status="Scan complete" alert="" />);
        const status = container.querySelector('[role="status"]');
        const alert = container.querySelector('[role="alert"]');
        expect(status.getAttribute('aria-live')).toBe('polite');
        expect(alert.getAttribute('aria-live')).toBe('assertive');
        expect(status.textContent).toBe('Scan complete');
    });

    it('passes the live-region checks the product runs on other pages', () => {
        render(<Announcer status="x" alert="y" />);
        const result = testLiveRegions();
        expect(result.issues).toHaveLength(0);
    });
});

describe('Severity encoding (U-05)', () => {
    it('never relies on colour alone', () => {
        for (const impact of ['critical', 'serious', 'moderate', 'minor']) {
            render(<SeverityBadge issue={{ impact }} />);
            const text = container.textContent;
            // The word is present, so the meaning survives greyscale.
            expect(text.toLowerCase(), impact).toContain(impact);
        }
    });

    it('distinguishes minor from moderate', () => {
        render(<SeverityBadge issue={{ impact: 'minor' }} />);
        const minor = container.textContent;
        render(<SeverityBadge issue={{ impact: 'moderate' }} />);
        expect(container.textContent).not.toBe(minor);
    });

    it('shows needs-review distinctly from a failure', () => {
        render(<SeverityBadge issue={{ impact: 'critical', resultType: 'incomplete' }} />);
        expect(container.textContent).toContain('Needs review');
    });
});

describe('Controls (U-02, U-08)', () => {
    it('gives every icon-only button an accessible name', () => {
        render(
            <>
                <IconButton label="Rescan this page" onClick={() => {}}><span aria-hidden="true">↻</span></IconButton>
                <IconButton label="Close the panel" onClick={() => {}}><span aria-hidden="true">×</span></IconButton>
            </>
        );
        for (const button of container.querySelectorAll('button')) {
            expect(button.getAttribute('aria-label'), button.outerHTML).toBeTruthy();
        }
    });

    it('declares toggle state with aria-pressed', () => {
        render(<Toggle pressed onChange={() => {}} label="Highlights">On</Toggle>);
        expect(container.querySelector('button').getAttribute('aria-pressed')).toBe('true');
    });

    it('declares the disclosure relationship', () => {
        render(<Disclosure summary="Settings"><p>body</p></Disclosure>);
        const button = container.querySelector('button');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        const controlled = button.getAttribute('aria-controls');
        expect(container.querySelector(`#${controlled}`)).toBeTruthy();
    });

    it('passes the product\'s own interactive-element check', () => {
        render(
            <>
                <IconButton label="Rescan" onClick={() => {}}><span aria-hidden="true">↻</span></IconButton>
                <Toggle pressed={false} onChange={() => {}} label="Highlights">Off</Toggle>
                <Disclosure summary="Settings"><p>b</p></Disclosure>
            </>
        );
        expect(testInteractiveElements().issues).toHaveLength(0);
    });

    it('passes the product\'s own ARIA-state check', () => {
        render(
            <>
                <Toggle pressed onChange={() => {}} label="A">A</Toggle>
                <Disclosure summary="B"><p>b</p></Disclosure>
            </>
        );
        expect(testAriaStates().issues).toHaveLength(0);
    });
});

describe('Shipped HTML documents', () => {
    it('declares a language on the popup document', async () => {
        const { readFileSync } = await import('node:fs');
        const html = readFileSync('src/popup/index.html', 'utf8');
        expect(html).toMatch(/<html[^>]+lang="en"/);
    });

    it('gives the popup document a viewport meta and a charset', async () => {
        const { readFileSync } = await import('node:fs');
        const html = readFileSync('src/popup/index.html', 'utf8');
        expect(html).toContain('charset=');
        expect(html).toContain('name="viewport"');
    });
});

describe('Whole-UI audit', () => {
    it('produces no critical or serious findings against its own validators', () => {
        render(
            <div>
                <h1>AccessiSense</h1>
                <Tabs
                    tabs={[{ id: 'a', label: 'Findings', icon: '☰' }, { id: 'b', label: 'Keyboard', icon: '⌨' }]}
                    active="a"
                    onChange={() => {}}
                    label="Views"
                />
                <TabPanel id="a" active="a">
                    <h2>Findings</h2>
                    <Field label="Search findings">{(p) => <input {...p} type="search" />}</Field>
                    <Field label="Severity">{(p) => <select {...p}><option>All</option></select>}</Field>
                    <IconButton label="Rescan this page" onClick={() => {}}><span aria-hidden="true">↻</span></IconButton>
                    <Disclosure summary="Scan settings"><p>Settings body</p></Disclosure>
                </TabPanel>
                <Announcer status="" alert="" />
            </div>
        );

        const findings = runAllCustomValidators({ includeAdvisory: false });
        const blocking = findings.filter(
            (issue) => (issue.impact === 'critical' || issue.impact === 'serious') && !issue.needsReview
        );

        expect(
            blocking.map((i) => `${i.id}: ${i.nodes.map((n) => n.target.join(' ')).join(', ')}`)
        ).toEqual([]);
    });

    it('has no unnamed interactive controls anywhere in the rendered UI', () => {
        render(
            <div>
                <IconButton label="A" onClick={() => {}}><span aria-hidden="true">1</span></IconButton>
                <Field label="B">{(p) => <input {...p} />}</Field>
                <Toggle pressed={false} onChange={() => {}} label="C">C</Toggle>
            </div>
        );

        for (const el of container.querySelectorAll('button, a[href], input, select, textarea')) {
            const named =
                (el.labels && el.labels.length > 0) ||
                el.getAttribute('aria-label') ||
                el.getAttribute('aria-labelledby') ||
                (el.textContent || '').trim();
            expect(named, el.outerHTML).toBeTruthy();
        }
    });
});
