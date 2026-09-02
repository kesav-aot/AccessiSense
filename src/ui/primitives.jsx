/**
 * Accessible UI primitives.
 *
 * The product reported 4.1.2, 2.1.2, 2.4.3 and 4.1.3 violations on other
 * people's pages while its own 1,939-line panel contained no role="dialog",
 * no aria-modal, no Escape handling, no focus management and no live region,
 * and its settings popup had no ARIA attributes and no label associations at
 * all. Fixing that inline in 39 places was the wrong shape; these are the
 * pieces it needed.
 *
 * Everything here works inside a shadow root, which is where the panel lives —
 * so focus queries use the containing root node rather than `document`.
 */

import React, { useEffect, useId, useRef, useState, useCallback } from 'react';
import { SEVERITY, severityOf } from '../design/tokens.js';

/** Elements that can take focus, for the dialog focus trap. */
const FOCUSABLE = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

function focusableWithin(container) {
    if (!container) return [];
    const candidates = Array.from(container.querySelectorAll(FOCUSABLE));

    // Filter out elements with no box only where layout is actually computed.
    // Under jsdom every element reports no client rects, which would empty the
    // list and leave the focus trap with nothing to move focus to.
    const layoutAvailable = container.getClientRects().length > 0;
    if (!layoutAvailable) return candidates;

    return candidates.filter((el) => el.getClientRects().length > 0);
}

/**
 * A modal dialog that is actually operable by keyboard.
 *
 * - role="dialog" + aria-modal, named by its heading via aria-labelledby
 * - moves focus in on open, restores it to the trigger on close
 * - Escape closes
 * - Tab and Shift+Tab cycle within the dialog
 */
export function Dialog({ open, onClose, title, children, footer, labelledBy }) {
    const panelRef = useRef(null);
    const previousFocusRef = useRef(null);
    const headingId = useId();
    const titleId = labelledBy || headingId;

    useEffect(() => {
        if (!open) return undefined;

        // Remember where focus was so it can be given back.
        const root = panelRef.current?.getRootNode?.() || document;
        previousFocusRef.current = root.activeElement || null;

        // Focus the dialog container itself by default. Focusing the first
        // focusable in the body put a focus ring on whatever happened to come
        // first — usually a reference link — which reads as a stray highlight
        // rather than a starting point, and focusing the header's Close button
        // invites dismissing the dialog you just opened. The container is a
        // valid target under the APG: the name and content are announced, and
        // Tab moves into the content from there.
        //
        // A dialog with a genuine primary action opts in with data-autofocus.
        const body = panelRef.current?.querySelector('[data-dialog-body]');
        const requested = body?.querySelector('[data-autofocus]');
        const target = requested || panelRef.current;
        target?.focus?.();

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                event.preventDefault();
                onClose?.();
                return;
            }
            if (event.key !== 'Tab') return;

            const items = focusableWithin(panelRef.current);
            if (items.length === 0) {
                event.preventDefault();
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            const active = (panelRef.current.getRootNode?.() || document).activeElement;

            if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        };

        const node = panelRef.current;
        node?.addEventListener('keydown', onKeyDown);

        return () => {
            node?.removeEventListener('keydown', onKeyDown);
            // Restore focus to whatever opened the dialog.
            const restore = previousFocusRef.current;
            if (restore && typeof restore.focus === 'function') {
                restore.focus();
            }
        };
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="as-overlay"
            // Clicking the backdrop closes, but the backdrop is not the only
            // way out — Escape and the close button both work.
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
        >
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="as-dialog"
            >
                <div className="as-dialog-head">
                    <h2 id={headingId} className="as-dialog-title">{title}</h2>
                    <IconButton label="Close dialog" onClick={onClose}>
                        <span aria-hidden="true">&times;</span>
                    </IconButton>
                </div>
                <div className="as-dialog-body" data-dialog-body>{children}</div>
                {footer ? <div className="as-dialog-foot">{footer}</div> : null}
            </div>
        </div>
    );
}

/**
 * Politeness-correct announcements.
 *
 * Nothing in the previous UI was announced: scan completion, the issue count
 * changing, batch progress, and every error were visual only.
 */
export function Announcer({ status, alert }) {
    return (
        <>
            <div role="status" aria-live="polite" aria-atomic="true" className="as-sr-only">
                {status || ''}
            </div>
            <div role="alert" aria-live="assertive" aria-atomic="true" className="as-sr-only">
                {alert || ''}
            </div>
        </>
    );
}

