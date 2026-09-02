/**
 * Issue detail dialog.
 *
 * The remediation flow is the substantive change. Previously an LLM-authored
 * object was executed against the live DOM the moment the user clicked Apply —
 * including `element.outerHTML = remediation.html` — with no preview, no
 * sanitisation and no way back. Now: the primary action is copying the fix into
 * your editor, applying to the page is secondary, it shows a before/after diff
 * first, and anything applied can be undone.
 */

import React, { useState } from 'react';
import { Dialog, Button, CodeBlock, SeverityBadge } from '../../ui/primitives.jsx';

export default function IssueDialog({
    open,
    issue,
    response,
    loading,
    onClose,
    onApply,
    onCopied,
    lastUndo,
    onUndo,
}) {
    const [confirming, setConfirming] = useState(null);

    if (!issue) return null;

    const target = issue.nodes?.[0]?.target?.[0];

    const startApply = () => {
        const remediation = response?.remediation;
        if (!remediation) return;
        setConfirming({
            remediation,
            preview: describeChange(remediation, target),
        });
    };

    const confirmApply = () => {
        const pending = confirming;
        setConfirming(null);
        onApply(pending.remediation, issue);
    };

    return (
        <Dialog
            open={open}
            onClose={() => { setConfirming(null); onClose(); }}
            title={issue.help}
            footer={
                <>
                    {lastUndo ? (
                        <Button onClick={onUndo}>Undo last change</Button>
                    ) : null}
                    <Button onClick={() => { setConfirming(null); onClose(); }}>Close</Button>
                </>
            }
        >
            <div className="as-row">
                <SeverityBadge issue={issue} />
                {issue.wcagLevel ? <span className="as-badge as-badge-meta">Level {issue.wcagLevel}</span> : null}
                {(issue.wcagCriteria || []).length ? (
                    <span className="as-badge as-badge-meta">{issue.wcagCriteria.join(', ')}</span>
                ) : null}
                <span className="as-mono as-issue-id">{issue.id}</span>
            </div>

            {issue.description ? <p className="as-muted">{issue.description}</p> : null}

            {target ? (
                <div>
                    <h3 className="as-h4">Element</h3>
                    <code className="as-mono" style={{ wordBreak: 'break-all' }}>{target}</code>
                </div>
            ) : null}

            {issue.helpUrl ? (
                <p>
                    <a href={issue.helpUrl} target="_blank" rel="noopener noreferrer">
                        Reference documentation for this rule
                    </a>
                </p>
            ) : null}

            <hr className="as-divider" />

            {loading ? (
                <p className="as-muted" aria-live="polite">Asking the model…</p>
            ) : response?.error ? (
                <div className="as-notice as-notice-error">
                    <strong>The model could not answer.</strong>
                    <p style={{ marginTop: 4 }}>{response.error}</p>
                    {response.needsKey ? (
                        <p style={{ marginTop: 6 }}>
                            Add an API key in the extension settings, then try again.
                        </p>
                    ) : null}
                </div>
            ) : response ? (
                <>
                    {response.explanation ? (
                        <div>
                            <h3 className="as-h4">What is wrong</h3>
                            <p style={{ marginTop: 4 }}>{response.explanation}</p>
                        </div>
                    ) : null}

                    {response.fix ? (
                        <div>
                            <h3 className="as-h4">Suggested fix</h3>
                            <p className="as-subtle" style={{ margin: '4px 0 6px' }}>
                                Review this before using it. It is a model suggestion, not a verified change.
                            </p>
                            <CodeBlock code={response.fix} onCopied={onCopied} />
                        </div>
                    ) : null}

                    {response.remediationRejected ? (
                        <div className="as-notice as-notice-warn">
                            <strong>Not applied automatically.</strong>
                            <p style={{ marginTop: 4 }}>{response.remediationRejected}</p>
                        </div>
                    ) : null}

                    {response.remediation && !confirming ? (
                        <div className="as-notice as-notice-info">
                            <strong>Preview on this page</strong>
                            <p style={{ marginTop: 4 }}>
                                This changes the live page only — it does not edit your source. Use it to
                                check the fix works, then make the change in your editor.
                            </p>
                            <div style={{ marginTop: 8 }}>
                                <Button onClick={startApply}>Preview change on page</Button>
                            </div>
                        </div>
                    ) : null}

                    {confirming ? (
                        <div className="as-notice as-notice-warn">
                            <strong>Apply this change to the live page?</strong>
                            <div className="as-diff" style={{ marginTop: 8 }}>
                                <div className="as-diff-side as-diff-before">
                                    <div className="as-diff-head">Now</div>
                                    <pre>{confirming.preview.before}</pre>
                                </div>
                                <div className="as-diff-side as-diff-after">
                                    <div className="as-diff-head">After</div>
                                    <pre>{confirming.preview.after}</pre>
                                </div>
                            </div>
                            <p style={{ marginTop: 8 }}>
                                Reloading the page reverts it. You can also undo it from this dialog.
                            </p>
                            <div className="as-row" style={{ marginTop: 8, gap: 8 }}>
                                <Button tone="primary" onClick={confirmApply}>Apply</Button>
                                <Button onClick={() => setConfirming(null)}>Cancel</Button>
                            </div>
                        </div>
                    ) : null}

                    {response.provider ? (
                        <p className="as-subtle">
                            Generated by {response.provider}
                            {response.model ? ` (${response.model})` : ''}
                            {response.truncated ? ' — the response was cut short by the token limit.' : ''}
                        </p>
                    ) : null}
                </>
            ) : null}
        </Dialog>
    );
}

