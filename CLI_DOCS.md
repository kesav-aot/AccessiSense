# AccessiSense CLI

The AccessiSense CLI allows you to run automated accessibility audits from your terminal or CI/CD pipelines using Headless Chrome.

## Features

- **Automated Scanning**: Uses Puppeteer (Headless Chrome) to render pages and run scans.
- **Configurable**: Specify WCAG Levels (A, AA, AAA) and Versions (2.0, 2.1, 2.2).
- **Reports**: Generates detailed JSON and HTML reports.
- **CI/CD Ready**: Returns appropriate exit codes (1 on failure) for pipeline integration.
- **Offline / Isolated**: Injects local `axe-core` library, falling back to CDN only if necessary.

## Installation

Ensure dependencies are installed:

```bash
npm install
```

## Usage

Run the CLI script using node:

```bash
node scripts/accessisense-cli.js <url> [options]
```

### Options

| Option | Description | Default |
|--------|-------------|---------|
| `<url>` | The URL to scan (required) | - |
| `--json` | Output JSON result summary to stdout | `false` |
| `--output <file>` | Save full report to file (`.json` or `.html`) | - |
| `--wcag <level>` | WCAG Conformance Level (`A`, `AA`, `AAA`) | `AA` |
| `--wcag-version <v>` | WCAG Version (`2.0`, `2.1`, `2.2`) | `2.1` |

### Examples

**Basic Scan (Defaults to AA, 2.1)**
```bash
node scripts/accessisense-cli.js https://example.com
```

**Strict Compliance Scan (AAA, 2.2) with HTML Report**
```bash
node scripts/accessisense-cli.js https://example.com --wcag AAA --wcag-version 2.2 --output report.html
```

**JSON Output for CI Pipelines**
```bash
node scripts/accessisense-cli.js https://example.com --json --output scan-results.json
```

## Integration with CI (GitHub Actions Example)

```yaml
steps:
  - uses: actions/checkout@v3
  - uses: actions/setup-node@v3
  - run: npm ci
  - name: Run Accessibility Audit
    run: node scripts/accessisense-cli.js https://staging.example.com --wcag AA --output report.html
  - uses: actions/upload-artifact@v3
    if: always()
    with:
      name: accessibility-report
      path: report.html
```