/** Announcement state, for a component to drive the Announcer with. */
export function useAnnouncer() {
    const [status, setStatus] = useState('');
    const [alert, setAlert] = useState('');

    const announce = useCallback((message) => {
        // Re-set to '' first so an identical repeated message is announced again.
        setStatus('');
        requestAnimationFrame(() => setStatus(message));
    }, []);

    const announceError = useCallback((message) => {
        setAlert('');
        requestAnimationFrame(() => setAlert(message));
    }, []);

    return { status, alert, announce, announceError };
}

/**
 * A severity chip carrying glyph, colour and the word.
 * Colour alone failed 1.4.1, and `minor` had no branch in the old ternary so
 * it rendered identically to `moderate`.
 */
export function SeverityBadge({ issue, size = 'md' }) {
    const token = severityOf(issue);
    const key = Object.keys(SEVERITY).find((k) => SEVERITY[k] === token) || 'minor';
    return (
        <span className={`as-badge as-badge-${key} as-badge-${size}`}>
            <span aria-hidden="true" className="as-badge-glyph">{token.glyph}</span>
            {token.label}
        </span>
    );
}

/** An icon-only button that always has an accessible name. */
export function IconButton({ label, onClick, disabled, children, tone = 'ghost', pressed }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            title={label}
            aria-pressed={pressed}
            className={`as-icon-btn as-icon-btn-${tone}`}
        >
            {children}
        </button>
    );
}

/** A labelled button. */
export function Button({ onClick, disabled, children, tone = 'default', type = 'button', describedBy }) {
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            aria-describedby={describedBy}
            className={`as-btn as-btn-${tone}`}
        >
            {children}
        </button>
    );
}

/**
 * A toggle button with real pressed state.
 * Replaces six hand-rolled variants.
 */
export function Toggle({ pressed, onChange, children, label }) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            aria-label={label}
            onClick={() => onChange(!pressed)}
            className={`as-toggle ${pressed ? 'is-on' : ''}`}
        >
            {children}
        </button>
    );
}

/**
 * A form field where the label, description and error are all wired to the
 * control by id.
 *
 * The settings popup had four password inputs and four selects under <label>
 * elements with no htmlFor and no id, so a screen reader announced eight
 * unlabelled controls.
 */
