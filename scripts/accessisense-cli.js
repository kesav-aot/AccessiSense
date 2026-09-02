#!/usr/bin/env node

/**
 * AccessiSense CLI.
 *
 * Three things this fixes:
 *
 * 1. Exit codes. CLI_DOCS advertised "Returns appropriate exit codes (1 on
 *    failure) for pipeline integration", but the script only exited non-zero
 *    when it crashed — finding violations exited 0, so the documented GitHub
 *    Actions job passed green on a page full of critical failures.
 *
 * 2. Argument parsing. `args.find(a => a.startsWith('http'))` treated a URL
 *    passed to --output as the scan target, and `args[i+1].toUpperCase()` threw
 *    a TypeError when --wcag was the final argument.
 *
 * 3. Parity. The CLI ran axe only — no custom validators, no keyboard checks,
 *    no incomplete results — while the extension ran all three, so the same URL
 *    produced materially different reports depending on where you ran it. The
 *    shared modules are now bundled and injected into the page, so both
 *    execute the same rules.
 */

// puppeteer and vite are imported lazily inside run()/bundleRules(): both are
// heavy (vite pulls in esbuild), and importing them at module scope made the
// pure helpers below unusable from a test environment and slowed down --help.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import {
    buildAxeConfig,
    getWCAGLevelFromTags,
    getWCAGVersionsFromTags,
    getIntroducedVersion,
    matchesWCAGSelection,
    summariseConformance,
    groupIssuesByLevel,
    issuesAtOrBelow,
    calculateRiskIndex,
} from '../src/utils/wcagConfig.js';
import { buildReportHtml } from '../src/components/ReportGenerator.js';
import { buildCsv } from '../src/components/ReportGenerator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SEVERITY_RANK = { critical: 0, serious: 1, moderate: 2, minor: 3 };

const USAGE = `AccessiSense — accessibility auditing from the command line

Usage
  accessisense <url> [options]

Options
  --wcag <A|AA|AAA>        Conformance level to test        [default: AA]
  --wcag-version <2.0|2.1|2.2>
                           WCAG version                     [default: 2.1]
  --no-best-practices      Exclude advisory findings
  --keyboard               Also run the keyboard checks
  --output <file>          Write a report (.html, .json or .csv)
  --json                   Print JSON to stdout
  --fail-on <level>        Exit 1 when a finding at this severity or worse is
                           present: critical | serious | moderate | minor | none
                                                            [default: serious]
  --exit-zero              Always exit 0, whatever is found
  --timeout <ms>           Page load timeout                [default: 60000]
  --viewport <WxH>         Viewport size                    [default: 1280x800]
  --wait <selector>        Wait for a selector before scanning
  (file:// URLs are accepted, for auditing built HTML in CI)
  --headful                Run a visible browser
  --quiet                  Only print the summary line
  --no-sandbox             Start Chrome without its sandbox. Only for
                           containers that cannot provide one — it weakens the
                           isolation between the scanned page and the host.
                           Detected automatically where the OS forbids a
                           sandbox, so it is rarely needed.
  -h, --help               Show this help

Exit codes
  0  no findings at or above the --fail-on threshold
  1  findings at or above the threshold
  2  the scan could not run (bad arguments, navigation failure, crash)

Examples
  accessisense https://example.com
  accessisense https://example.com --wcag AAA --output report.html
  accessisense https://staging.example.com --fail-on critical --keyboard
`;