/** Human-readable before/after for a remediation. */
function describeChange(remediation, fallbackTarget) {
    const selector = remediation.target || fallbackTarget;
    let element = null;
    try {
        element = selector ? document.querySelector(selector) : null;
    } catch { /* invalid selector */ }

    const tag = element ? `<${element.tagName.toLowerCase()}>` : '(element not found)';

    switch (remediation.type) {
        case 'setAttribute': {
            const current = element?.getAttribute(remediation.attribute);
            return {
                before: current === null || current === undefined
                    ? `${tag} has no ${remediation.attribute} attribute`
                    : `${tag} ${remediation.attribute}="${current}"`,
                after: `${tag} ${remediation.attribute}="${remediation.value}"`,
            };
        }
        case 'removeAttribute': {
            const current = element?.getAttribute(remediation.attribute);
            return {
                before: `${tag} ${remediation.attribute}="${current ?? ''}"`,
                after: `${tag} — ${remediation.attribute} removed`,
            };
        }
        case 'setText':
            return {
                before: `${tag} text: ${JSON.stringify((element?.textContent || '').trim().slice(0, 120))}`,
                after: `${tag} text: ${JSON.stringify(remediation.value.slice(0, 120))}`,
            };
        default:
            return { before: '(unknown change)', after: '(unknown change)' };
    }
}

/**
 * Alt-text dialog: pick one of the model's options.
 * Options are only ever offered by a provider that actually received the image.
 */
export function AltTextDialog({ open, issue, response, loading, onClose, onApply, onCopied }) {
    return (
        <Dialog
            open={open}
            onClose={onClose}
            title="Alt text suggestions"
            footer={<Button onClick={onClose}>Close</Button>}
        >
            {loading ? (
                <p className="as-muted" aria-live="polite">Describing the image…</p>
            ) : response?.error ? (
                <div className="as-notice as-notice-error">
                    <strong>No suggestions.</strong>
                    <p style={{ marginTop: 4 }}>{response.error}</p>
                </div>
            ) : response?.options?.length ? (
                <>
                    <p className="as-muted">
                        Three descriptions from {response.provider}. Alt text depends on why the image is
                        on the page, which the model cannot know — read each one against its context
                        before using it.
                    </p>

                    {response.decorative ? (
                        <div className="as-notice as-notice-info">
                            The model judged this image decorative. If that is right, use{' '}
                            <code className="as-mono">alt=&quot;&quot;</code> so screen readers skip it.
                        </div>
                    ) : null}

                    {response.options.map((option, index) => (
                        <div key={index} className="as-issue">
                            <p>{option}</p>
                            <p className="as-subtle" style={{ marginTop: 4 }}>{option.length} characters</p>
                            <div className="as-issue-actions">
                                <Button tone="subtle" onClick={() => { navigator.clipboard?.writeText(option); onCopied?.(); }}>
                                    Copy
                                </Button>
                                <Button tone="subtle" onClick={() => onApply(option, issue)}>
                                    Apply to page
                                </Button>
                            </div>
                        </div>
                    ))}
                </>
            ) : null}
        </Dialog>
    );
}

/**
 * Batch results dialog.
 * Each fix is confirmed individually — the previous "Apply All" mutated every
 * element in a category from model output in one click.
 */
export function BatchDialog({ open, results, onClose, onApplyOne }) {
    const applicable = results.filter((r) => r.response?.remediation);

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={`AI analysis — ${results.length} findings`}
            footer={<Button onClick={onClose}>Close</Button>}
        >
            <div className="as-notice as-notice-info">
                {applicable.length} of {results.length} findings have a change simple enough to preview
                on the page. The rest need a code change you make yourself.
            </div>

            {results.map((result, index) => (
                <div key={index} className="as-issue">
                    <div className="as-issue-head">
                        <SeverityBadge issue={result.issue} />
                        <span className="as-mono as-issue-id">{result.issue.id}</span>
                    </div>
                    {result.error ? (
                        <p className="as-notice as-notice-error" style={{ marginTop: 6 }}>{result.error}</p>
                    ) : result.response?.error ? (
                        <p className="as-notice as-notice-error" style={{ marginTop: 6 }}>{result.response.error}</p>
                    ) : (
                        <>
                            {result.response?.explanation ? <p style={{ marginTop: 4 }}>{result.response.explanation}</p> : null}
                            {result.response?.fix ? <CodeBlock code={result.response.fix} /> : null}
                            {result.response?.remediation ? (
                                <div className="as-issue-actions">
                                    <Button tone="subtle" onClick={() => onApplyOne(result.response.remediation, result.issue)}>
                                        Preview on page
                                    </Button>
                                </div>
                            ) : null}
                        </>
                    )}
                </div>
            ))}
        </Dialog>
    );
}
