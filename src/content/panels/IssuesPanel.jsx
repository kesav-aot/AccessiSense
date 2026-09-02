/**
 * Findings list.
 *
 * Adds the filtering the previous single impact <select> could not do (level,
 * category, status, free text), and gives every finding a Reveal action — the
 * link from a finding back to the element it describes, which the panel had no
 * way to express.
 */

import React, { useMemo, useState } from 'react';
import {
    SeverityBadge,
    Button,
    IconButton,
    Disclosure,
    EmptyState,
    ConformanceMeter,
} from '../../ui/primitives.jsx';
import { severityOf, SEVERITY_ORDER } from '../../design/tokens.js';
import { groupIssuesByCategory, summariseConformance, groupIssuesByLevel, issuesAtOrBelow, calculateRiskIndex } from '../../utils/wcagConfig.js';

const STATUS_OPTIONS = [
    { value: 'all', label: 'Failures and reviews' },
    { value: 'violation', label: 'Confirmed failures only' },
    { value: 'incomplete', label: 'Needs review only' },
];

export default function IssuesPanel({
    issues,
    loading,
    error,
    stale,
    metrics,
    coverage,
    level,
    onRescan,
    onReveal,
    onExplain,
    onAltText,
    onScreenshot,
    onHear,
    onCopyPrompt,
    onBatchFix,
    batchStatus,
    screenshots,
    speechSupported,
}) {
    const [query, setQuery] = useState('');
    const [severity, setSeverity] = useState('all');
    const [status, setStatus] = useState('all');
    const [category, setCategory] = useState('all');

    const categories = useMemo(() => groupIssuesByCategory(issues), [issues]);

    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return issues.filter((issue) => {
            if (severity !== 'all') {
                const token = severityOf(issue);
                const key = SEVERITY_ORDER.find((k) => token.label.toLowerCase() === k || k === severity);
                if (severityKey(issue) !== severity) return false;
                void key;
            }
            if (status === 'violation' && issue.resultType === 'incomplete') return false;
            if (status === 'incomplete' && issue.resultType !== 'incomplete') return false;
            if (category !== 'all') {
                const tags = issue.tags || [];
                if (!tags.includes(category)) return false;
            }
            if (needle) {
                const haystack = `${issue.id} ${issue.help} ${issue.description || ''} ${(issue.wcagCriteria || []).join(' ')}`.toLowerCase();
                if (!haystack.includes(needle)) return false;
            }
            return true;
        });
    }, [issues, query, severity, status, category]);

    const grouped = useMemo(() => groupIssuesByCategory(filtered), [filtered]);

    const levelGroups = useMemo(() => groupIssuesByLevel(issues), [issues]);
    const summary = useMemo(
        () => summariseConformance(issuesAtOrBelow(levelGroups, level)),
        [levelGroups, level]
    );
    const risk = useMemo(
        () => calculateRiskIndex(issues, metrics?.interactiveElements || 0),
        [issues, metrics]
    );

    const filtersActive = query || severity !== 'all' || status !== 'all' || category !== 'all';

    if (loading) {
        return (
            <div className="as-section">
                <EmptyState title="Scanning this page…" icon="◌">
                    <p className="as-muted">Running axe-core rules and the custom validators.</p>
                </EmptyState>
            </div>
        );
    }

    if (error) {
        return (
            <div className="as-section as-stack">
                <div className="as-notice as-notice-error">
                    <strong>The scan did not finish.</strong>
                    <p style={{ marginTop: 4 }}>{error}</p>
                    <p style={{ marginTop: 6 }}>
                        No conclusion can be drawn about this page from an incomplete scan.
                    </p>
                </div>
                <Button tone="primary" onClick={onRescan}>Try again</Button>
            </div>
        );
    }

    return (
        <>
            <div className="as-section as-stack">
                {stale ? (
                    <div className="as-notice as-notice-warn">
                        <strong>These results may be out of date.</strong>
                        <p style={{ marginTop: 4 }}>The page has changed since the scan ran.</p>
                        <div style={{ marginTop: 8 }}>
                            <Button tone="primary" onClick={onRescan}>Rescan</Button>
                        </div>
                    </div>
                ) : null}

                <ConformanceMeter summary={summary} level={level} riskIndex={risk} />

                {coverage ? (
                    <p className="as-subtle">
                        Automated rules only, at WCAG {coverage.version} Level {level}
                        {coverage.includeBestPractices ? ', best practices included' : ''}.
                        Automated testing covers a minority of success criteria — a clean result is not a
                        conformance claim.
                    </p>
                ) : null}
            </div>

            <div className="as-section as-stack">
                <div className="as-field">
                    <label className="as-label" htmlFor="as-filter-search">Search findings</label>
                    <input
                        id="as-filter-search"
                        type="search"
                        className="as-input"
                        placeholder="Rule name, id or criterion"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </div>

                <div className="as-row" style={{ gap: 8 }}>
                    <div className="as-field" style={{ flex: '1 1 120px' }}>
                        <label className="as-label" htmlFor="as-filter-sev">Severity</label>
                        <select id="as-filter-sev" className="as-select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                            <option value="all">All severities</option>
                            {SEVERITY_ORDER.filter((k) => k !== 'review').map((key) => (
                                <option key={key} value={key}>{key[0].toUpperCase() + key.slice(1)}</option>
                            ))}
                        </select>
                    </div>
                    <div className="as-field" style={{ flex: '1 1 120px' }}>
                        <label className="as-label" htmlFor="as-filter-status">Status</label>
                        <select id="as-filter-status" className="as-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                            {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </div>
                </div>

                <div className="as-field">
                    <label className="as-label" htmlFor="as-filter-cat">Category</label>
                    <select id="as-filter-cat" className="as-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                        <option value="all">All categories</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name} ({c.issues.length})</option>
                        ))}
                    </select>
                </div>

                <p className="as-subtle" aria-live="polite">
                    Showing {filtered.length} of {issues.length} findings
                    {filtersActive ? ' (filtered)' : ''}.
                </p>
            </div>

            <div className="as-section as-stack">
                {issues.length === 0 ? (
                    <EmptyState title="No automated violations found" icon="✓">
                        <p className="as-muted">
                            Nothing failed in the tested scope. Criteria that need human judgement —
                            meaningful alt text, logical focus order, reading level — are not covered
                            by an automated scan.
                        </p>
                    </EmptyState>
                ) : filtered.length === 0 ? (
                    <EmptyState title="No findings match these filters" icon="⌕">
                        <Button onClick={() => { setQuery(''); setSeverity('all'); setStatus('all'); setCategory('all'); }}>
                            Clear filters
                        </Button>
                    </EmptyState>
                ) : (
                    grouped.map((group) => (
                        <Disclosure
                            key={group.id}
                            defaultOpen={grouped.length <= 3}
                            summary={group.name}
                            badge={<span className="as-badge as-badge-meta">{group.issues.length}</span>}
                        >
                            {group.issues.length > 1 ? (
                                <Button
                                    onClick={() => onBatchFix(group)}
                                    disabled={!!batchStatus}
                                >
                                    {batchStatus?.name === group.name
                                        ? `Analysing ${batchStatus.current} of ${batchStatus.total}…`
                                        : `Ask AI about all ${group.issues.length} findings`}
                                </Button>
                            ) : null}

                            {group.issues.map((issue) => (
                                <IssueCard
                                    key={`${issue.id}-${issue.nodes?.[0]?.target?.[0] || ''}`}
                                    issue={issue}
                                    screenshot={screenshots[issue.id]}
                                    speechSupported={speechSupported}
                                    onReveal={onReveal}
                                    onExplain={onExplain}
                                    onAltText={onAltText}
                                    onScreenshot={onScreenshot}
                                    onHear={onHear}
                                    onCopyPrompt={onCopyPrompt}
                                />
                            ))}
                        </Disclosure>
                    ))
                )}
            </div>
        </>
    );
}