export function Field({ label, description, error, children, id: providedId }) {
    const generatedId = useId();
    const id = providedId || generatedId;
    const descId = `${id}-desc`;
    const errId = `${id}-err`;

    const describedBy = [description ? descId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;

    return (
        <div className="as-field">
            <label htmlFor={id} className="as-label">{label}</label>
            {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
            {description ? <p id={descId} className="as-field-desc">{description}</p> : null}
            {error ? <p id={errId} className="as-field-err" role="alert">{error}</p> : null}
        </div>
    );
}

/**
 * A real tablist, with arrow-key navigation.
 * The four view modes were `aria-pressed` buttons, so there was no
 * tab/tabpanel relationship and no arrow-key movement between them.
 */
export function Tabs({ tabs, active, onChange, label }) {
    const refs = useRef({});

    const onKeyDown = (event) => {
        const index = tabs.findIndex((t) => t.id === active);
        let next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next === null) return;

        event.preventDefault();
        const id = tabs[next].id;
        onChange(id);
        refs.current[id]?.focus();
    };

    return (
        <div role="tablist" aria-label={label} className="as-tablist" onKeyDown={onKeyDown}>
            {tabs.map((tab) => {
                const selected = tab.id === active;
                return (
                    <button
                        key={tab.id}
                        ref={(el) => { refs.current[tab.id] = el; }}
                        role="tab"
                        type="button"
                        id={`as-tab-${tab.id}`}
                        aria-selected={selected}
                        aria-controls={`as-panel-${tab.id}`}
                        // Only the selected tab is in the tab sequence; arrows move between them.
                        tabIndex={selected ? 0 : -1}
                        onClick={() => onChange(tab.id)}
                        className={`as-tab ${selected ? 'is-active' : ''}`}
                    >
                        <span aria-hidden="true" className="as-tab-icon">{tab.icon}</span>
                        <span className="as-tab-label">{tab.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** The panel a tab controls. */
export function TabPanel({ id, active, children }) {
    if (id !== active) return null;
    return (
        <div role="tabpanel" id={`as-panel-${id}`} aria-labelledby={`as-tab-${id}`} tabIndex={0} className="as-tabpanel">
            {children}
        </div>
    );
}

/** An expandable section with the button/region relationship declared. */
export function Disclosure({ summary, children, defaultOpen = false, badge }) {
    const [open, setOpen] = useState(defaultOpen);
    const id = useId();

    return (
        <div className="as-disclosure">
            <button
                type="button"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen((v) => !v)}
                className="as-disclosure-btn"
            >
                <span aria-hidden="true" className={`as-chev ${open ? 'is-open' : ''}`}>▾</span>
                <span className="as-disclosure-summary">{summary}</span>
                {badge}
            </button>
            <div id={id} hidden={!open} className="as-disclosure-body">
                {open ? children : null}
            </div>
        </div>
    );
}

/**
 * Transient messages. Replaces window.alert(), which the remediation path used
 * for failures — untranslatable, and it blocks the page it is reporting on.
 */
export function Toasts({ toasts, onDismiss }) {
    return (
        <ul className="as-toasts">
            {toasts.map((toast) => (
                <li key={toast.id} className={`as-toast as-toast-${toast.tone || 'info'}`}>
                    <span className="as-toast-text">{toast.message}</span>
                    <IconButton label="Dismiss message" onClick={() => onDismiss(toast.id)}>
                        <span aria-hidden="true">&times;</span>
                    </IconButton>
                </li>
            ))}
        </ul>
    );
}

/** Toast queue with auto-dismiss. */
export function useToasts() {
    const [toasts, setToasts] = useState([]);
    const counter = useRef(0);

    const dismiss = useCallback((id) => {
        setToasts((list) => list.filter((t) => t.id !== id));
    }, []);

    const push = useCallback((message, tone = 'info') => {
        const id = ++counter.current;
        setToasts((list) => [...list, { id, message, tone }]);
        // Errors stay until dismissed; confirmations clear themselves.
        if (tone !== 'error') setTimeout(() => dismiss(id), 5000);
        return id;
    }, [dismiss]);

    return { toasts, push, dismiss };
}

/** A snippet with a copy control that reports what it did. */
export function CodeBlock({ code, language, onCopied }) {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            onCopied?.();
            setTimeout(() => setCopied(false), 2000);
        } catch {
            onCopied?.(new Error('Clipboard access was denied.'));
        }
    };

    return (
        <div className="as-code">
            <div className="as-code-head">
                <span className="as-code-lang">{language || 'HTML'}</span>
                <Button tone="subtle" onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
            </div>
            <pre><code>{code}</code></pre>
        </div>
    );
}

/** Consistent empty state, rather than four improvised ones. */
export function EmptyState({ title, children, icon }) {
    return (
        <div className="as-empty">
            {icon ? <div aria-hidden="true" className="as-empty-icon">{icon}</div> : null}
            <p className="as-empty-title">{title}</p>
            {children ? <div className="as-empty-body">{children}</div> : null}
        </div>
    );
}

/**
 * Conformance display. Leads with what is failing, and links to how the one
 * derived number is computed rather than presenting an unexplained percentage.
 */
export function ConformanceMeter({ summary, level, riskIndex }) {
    return (
        <div className="as-meter">
            <div className="as-meter-head">
                <span className="as-meter-level">WCAG {level}</span>
                {summary.passed ? (
                    <span className="as-badge as-badge-pass">No violations found</span>
                ) : (
                    <span className="as-badge as-badge-critical">
                        {summary.failingCriteria.length} criteria failing
                    </span>
                )}
            </div>
            <dl className="as-meter-stats">
                <div><dt>Rules failing</dt><dd>{summary.failingRules}</dd></div>
                <div><dt>Elements</dt><dd>{summary.occurrences}</dd></div>
                <div><dt>Need review</dt><dd>{summary.needsReview}</dd></div>
                {riskIndex !== null && riskIndex !== undefined ? (
                    <div><dt>Risk index</dt><dd>{riskIndex}</dd></div>
                ) : null}
            </dl>
            {summary.failingCriteria.length > 0 ? (
                <p className="as-meter-criteria">
                    <span className="as-meter-criteria-label">Failing:</span>{' '}
                    {summary.failingCriteria.join(' · ')}
                </p>
            ) : null}
        </div>
    );
}
