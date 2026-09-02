/**
 * Scan history, with regression diffing.
 *
 * The previous History tab showed a flat list of counts with no configuration,
 * no rule identity and no comparison — so it could not answer whether anything
 * had regressed, which is the only reason to keep history at all.
 */

import React, { useMemo, useState } from 'react';
import { Button, EmptyState, Disclosure } from '../../ui/primitives.jsx';
import { diffEntries, groupHistoryByPage } from '../../utils/storage.js';

export default function HistoryPanel({ history, onClear }) {
    const groups = useMemo(() => groupHistoryByPage(history), [history]);

    if (!history || history.length === 0) {
        return (
            <div className="as-section">
                <EmptyState title="No scans recorded yet" icon="◷">
                    <p className="as-muted">Run a scan and it will appear here, so later runs can be compared against it.</p>
                </EmptyState>
            </div>
        );
    }

    return (
        <>
            <div className="as-section as-row">
                <h2 className="as-h4">Scan history</h2>
                <div className="as-row-end">
                    <Button tone="danger" onClick={onClear}>Clear history</Button>
                </div>
            </div>

            <div className="as-section as-stack">
                {groups.map((group) => (
                    <PageHistory key={group.pageKey} group={group} />
                ))}
            </div>
        </>
    );
}

function PageHistory({ group }) {
    const [compareIndex, setCompareIndex] = useState(1);
    const latest = group.entries[0];
    const previous = group.entries[compareIndex] || null;
    const diff = useMemo(() => diffEntries(previous, latest), [previous, latest]);

    let label = group.pageKey;
    try { label = new URL(group.url).pathname || '/'; } catch { /* keep raw */ }

    return (
        <Disclosure
            defaultOpen={false}
            summary={label}
            badge={<span className="as-badge as-badge-meta">{group.entries.length} scan{group.entries.length === 1 ? '' : 's'}</span>}
        >
            <p className="as-history-url">{group.url}</p>

            <div className="as-history-item">
                <div className="as-history-head">
                    <strong style={{ fontSize: 'var(--fs-small)' }}>Latest</strong>
                    <span className="as-subtle">{new Date(latest.date).toLocaleString()}</span>
                </div>
                <dl className="as-meter-stats">
                    <div><dt>Failing rules</dt><dd>{latest.counts.total}</dd></div>
                    <div><dt>Elements</dt><dd>{latest.counts.occurrences}</dd></div>
                    <div><dt>Critical</dt><dd>{latest.counts.critical}</dd></div>
                    {latest.keyboardScore !== null ? <div><dt>Keyboard</dt><dd>{latest.keyboardScore}</dd></div> : null}
                </dl>
                <p className="as-subtle" style={{ marginTop: 6 }}>
                    WCAG {latest.config.version || '?'} Level {latest.config.level}
                    {latest.config.bestPractices ? ', best practices on' : ''}
                </p>
            </div>

            {group.entries.length > 1 ? (
                <>
                    <div className="as-field">
                        <label className="as-label" htmlFor={`as-cmp-${group.pageKey}`}>Compare against</label>
                        <select
                            id={`as-cmp-${group.pageKey}`}
                            className="as-select"
                            value={compareIndex}
                            onChange={(e) => setCompareIndex(Number(e.target.value))}
                        >
                            {group.entries.slice(1).map((entry, i) => (
                                <option key={entry.id} value={i + 1}>
                                    {new Date(entry.date).toLocaleString()} — {entry.counts.total} failing
                                </option>
                            ))}
                        </select>
                    </div>

                    {!diff.comparable ? (
                        <div className="as-notice as-notice-warn">{diff.reason}</div>
                    ) : null}

                    <div className="as-history-diff">
                        <span className={`as-badge ${diff.delta.total > 0 ? 'as-badge-critical' : diff.delta.total < 0 ? 'as-badge-pass' : 'as-badge-meta'}`}>
                            {diff.delta.total > 0 ? '+' : ''}{diff.delta.total} failing rules
                        </span>
                        <span className={`as-badge ${diff.introduced.length ? 'as-badge-critical' : 'as-badge-meta'}`}>
                            {diff.introduced.length} new
                        </span>
                        <span className={`as-badge ${diff.fixed.length ? 'as-badge-pass' : 'as-badge-meta'}`}>
                            {diff.fixed.length} fixed
                        </span>
                        <span className="as-badge as-badge-meta">{diff.persisting.length} still present</span>
                    </div>

                    {diff.introduced.length ? (
                        <div className="as-notice as-notice-error">
                            <strong>Newly failing</strong>
                            <ul style={{ marginTop: 6 }}>
                                {diff.introduced.map((r) => (
                                    <li key={r.id} className="as-mono">{r.id} ({r.impact}, {r.count})</li>
                                ))}
                            </ul>
                        </div>
                    ) : null}

                    {diff.fixed.length ? (
                        <div className="as-notice as-notice-success">
                            <strong>No longer failing</strong>
                            <ul style={{ marginTop: 6 }}>
                                {diff.fixed.map((r) => <li key={r.id} className="as-mono">{r.id}</li>)}
                            </ul>
                        </div>
                    ) : null}
                </>
            ) : (
                <p className="as-subtle">Run another scan to compare.</p>
            )}
        </Disclosure>
    );
}