function severityKey(issue) {
    if (issue.resultType === 'incomplete') return 'review';
    return issue.impact || 'minor';
}

function IssueCard({
    issue, screenshot, speechSupported,
    onReveal, onExplain, onAltText, onScreenshot, onHear, onCopyPrompt,
}) {
    const key = severityKey(issue);
    const firstTarget = issue.nodes?.[0]?.target?.[0];
    const isImage = /^img\b|image-alt|alt-text/i.test(`${firstTarget || ''} ${issue.id}`);

    return (
        <article className={`as-issue as-issue-${key}`}>
            <div className="as-issue-head">
                <SeverityBadge issue={issue} />
                {issue.wcagLevel ? <span className="as-badge as-badge-meta">Level {issue.wcagLevel}</span> : null}
                {issue.tier === 'advisory' ? <span className="as-badge as-badge-meta">Advisory</span> : null}
                <span className="as-mono as-issue-id">{issue.id}</span>
            </div>

            <h3 className="as-issue-title">{issue.help}</h3>

            {issue.needsReview ? (
                <p className="as-subtle" style={{ marginTop: 4 }}>
                    Automated testing could not decide this — a person needs to confirm it.
                </p>
            ) : null}

            {screenshot ? (
                <div className="as-issue-shot">
                    <img src={screenshot} alt={`Screenshot of the element affected by ${issue.id}`} />
                </div>
            ) : null}

            <div className="as-issue-actions">
                <span className="as-issue-count">
                    {issue.nodes?.length || 0} element{(issue.nodes?.length || 0) === 1 ? '' : 's'}
                </span>
                <Button tone="subtle" onClick={() => onReveal(issue)}>Reveal</Button>
                <Button tone="subtle" onClick={() => onExplain(issue)}>Explain</Button>
                {isImage ? <Button tone="subtle" onClick={() => onAltText(issue)}>Alt text</Button> : null}
                <IconButton label={`Capture a screenshot of the element for ${issue.id}`} onClick={() => onScreenshot(issue)}>
                    <span aria-hidden="true">▣</span>
                </IconButton>
                {speechSupported ? (
                    <IconButton label={`Hear how a screen reader announces the element for ${issue.id}`} onClick={() => onHear(issue)}>
                        <span aria-hidden="true">♪</span>
                    </IconButton>
                ) : null}
                <IconButton label={`Copy a coding-assistant prompt for ${issue.id}`} onClick={() => onCopyPrompt(issue)}>
                    <span aria-hidden="true">⧉</span>
                </IconButton>
            </div>
        </article>
    );
}