/** Parse argv into an options object, reporting bad input rather than throwing. */
export function parseArgs(argv) {
    const options = {
        url: null,
        level: 'AA',
        version: '2.1',
        bestPractices: true,
        keyboard: false,
        output: null,
        json: false,
        failOn: 'serious',
        exitZero: false,
        timeout: 60_000,
        viewport: { width: 1280, height: 800 },
        waitFor: null,
        headful: false,
        quiet: false,
        noSandbox: false,
        help: false,
    };
    const errors = [];

    /** Read the value that follows a flag, or record that it is missing. */
    const valueFor = (flag, index) => {
        const value = argv[index + 1];
        if (value === undefined || value.startsWith('--')) {
            errors.push(`${flag} needs a value.`);
            return null;
        }
        return value;
    };

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];

        if (arg === '-h' || arg === '--help') { options.help = true; continue; }
        if (arg === '--json') { options.json = true; continue; }
        if (arg === '--no-best-practices') { options.bestPractices = false; continue; }
        if (arg === '--keyboard') { options.keyboard = true; continue; }
        if (arg === '--exit-zero') { options.exitZero = true; continue; }
        if (arg === '--headful') { options.headful = true; continue; }
        if (arg === '--quiet') { options.quiet = true; continue; }
        if (arg === '--no-sandbox') { options.noSandbox = true; continue; }

        if (arg === '--wcag') {
            const value = valueFor(arg, i++);
            if (value) {
                const level = value.toUpperCase();
                if (!['A', 'AA', 'AAA'].includes(level)) errors.push(`--wcag must be A, AA or AAA (got "${value}").`);
                else options.level = level;
            }
            continue;
        }

        if (arg === '--wcag-version') {
            const value = valueFor(arg, i++);
            if (value) {
                if (!['2.0', '2.1', '2.2'].includes(value)) errors.push(`--wcag-version must be 2.0, 2.1 or 2.2 (got "${value}").`);
                else options.version = value;
            }
            continue;
        }

        if (arg === '--output') {
            const value = valueFor(arg, i++);
            if (value) {
                const ext = path.extname(value).toLowerCase();
                if (!['.html', '.json', '.csv'].includes(ext)) {
                    errors.push(`--output must end in .html, .json or .csv (got "${value}").`);
                } else options.output = value;
            }
            continue;
        }

        if (arg === '--fail-on') {
            const value = valueFor(arg, i++);
            if (value) {
                const level = value.toLowerCase();
                if (!['critical', 'serious', 'moderate', 'minor', 'none'].includes(level)) {
                    errors.push(`--fail-on must be critical, serious, moderate, minor or none (got "${value}").`);
                } else options.failOn = level;
            }
            continue;
        }

        if (arg === '--timeout') {
            const value = valueFor(arg, i++);
            if (value) {
                const ms = Number(value);
                if (!Number.isFinite(ms) || ms <= 0) errors.push(`--timeout must be a positive number (got "${value}").`);
                else options.timeout = ms;
            }
            continue;
        }

        if (arg === '--viewport') {
            const value = valueFor(arg, i++);
            if (value) {
                const match = /^(\d+)x(\d+)$/i.exec(value);
                if (!match) errors.push(`--viewport must look like 1280x800 (got "${value}").`);
                else options.viewport = { width: Number(match[1]), height: Number(match[2]) };
            }
            continue;
        }

        if (arg === '--wait') {
            const value = valueFor(arg, i++);
            if (value) options.waitFor = value;
            continue;
        }

        if (arg.startsWith('--')) {
            errors.push(`Unknown option "${arg}".`);
            continue;
        }

        // A positional argument is the URL. Only the first one.
        if (options.url === null) options.url = arg;
        else errors.push(`Unexpected extra argument "${arg}".`);
    }

    if (!options.help) {
        if (!options.url) {
            errors.push('A URL is required.');
        } else {
            const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(options.url) ? options.url : `https://${options.url}`;
            try {
                const parsed = new URL(withScheme);
                // file: is allowed so a pipeline can audit built HTML on disk
                // before it is deployed anywhere.
                if (!['http:', 'https:', 'file:'].includes(parsed.protocol)) {
                    errors.push(`Only http, https and file URLs can be scanned (got "${parsed.protocol}").`);
                } else {
                    options.url = parsed.toString();
                }
            } catch {
                errors.push(`"${options.url}" is not a valid URL.`);
            }
        }
    }

    return { options, errors };
}

/**
 * Decide the exit code.
 * @returns {{fail: boolean, reason: string}}
 */
export function evaluateThreshold(issues, failOn) {
    if (failOn === 'none') return { fail: false, reason: 'Threshold is "none".' };

    const limit = SEVERITY_RANK[failOn];
    const triggering = issues.filter((issue) => {
        // Needs-review findings are not confirmed failures, so they never fail
        // a build on their own.
        if (issue.resultType === 'incomplete') return false;
        // Advisory findings are recommendations, not conformance failures.
        if (issue.tier === 'advisory') return false;
        const rank = SEVERITY_RANK[issue.impact];
        return rank !== undefined && rank <= limit;
    });

    return {
        fail: triggering.length > 0,
        reason: triggering.length
            ? `${triggering.length} finding(s) at ${failOn} or worse.`
            : `No findings at ${failOn} or worse.`,
        triggering,
    };
}

/**
 * Bundle the shared rule modules into a single IIFE the browser can evaluate.
 *
 * This is what buys CLI/extension parity: the same CustomValidators and
 * KeyboardTester source runs in both places, rather than the CLI reimplementing
 * a subset with axe alone.
 */
