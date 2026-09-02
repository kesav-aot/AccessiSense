# AccessiSense CLI

Accessibility auditing from a terminal or a CI pipeline, using headless Chrome.

It runs the **same rules as the extension**: axe-core, the custom validators, and
optionally the keyboard checks. The rule modules are bundled and injected into the page,
so a fix verified in CI behaves the same way in the panel.

## Requirements

Node 20.19+ and the project's dependencies:

```bash
npm ci
```

Puppeteer is a runtime dependency, so `npm ci --omit=dev` still gives you a working CLI.

## Usage

```bash
node scripts/accessisense-cli.js <url> [options]

# or, once linked
npx accessisense <url> [options]
```

### Options

| Option | Description | Default |
| --- | --- | --- |
| `<url>` | Page to scan. `http:`, `https:` and `file:` are accepted. A missing scheme becomes `https://`. | required |
| `--wcag <A\|AA\|AAA>` | Conformance level to test. Cumulative: AA includes A. | `AA` |
| `--wcag-version <2.0\|2.1\|2.2>` | WCAG version. Rules introduced later are excluded. | `2.1` |
| `--no-best-practices` | Exclude advisory findings. | off |
| `--keyboard` | Also run the keyboard checks. | off |
| `--output <file>` | Write a report. `.html`, `.json` or `.csv`. | — |
| `--json` | Print the full result as JSON to stdout. | off |
| `--fail-on <level>` | Exit 1 when a conformance failure at this severity or worse is present. One of `critical`, `serious`, `moderate`, `minor`, `none`. | `serious` |
| `--exit-zero` | Always exit 0, whatever is found. | off |
| `--timeout <ms>` | Page load timeout. | `60000` |
| `--viewport <WxH>` | Viewport size, e.g. `390x844`. | `1280x800` |
| `--wait <selector>` | Wait for a selector before scanning. Useful for single-page apps. | — |
| `--headful` | Run a visible browser. | off |
| `--quiet` | Print only the verdict line. | off |
| `--no-sandbox` | Start Chrome without its sandbox. See below. | off |
| `-h`, `--help` | Show usage. | — |

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | No conformance failures at or above the `--fail-on` threshold. |
| `1` | Conformance failures at or above the threshold. |
| `2` | The scan could not run: bad arguments, navigation failure, a non-OK HTTP status, or a crash. |

**Needs-review and advisory findings never affect the exit code.** A heuristic that a
person has not confirmed is not a defect, and gating a build on one makes the gate
untrustworthy. Both are still printed and included in reports.

Exit code `2` is deliberately distinct from `1`: a pipeline should treat "the audit
could not run" differently from "the audit found problems".

## Examples

```bash
# Quick look
node scripts/accessisense-cli.js https://example.com

# Strict gate for a release branch
node scripts/accessisense-cli.js https://staging.example.com \
  --wcag AA --fail-on critical --keyboard --output report.html

# Audit built output before deploying
node scripts/accessisense-cli.js "file://$PWD/dist/index.html" --output report.json

# Report without gating
node scripts/accessisense-cli.js https://example.com --fail-on none --output report.html

# Wait for an SPA to render
node scripts/accessisense-cli.js https://app.example.com --wait "[data-app-ready]"

# Machine-readable output for another tool
node scripts/accessisense-cli.js https://example.com --json | jq '.conformance.failingCriteria'
```

## Output shape

`--json` and `--output *.json` produce:

```jsonc
{
  "schemaVersion": 2,
  "tool": "AccessiSense",
  "timestamp": "2026-09-01T12:00:00.000Z",
  "url": "https://example.com/",
  "configuration": { "level": "AA", "version": "2.1", "bestPractices": true, "failOn": "serious", "viewport": {} },
  "conformance": {
    "passed": false,
    "failingRules": 4,
    "failingCriteria": ["1.1.1", "1.4.3"],   // sorted numerically
    "occurrences": 12,
    "needsReview": 2,
    "bySeverity": { "critical": 1, "serious": 3, "moderate": 0, "minor": 0 }
  },
  "riskIndex": 78,                             // AccessiSense's own metric, not a WCAG score
  "verdict": { "failed": true, "reason": "4 finding(s) at serious or worse." },
  "issues": [ /* axe-shaped findings, each with tier and resultType */ ],
  "keyboardResults": null,                     // populated with --keyboard
  "metrics": { "totalElements": 0, "interactiveElements": 0, "domDepth": 0 },
  "coverage": { "rulesEvaluated": 91, "axeVersion": "4.13.0", "customValidatorsRun": true },
  "pageErrors": []                             // uncaught page errors seen during the scan
}
```

Each entry in `issues` carries:

- `tier` — `"wcag"` for a conformance failure, `"advisory"` for a recommendation.
- `resultType` — `"violation"` or `"incomplete"` (needs review).
- `wcagCriteria` — the success criteria it maps to.
- `wcagLevel` — `"A"`, `"AA"`, `"AAA"`, or `null` for advisory findings.
- `helpUrl` — documentation for the rule.

`riskIndex` is a severity-weighted defect density, inverted so higher is better. It is
useful for spotting a trend across runs. It is **not** a conformance measure and should
not be reported as one.

## CSV output

`--output *.csv` writes one row per affected element, with a UTF-8 BOM so Excel reads it
correctly. Cell values that begin `=`, `+`, `-` or `@` are prefixed with `'`, because
they are sourced from the scanned page and would otherwise be evaluated as spreadsheet
formulas.

## GitHub Actions

```yaml
name: Accessibility

on: [pull_request]

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: '.nvmrc'
          cache: npm

      - run: npm ci

      - name: Audit staging
        run: |
          node scripts/accessisense-cli.js https://staging.example.com \
            --wcag AA --keyboard --fail-on serious --output report.html

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: accessibility-report
          path: report.html
```

`if: always()` matters — you want the report even when the step fails, which is exactly
when you need it.

To report without blocking while a backlog is being worked through, add `--exit-zero`
and tighten to `--fail-on critical` once the critical findings are cleared.

## Chrome's sandbox

Chrome's sandbox is what stops a compromised renderer reaching the rest of the
machine, and this tool loads arbitrary untrusted pages — so it is left **on**.

Some environments cannot provide it. Ubuntu 23.10+ and the container images
built on it restrict unprivileged user namespaces through AppArmor, and Chrome
aborts at startup with `No usable sandbox`. The CLI detects that specific
failure, retries without the sandbox, and prints a warning saying so.

If you would rather keep the sandbox — the better option — allow user
namespaces on the host:

```bash
sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0
```

To skip the sandbox deliberately (a disposable CI container, for instance), pass
`--no-sandbox` or set `ACCESSISENSE_NO_SANDBOX=1`. Avoid it on a workstation.

## Notes

- The first run bundles the rule modules with Vite, which takes a second or two. It is
  in-memory; nothing is written to your project.
- A non-OK HTTP status is an error, not a clean page: a 404 exits `2` rather than
  reporting zero findings.
- Automated testing covers a minority of WCAG success criteria. Exit code `0` means
  nothing was detected at the chosen threshold — not that the page conforms.
