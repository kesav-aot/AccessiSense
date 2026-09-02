import { describe, it, expect } from 'vitest';
import { escapeHtml, safeUrl, renderIssue, renderSinglePageReport, renderMultiPageReport } from '../src/components/reportTemplate.js';
import { buildCsv, csvCell } from '../src/components/ReportGenerator.js';
import { normaliseUrl, mergeViewportIssues } from '../src/components/MultiPageScanner.js';

const issue = (over = {}) => ({
    id: 'image-alt',
    help: 'Images must have alternate text',
    description: 'A missing alt attribute leaves the image unlabelled.',
    impact: 'critical',
    wcagLevel: 'A',
    tags: ['wcag2a', 'wcag111'],
    wcagCriteria: ['1.1.1'],
    helpUrl: 'https://dequeuniversity.com/rules/axe/4.8/image-alt',
    nodes: [{ target: ['img#hero'], html: '<img id="hero" src="a.png">', failureSummary: 'No alt attribute.' }],
    ...over,
});

describe('escaping', () => {
    it('escapes angle brackets and quotes', () => {
        expect(escapeHtml('<script>"x"</script>')).toBe('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
    });

    it('renders empty for null', () => {
        expect(escapeHtml(null)).toBe('');
        expect(escapeHtml(undefined)).toBe('');
    });
});

describe('safeUrl (F-50)', () => {
    it('rejects a javascript: URL', () => {
        expect(safeUrl('javascript:alert(1)')).toBe('');
    });

    it('rejects a data: URL', () => {
        expect(safeUrl('data:text/html,<script>x</script>')).toBe('');
    });

    it('accepts https', () => {
        expect(safeUrl('https://example.com/a')).toBe('https://example.com/a');
    });

    it('rejects undefined, so no href="undefined" is emitted', () => {
        expect(safeUrl(undefined)).toBe('');
        expect(safeUrl('undefined')).toBe('');
    });
});

describe('renderIssue', () => {
    it('omits the Learn more link when there is no helpUrl', () => {
        // Custom-validator findings had no helpUrl, so the report emitted
        // href="undefined".
        const html = renderIssue(issue({ helpUrl: null }));
        expect(html).not.toContain('undefined');
        expect(html).not.toContain('How to fix this');
    });

    it('links when a helpUrl is present', () => {
        expect(renderIssue(issue())).toContain('How to fix this');
    });

    it('conveys severity with a glyph and a word, not colour alone', () => {
        const html = renderIssue(issue({ impact: 'critical' }));
        expect(html).toContain('Critical');
        expect(html).toContain('▲');
    });

    it('renders minor consistently with the shared token map', () => {
        // The panel showed minor as yellow while the report showed it blue.
        const html = renderIssue(issue({ impact: 'minor' }));
        expect(html).toContain('Minor');
        expect(html).toContain('sev-minor');
    });

    it('labels needs-review findings distinctly', () => {
        const html = renderIssue(issue({ resultType: 'incomplete' }));
        expect(html).toContain('Needs review');
    });

    it('escapes attacker-controlled markup from the scanned page', () => {
        const html = renderIssue(issue({
            help: '<img src=x onerror=alert(1)>',
            nodes: [{ target: ['<script>'], html: '<script>alert(1)</script>' }],
        }));
        // No live tag may survive: the payload must appear only in escaped form,
        // where it cannot execute.
        expect(html).not.toContain('<script>');
        expect(html).not.toContain('<img src=x');
        expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });

    it('rejects a non-image screenshot payload', () => {
        const html = renderIssue(issue({
            nodes: [{ target: ['img'], screenshot: 'javascript:alert(1)' }],
        }));
        expect(html).not.toContain('javascript:');
    });

    it('accepts a genuine screenshot data URL', () => {
        const html = renderIssue(issue({
            nodes: [{ target: ['img'], screenshot: 'data:image/png;base64,iVBORw0KGgo=' }],
        }));
        expect(html).toContain('data:image/png;base64');
    });

    it('caps rendered occurrences and says how many remain', () => {
        const nodes = Array.from({ length: 40 }, (_, i) => ({ target: [`div:nth-child(${i})`] }));
        const html = renderIssue(issue({ nodes }));
        expect(html).toContain('and 15 more');
    });
});

describe('single-page report (F-08)', () => {
    it('reports failing criteria rather than a percentage', () => {
        const html = renderSinglePageReport({ issues: [issue()], url: 'https://x.com' });
        expect(html).toContain('success criteria failing');
        expect(html).not.toMatch(/Compliance Score/i);
    });

    it('states that a clean automated result is not a conformance claim', () => {
        const html = renderSinglePageReport({ issues: [], url: 'https://x.com', coverage: { version: '2.1', levels: ['wcag-aa'] } });
        expect(html).toContain('not a conformance claim');
    });

    it('separates needs-review findings from failures', () => {
        const html = renderSinglePageReport({
            issues: [issue(), issue({ id: 'video-caption', resultType: 'incomplete' })],
            url: 'https://x.com',
        });
        expect(html).toContain('Needs human review (1)');
    });

    it('states the keyboard score basis', () => {
        const html = renderSinglePageReport({
            issues: [],
            keyboardResults: { overallScore: 82, scoreBasis: 'Severity-weighted issues per focusable element.', tests: {}, totalIssues: 0 },
        });
        expect(html).toContain('Severity-weighted issues per focusable element');
    });

    it('labels AI output as interpretation, not measurement', () => {
        const html = renderSinglePageReport({
            issues: [issue()],
            aiInsights: { summary: 'Focus on labels.', priorities: ['Fix alt text'], provider: 'gemini' },
        });
        expect(html).toContain('interpretation, not');
    });

    it('produces a well-formed document', () => {
        const html = renderSinglePageReport({ issues: [issue()], url: 'https://x.com' });
        expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
        expect(html).toContain('<html lang="en">');
        expect(html.trimEnd().endsWith('</html>')).toBe(true);
    });
});

describe('multi-page report (F-13)', () => {
    const good = (url) => ({
        url, runId: 'r1', timestamp: new Date().toISOString(),
        viewports: [{ name: 'Desktop', dimensions: '1440x900', issues: [issue()] }],
        warnings: [],
    });
    const bad = (url, error) => ({
        url, runId: 'r1', timestamp: new Date().toISOString(),
        viewports: [], error, warnings: [],
    });

    it('renders a failed page as failed, not as a clean page', () => {
        const html = renderMultiPageReport([bad('https://x.com/a', 'Page did not finish loading within 30s.')]);
        expect(html).toContain('Not scanned');
        expect(html).toContain('Page did not finish loading');
        expect(html).toContain('No accessibility conclusion can be drawn');
    });

    it('warns at the top when any page failed', () => {
        const html = renderMultiPageReport([good('https://x.com/a'), bad('https://x.com/b', 'boom')]);
        expect(html).toContain('1 of 2 pages could not be scanned');
        expect(html).toContain('An unscanned page is not a passing page');
    });

    it('excludes failed pages from the aggregate counts', () => {
        const onlyGood = renderMultiPageReport([good('https://x.com/a')]);
        const withFailure = renderMultiPageReport([good('https://x.com/a'), bad('https://x.com/b', 'boom')]);
        // "1 of 1" vs "1 of 2" scanned, but the same finding totals.
        expect(onlyGood).toContain('1 of 1 page');
        expect(withFailure).toContain('1 of 2 pages scanned successfully');
    });

    it('does not throw on a malformed URL', () => {
        // `new URL(result.url)` used to throw and take the whole report down.
        expect(() => renderMultiPageReport([bad('not a url', 'invalid')])).not.toThrow();
    });

    it('surfaces per-page warnings about window clamping', () => {
        const page = good('https://x.com/a');
        page.warnings = ['Mobile: the window could not be sized to 375px (the OS clamped it to 500px), so this is an approximation.'];
        const html = renderMultiPageReport([page]);
        expect(html).toContain('Partial results');
        expect(html).toContain('clamped it to 500px');
    });

    it('handles an empty run', () => {
        expect(renderMultiPageReport([])).toContain('No results were stored');
    });
});

describe('CSV export (F-49)', () => {
    it('prefixes formula-injection payloads', () => {
        // The value comes from the scanned page's own markup.
        expect(csvCell('=HYPERLINK("http://evil","click")')).toBe('"\'=HYPERLINK(""http://evil"",""click"")"');
        expect(csvCell('+1+1')).toBe(`"'+1+1"`);
        expect(csvCell('-2')).toBe(`"'-2"`);
        expect(csvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    });

    it('does not prefix ordinary text', () => {
        expect(csvCell('Images must have alternate text')).toBe('"Images must have alternate text"');
    });

    it('doubles embedded quotes', () => {
        expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    });

    it('flattens newlines so rows do not break', () => {
        expect(csvCell('a\nb')).toBe('"a b"');
    });

    it('starts with a UTF-8 BOM so Excel reads it correctly', () => {
        expect(buildCsv([issue()], 'https://x.com').charCodeAt(0)).toBe(0xfeff);
    });

    it('includes a page URL column', () => {
        const csv = buildCsv([issue()], 'https://x.com/page');
        expect(csv).toContain('Page URL');
        expect(csv).toContain('https://x.com/page');
    });

    it('records status so needs-review rows are distinguishable', () => {
        const csv = buildCsv([issue({ resultType: 'incomplete' })], '');
        expect(csv).toContain('Needs review');
    });

    it('emits one row per affected element', () => {
        const csv = buildCsv([issue({ nodes: [{ target: ['a'] }, { target: ['b'] }] })], '');
        // header + 2 rows
        expect(csv.trimEnd().split('\r\n')).toHaveLength(3);
    });

    it('uses CRLF line endings', () => {
        expect(buildCsv([issue()], '')).toContain('\r\n');
    });
});

describe('URL validation (F-13)', () => {
    it('adds a missing scheme', () => {
        expect(normaliseUrl('example.com').url).toBe('https://example.com/');
    });

    it('rejects a javascript: URL', () => {
        expect(normaliseUrl('javascript:alert(1)').ok).toBe(false);
    });

    it('rejects a chrome: URL', () => {
        expect(normaliseUrl('chrome://settings').ok).toBe(false);
    });

    it('rejects empty input', () => {
        expect(normaliseUrl('   ').ok).toBe(false);
    });

    it('accepts a normal https URL', () => {
        expect(normaliseUrl('https://example.com/a?b=c').ok).toBe(true);
    });
});

describe('viewport merge', () => {
    it('keeps one entry per rule, preferring the widest node set', () => {
        const merged = mergeViewportIssues([
            { issues: [issue({ nodes: [{ target: ['a'] }] })] },
            { issues: [issue({ nodes: [{ target: ['a'] }, { target: ['b'] }] })] },
        ]);
        expect(merged).toHaveLength(1);
        expect(merged[0].nodes).toHaveLength(2);
    });

    it('handles viewports with no issues', () => {
        expect(mergeViewportIssues([{ issues: [] }, {}])).toEqual([]);
    });
});