async function bundleRules() {
    const { build } = await import('vite');
    const entry = path.join(os.tmpdir(), `accessisense-rules-${process.pid}.js`);
    fs.writeFileSync(entry, `
import { runAllCustomValidators } from ${JSON.stringify(path.join(ROOT, 'src/content/CustomValidators.js'))};
import { runKeyboardTest } from ${JSON.stringify(path.join(ROOT, 'src/content/KeyboardTester.js'))};
import { getPageMetrics } from ${JSON.stringify(path.join(ROOT, 'src/content/Scanner.js'))};
window.__accessisense = { runAllCustomValidators, runKeyboardTest, getPageMetrics };
`);

    try {
        const result = await build({
            root: ROOT,
            logLevel: 'silent',
            configFile: false,
            build: {
                write: false,
                minify: false,
                lib: { entry, formats: ['iife'], name: '__accessisenseBundle' },
                rollupOptions: {
                    // axe-core is injected separately from node_modules.
                    external: ['axe-core'],
                    output: { globals: { 'axe-core': 'axe' } },
                },
            },
        });

        const output = Array.isArray(result) ? result[0].output : result.output;
        return output.find((chunk) => chunk.type === 'chunk').code;
    } finally {
        fs.rmSync(entry, { force: true });
    }
}

async function run(options) {
    const log = options.quiet || options.json ? () => {} : (...args) => console.log(...args);

    log(`AccessiSense — scanning ${options.url}`);
    log(`Target: WCAG ${options.version} Level ${options.level}${options.bestPractices ? ', advisory findings included' : ''}`);

    let rulesBundle;
    try {
        rulesBundle = await bundleRules();
    } catch (error) {
        throw new Error(`Could not bundle the rule modules: ${error.message}`);
    }

    const axePath = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
    if (!fs.existsSync(axePath)) {
        throw new Error('axe-core was not found in node_modules. Run `npm ci` first.');
    }
    const axeSource = fs.readFileSync(axePath, 'utf8');

    const { launchBrowser } = await import('./launchBrowser.mjs');
    const { browser } = await launchBrowser(
        {
            headless: !options.headful,
            // /dev/shm is small in most containers; without this Chrome crashes
            // on pages with large render surfaces.
            args: ['--disable-dev-shm-usage'],
        },
        { noSandbox: options.noSandbox, quiet: options.json }
    );

    try {
        const page = await browser.newPage();
        await page.setViewport(options.viewport);

        const consoleErrors = [];
        page.on('pageerror', (error) => consoleErrors.push(error.message));

        const response = await page.goto(options.url, {
            waitUntil: 'networkidle2',
            timeout: options.timeout,
        });

        if (!response) throw new Error('Navigation produced no response.');
        if (!response.ok()) {
            throw new Error(`The page returned HTTP ${response.status()}. A failed page cannot be audited.`);
        }

        if (options.waitFor) {
            await page.waitForSelector(options.waitFor, { timeout: options.timeout });
        }

        await page.evaluate(axeSource);
        await page.evaluate(rulesBundle);

        const axeConfig = buildAxeConfig(
            [`wcag-${options.level.toLowerCase()}`],
            options.version,
            options.bestPractices
        );

        // Same rule set as the extension: axe violations, axe incomplete
        // results, and the custom validators.
        const raw = await page.evaluate(async (config, includeAdvisory) => {
            const results = await window.axe.run(document, {
                runOnly: config.runOnly,
                resultTypes: ['violations', 'incomplete'],
            });
            let custom = [];
            try {
                custom = window.__accessisense.runAllCustomValidators({ includeAdvisory });
            } catch (error) {
                return { error: `Custom validators failed: ${error.message}` };
            }
            return {
                violations: results.violations,
                incomplete: results.incomplete,
                passes: (results.passes || []).length,
                custom,
                metrics: window.__accessisense.getPageMetrics(),
                axeVersion: window.axe.version,
            };
        }, axeConfig, options.bestPractices);

        if (raw.error) throw new Error(raw.error);

        const enrich = (item, resultType) => ({
            ...item,
            wcagLevel: getWCAGLevelFromTags(item.tags),
            wcagVersions: getWCAGVersionsFromTags(item.tags),
            introducedVersion: getIntroducedVersion(item.tags),
            tier: (item.tags || []).includes('best-practice') ? 'advisory' : 'wcag',
            resultType,
            needsReview: resultType === 'incomplete',
        });

        const levels = [`wcag-${options.level.toLowerCase()}`];

        // Apply the same selection filter the extension uses, so the two report
        // the same rules for the same page. Without it, custom-validator
        // findings bypassed the level filter entirely and an AAA rule such as
        // 2.5.5 appeared in a Level AA run.
        const issues = [
            ...raw.violations.map((v) => enrich(v, 'violation')),
            ...raw.incomplete.map((v) => ({ ...enrich(v, 'incomplete'), impact: v.impact || 'moderate' })),
            ...raw.custom,
        ].filter((issue) => matchesWCAGSelection(issue, levels, options.bestPractices, options.version));

        let keyboardResults = null;
        if (options.keyboard) {
            log('Running keyboard checks…');
            keyboardResults = await page.evaluate(() => window.__accessisense.runKeyboardTest());
        }

        const grouped = groupIssuesByLevel(issues);
        const summary = summariseConformance(issuesAtOrBelow(grouped, options.level));
        const verdict = evaluateThreshold(issues, options.failOn);

        const result = {
            schemaVersion: 2,
            tool: 'AccessiSense',
            timestamp: new Date().toISOString(),
            url: options.url,
            configuration: {
                level: options.level,
                version: options.version,
                bestPractices: options.bestPractices,
                failOn: options.failOn,
                viewport: options.viewport,
            },
            conformance: summary,
            riskIndex: calculateRiskIndex(issues, raw.metrics?.interactiveElements || 0),
            verdict: { failed: verdict.fail, reason: verdict.reason },
            issues,
            keyboardResults,
            metrics: raw.metrics,
            coverage: {
                version: options.version,
                levels,
                includeBestPractices: options.bestPractices,
                rulesEvaluated: raw.violations.length + raw.incomplete.length + raw.passes,
                axeVersion: raw.axeVersion,
                customValidatorsRun: true,
            },
            pageErrors: consoleErrors,
        };

        // ---------- Output ----------
        if (options.json) {
            console.log(JSON.stringify(result, null, 2));
        } else if (!options.quiet) {
            printReport(result, log);
        }

        if (options.output) {
            const outPath = path.resolve(process.cwd(), options.output);
            const ext = path.extname(outPath).toLowerCase();

            if (ext === '.html') {
                fs.writeFileSync(outPath, buildReportHtml({
                    issues,
                    url: options.url,
                    keyboardResults,
                    metrics: raw.metrics,
                    coverage: result.coverage,
                    level: options.level,
                }));
            } else if (ext === '.csv') {
                fs.writeFileSync(outPath, buildCsv(issues, options.url));
            } else {
                fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
            }
            log(`\nReport written to ${outPath}`);
        }

        // Always print the verdict, even when quiet, so CI logs show why.
        const line = verdict.fail
            ? `FAIL — ${verdict.reason}`
            : `PASS — ${verdict.reason}`;
        console.log(options.json ? '' : `\n${line}`);

        return verdict.fail && !options.exitZero ? 1 : 0;
    } finally {
        await browser.close();
    }
}

