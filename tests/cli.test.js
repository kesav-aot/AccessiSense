import { describe, it, expect } from 'vitest';
import { parseArgs, evaluateThreshold } from '../scripts/accessisense-cli.js';

describe('argument parsing (F-19)', () => {
    it('does not treat a URL passed to --output as the scan target', () => {
        // `args.find(a => a.startsWith('http'))` picked whichever argument came
        // first, so this silently scanned the wrong thing.
        const { options, errors } = parseArgs(['https://real.example', '--output', 'report.html']);
        expect(errors).toEqual([]);
        expect(options.url).toBe('https://real.example/');
        expect(options.output).toBe('report.html');
    });

    it('reports a missing value instead of throwing', () => {
        // `args[i + 1].toUpperCase()` threw a TypeError here.
        const { errors } = parseArgs(['https://x.com', '--wcag']);
        expect(errors.some((e) => e.includes('--wcag needs a value'))).toBe(true);
    });

    it('rejects an invalid conformance level', () => {
        const { errors } = parseArgs(['https://x.com', '--wcag', 'AAAA']);
        expect(errors.some((e) => e.includes('--wcag must be'))).toBe(true);
    });

    it('rejects an invalid WCAG version', () => {
        const { errors } = parseArgs(['https://x.com', '--wcag-version', '3.0']);
        expect(errors.some((e) => e.includes('--wcag-version must be'))).toBe(true);
    });

    it('rejects an unknown option rather than ignoring it', () => {
        const { errors } = parseArgs(['https://x.com', '--nope']);
        expect(errors.some((e) => e.includes('Unknown option "--nope"'))).toBe(true);
    });

    it('rejects an unsupported output extension', () => {
        const { errors } = parseArgs(['https://x.com', '--output', 'out.txt']);
        expect(errors.some((e) => e.includes('--output must end in'))).toBe(true);
    });

    it('requires a URL', () => {
        const { errors } = parseArgs(['--json']);
        expect(errors.some((e) => e.includes('A URL is required'))).toBe(true);
    });

    it('adds a missing scheme', () => {
        expect(parseArgs(['example.com']).options.url).toBe('https://example.com/');
    });

    it('accepts file URLs, for auditing built HTML in CI', () => {
        const { options, errors } = parseArgs(['file:///tmp/index.html']);
        expect(errors).toEqual([]);
        expect(options.url).toBe('file:///tmp/index.html');
    });

    it('rejects a javascript: URL', () => {
        const { errors } = parseArgs(['javascript:alert(1)']);
        expect(errors.some((e) => e.includes('Only http, https and file'))).toBe(true);
    });

    it('rejects a second positional argument', () => {
        const { errors } = parseArgs(['https://a.com', 'https://b.com']);
        expect(errors.some((e) => e.includes('Unexpected extra argument'))).toBe(true);
    });

    it('parses a viewport', () => {
        expect(parseArgs(['https://x.com', '--viewport', '390x844']).options.viewport)
            .toEqual({ width: 390, height: 844 });
    });

    it('rejects a malformed viewport', () => {
        const { errors } = parseArgs(['https://x.com', '--viewport', 'big']);
        expect(errors.some((e) => e.includes('--viewport must look like'))).toBe(true);
    });

    it('rejects a non-numeric timeout', () => {
        const { errors } = parseArgs(['https://x.com', '--timeout', 'soon']);
        expect(errors.some((e) => e.includes('--timeout must be'))).toBe(true);
    });

    it('defaults --fail-on to serious', () => {
        expect(parseArgs(['https://x.com']).options.failOn).toBe('serious');
    });

    it('accepts every documented flag together', () => {
        const { options, errors } = parseArgs([
            'https://x.com', '--wcag', 'AAA', '--wcag-version', '2.2',
            '--no-best-practices', '--keyboard', '--json', '--exit-zero',
            '--fail-on', 'critical', '--output', 'r.json',
            '--timeout', '5000', '--viewport', '800x600', '--wait', '#app',
            '--quiet',
        ]);
        expect(errors).toEqual([]);
        expect(options).toMatchObject({
            level: 'AAA', version: '2.2', bestPractices: false, keyboard: true,
            json: true, exitZero: true, failOn: 'critical', output: 'r.json',
            timeout: 5000, waitFor: '#app', quiet: true,
        });
    });

    it('shows help without demanding a URL', () => {
        const { options, errors } = parseArgs(['--help']);
        expect(options.help).toBe(true);
        expect(errors).toEqual([]);
    });
});

describe('exit threshold (F-19)', () => {
    const issue = (over = {}) => ({ id: 'r', impact: 'serious', tier: 'wcag', nodes: [{}], ...over });

    it('fails on a finding at the threshold', () => {
        // The old CLI exited 0 here, so the documented CI job passed green on a
        // page full of critical failures.
        expect(evaluateThreshold([issue({ impact: 'critical' })], 'serious').fail).toBe(true);
    });

    it('fails on a finding worse than the threshold', () => {
        expect(evaluateThreshold([issue({ impact: 'critical' })], 'moderate').fail).toBe(true);
    });

    it('passes when findings are below the threshold', () => {
        expect(evaluateThreshold([issue({ impact: 'minor' })], 'serious').fail).toBe(false);
    });

    it('passes a clean page', () => {
        expect(evaluateThreshold([], 'critical').fail).toBe(false);
    });

    it('never fails on --fail-on none', () => {
        expect(evaluateThreshold([issue({ impact: 'critical' })], 'none').fail).toBe(false);
    });

    it('does not fail a build on needs-review findings', () => {
        // Unconfirmed findings are not defects; failing on them would make the
        // gate untrustworthy.
        const review = issue({ impact: 'critical', resultType: 'incomplete' });
        expect(evaluateThreshold([review], 'critical').fail).toBe(false);
    });

    it('does not fail a build on advisory findings', () => {
        const advisory = issue({ impact: 'serious', tier: 'advisory' });
        expect(evaluateThreshold([advisory], 'serious').fail).toBe(false);
    });

    it('explains the verdict either way', () => {
        expect(evaluateThreshold([issue()], 'serious').reason).toMatch(/1 finding/);
        expect(evaluateThreshold([], 'serious').reason).toMatch(/No findings/);
    });

    it('counts only the triggering findings', () => {
        const verdict = evaluateThreshold(
            [issue({ impact: 'critical' }), issue({ impact: 'minor' }), issue({ impact: 'serious' })],
            'serious'
        );
        expect(verdict.triggering).toHaveLength(2);
    });
});