function printReport(result, log) {
    const { conformance, issues } = result;
    const violations = issues.filter((i) => i.resultType !== 'incomplete' && i.tier !== 'advisory');
    const advisory = issues.filter((i) => i.tier === 'advisory');
    const review = issues.filter((i) => i.resultType === 'incomplete');

    log('');
    log(`  Failing success criteria  ${conformance.failingCriteria.length}`);
    if (conformance.failingCriteria.length) log(`                            ${conformance.failingCriteria.join(', ')}`);
    log(`  Failing rules             ${violations.length}`);
    log(`  Elements affected         ${conformance.occurrences}`);
    log(`  Needs human review        ${review.length}`);
    log(`  Advisory                  ${advisory.length}`);
    if (result.riskIndex !== null) log(`  Risk index                ${result.riskIndex}/100 (AccessiSense metric, not a WCAG score)`);
    if (result.keyboardResults) log(`  Keyboard score            ${result.keyboardResults.overallScore}/100`);
    log('');

    const ordered = [...violations].sort(
        (a, b) => (SEVERITY_RANK[a.impact] ?? 9) - (SEVERITY_RANK[b.impact] ?? 9)
    );

    for (const issue of ordered) {
        log(`  [${(issue.impact || 'unknown').toUpperCase()}] ${issue.help}`);
        log(`    rule       ${issue.id}`);
        if (issue.wcagCriteria?.length) log(`    criteria   ${issue.wcagCriteria.join(', ')}`);
        log(`    elements   ${issue.nodes?.length || 0}`);
        if (issue.nodes?.[0]?.target) log(`    first      ${[].concat(issue.nodes[0].target).join(' ')}`);
        if (issue.helpUrl) log(`    reference  ${issue.helpUrl}`);
        log('');
    }

    if (review.length) {
        log(`  ${review.length} finding(s) need human review and do not affect the exit code:`);
        for (const issue of review) log(`    - ${issue.id}: ${issue.help}`);
        log('');
    }

    log('  Automated testing covers a minority of WCAG success criteria.');
    log('  A passing result is not a conformance claim.');
}

// ---------- Entry point ----------

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));

if (isMain) {
    const { options, errors } = parseArgs(process.argv.slice(2));

    if (options.help) {
        console.log(USAGE);
        process.exit(0);
    }

    if (errors.length) {
        console.error('AccessiSense could not start:\n');
        for (const error of errors) console.error(`  - ${error}`);
        console.error(`\nRun with --help for usage.`);
        // 2 distinguishes "could not run" from "found problems".
        process.exit(2);
    }

    run(options)
        .then((code) => process.exit(code))
        .catch((error) => {
            console.error(`\nThe scan could not run: ${error.message}`);
            if (process.env.ACCESSISENSE_DEBUG) console.error(error.stack);
            process.exit(2);
        });
}
