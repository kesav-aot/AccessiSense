# AccessiSense — architecture and contributor guide

User-facing documentation is in [README.md](README.md); the CLI reference is in
[CLI_DOCS.md](CLI_DOCS.md). This document covers how the code is organised and how to
extend it.

---

## Contents

1. [Design principles](#design-principles)
2. [Module layout](#module-layout)
3. [How a scan runs](#how-a-scan-runs)
4. [The finding shape](#the-finding-shape)
5. [Conformance and scoring](#conformance-and-scoring)
6. [Extension contexts and messaging](#extension-contexts-and-messaging)
7. [The AI layer](#the-ai-layer)
8. [Design tokens and UI primitives](#design-tokens-and-ui-primitives)
9. [Adding a rule](#adding-a-rule)
10. [Adding an AI provider](#adding-an-ai-provider)
11. [Testing](#testing)
12. [Known limitations and open work](#known-limitations-and-open-work)

---

## Design principles

Four rules shape most of the decisions in this codebase.

### 1. Never report a number you cannot defend

If a value is shown to a user, its basis must be stated and derivable. WCAG conformance
is pass/fail per success criterion, so that is what gets reported: which criteria fail,
how many elements are affected, how many findings need review. Where a single trend
number is genuinely useful (the History view), it is labelled as AccessiSense's own
metric with its formula documented, never as "compliance".

### 2. A false positive costs more than a miss

One critical finding on correct markup teaches a developer to distrust the whole list.
Every rule that cannot be decided from markup alone is tiered:

| Tier | Meaning | Affects CI gate |
| --- | --- | --- |
| `tier: 'wcag'`, `resultType: 'violation'` | A success criterion is failing | yes |
| `resultType: 'incomplete'` | Heuristic; a human must confirm | no |
| `tier: 'advisory'` | Recommendation, no criterion behind it | no |

Normative exceptions are implemented, not approximated — see `validateTouchTargets()`,
which applies 2.5.8's spacing, inline and user-agent-control exceptions.

### 3. Read, never write

Validators and keyboard checks may read the DOM and computed styles. They may not focus,
click, scroll or mutate anything. Focusing an element scrolls the page, fires the site's
handlers and steals focus from the user; a check that does this is not an observation, it
is an intervention.

The one exception is remediation, which is explicitly user-initiated, shows a diff,
requires confirmation, and is undoable.

### 4. Say when the evidence is incomplete

Cross-origin stylesheets cannot be read. Window sizes get clamped by the OS. A page can
fail to load. In each case the result says so rather than silently reporting a pass — an
unverifiable check is not a passing check.

---

## Module layout

```
src/
  design/
    tokens.js            Colour, type scale, severity map. Single source of truth.
  utils/
    dom.js               getSelector, getAccessibleName, isVisible, isKeyboardFocusable
    wcagConfig.js        Levels, versions, tag maps, conformance summary, filtering
    storage.js           Scan history + regression diffing
    scanStorage.js       IndexedDB for multi-page runs
  content/
    index.jsx            Content-script bootstrap. Tiny; lazy-loads everything else.
    mount.jsx            Creates the shadow root and mounts the panel.
    Sidebar.jsx          Panel shell: state and orchestration.
    Scanner.js           axe-core invocation, enrichment, filtering
    CustomValidators.js  Nine validators for what axe does not cover
    KeyboardTester.js    Ten keyboard checks + weighted scoring
    Highlighter.js       Element overlays, repositioned on scroll/resize/mutation
    ScreenReaderSimulator.js  Announcement preview
    ScreenshotService.js html2canvas wrapper (loaded on demand)
    panels/              IssuesPanel, HistoryPanel, SimulationPanel, ViewportPanel, IssueDialog
  ui/
    primitives.jsx       Dialog, Field, Tabs, Announcer, Toggle, Disclosure, ...
    panel.css            Token-driven stylesheet, light and dark
  background/
    index.js             Service worker: ONE message router
    aiService.js         Feature layer for the AI capabilities
    download.js          chrome.downloads, chunked encoding
    ai/
      providers.js       One Provider interface, four implementations
      prompts.js         Every prompt, in one place
      json.js            One JSON extractor + remediation validation
      redact.js          Redaction applied before anything leaves the browser
  components/
    MultiPageScanner.js  Multi-URL crawl orchestration
    reportTemplate.js    HTML rendering for both report shapes
    ReportGenerator.js   Export payloads (HTML / JSON / CSV)
scripts/
  accessisense-cli.js    Puppeteer CLI
  make-icons.mjs         Generates the PNG icons
tests/                   Vitest suites + HTML fixtures
```

### Dependency direction

`design/` and `utils/` depend on nothing in the project. `content/` and `components/`
depend on those. `ui/` depends only on `design/`. Nothing in `utils/` imports
`chrome.*` unconditionally, which is what lets the Node CLI reuse the same
filtering and conformance logic.

`utils/wcagConfig.js` in particular is deliberately dependency-free: it holds
`matchesWCAGSelection()`, so the CLI can apply exactly the same level and version
filter as the extension without loading axe-core.

---

## How a scan runs

```
Sidebar.handleScan()
  └─ Scanner.runScan(config)
       ├─ buildAxeConfig(levels, version, bestPractices)   → the axe tag set
       ├─ axe.run(context, config)                          → violations + incomplete
       ├─ runAllCustomValidators({ includeAdvisory })       → custom findings
       ├─ enrich each: wcagLevel, versions, tier, resultType
       ├─ filter through matchesWCAGSelection()
       └─ getPageMetrics()                                  → coverage denominators
```

Two details worth knowing:

**In-flight scans are keyed by config.** `runScan` deduplicates concurrent calls, but
only for the same configuration, and each promise only ever clears its own map entry.
A scan for a different configuration is never served a cached result for the wrong one.

**A timeout rejects.** The 30-second guard races `axe.run` and rejects, so the caller is
told the scan did not finish. Returning an empty issue list would be indistinguishable
from a clean page.

The CLI follows the same sequence, with the rule modules bundled by Vite into an IIFE and
injected via `page.evaluate`.

---

## The finding shape

Everything downstream — the panel, the reports, the CSV, the CLI — consumes one shape,
modelled on axe-core's:

```js
{
  id: 'empty-link',
  help: 'Link has no accessible text',        // generic rule text, no per-element data
  description: 'A link with no accessible name is announced only as "link"...',
  impact: 'critical',                          // critical | serious | moderate | minor
  tier: 'wcag',                                // 'wcag' | 'advisory'
  resultType: 'violation',                     // 'violation' | 'incomplete'
  needsReview: false,
  wcagCriteria: ['2.4.4', '4.1.2'],
  wcagLevel: 'A',
  helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/...',
  tags: ['custom-validator', 'wcag', 'wcag244', 'wcag412'],
  source: 'custom-validator',
  nodes: [
    {
      target: ['a.nav-link:nth-of-type(2)'],   // verified unique
      html: '<a class="nav-link" href="/x">...',
      failureSummary: 'Per-element detail belongs here.',
      screenshot: null,                        // optional data URL
    },
  ],
}
```

Two invariants:

- **`help` and `description` are generic.** Per-element numbers go on the node's
  `failureSummary`. Same-id findings are merged, and the merge keeps the first one's rule
  text — so an element-specific measurement in `help` would be wrong for every other node.
- **`target[0]` is a selector that resolves uniquely.** `getSelector()` verifies this with
  `querySelectorAll` before returning, falling back to an `:nth-of-type` path. Downstream
  consumers feed it straight to `document.querySelector`.

---

## Conformance and scoring

Three separate things, deliberately not blended:

### Conformance — `summariseConformance(issues)`

Returns facts, no score: `passed`, `failingRules`, `failingCriteria` (numerically
sorted), `occurrences`, `needsReview`, `bySeverity`. This is the audit result.

### Risk index — `calculateRiskIndex(issues, interactiveElements)`

`100 − (Σ(severity weight × occurrences) / interactive elements × 100)`, clamped to
0–100. Severity weights: critical 10, serious 6, moderate 3, minor 1. Needs-review
findings are excluded. Returns `null` when there is no denominator rather than inventing
one. Labelled as AccessiSense's own metric everywhere it appears.

### Keyboard score — `scoreKeyboardResults(tests, focusableCount)`

Severity-weighted issues per focusable element, with needs-review findings at half
weight. Reported alongside `scoreBasis`, which states the formula in the UI and in
reports.

There is no AI-generated score. A model guessing a number from a list of rule ids adds
no information the counts do not already carry, and it contradicted the computed values.

---

## Extension contexts and messaging

Three contexts, and exactly **one** `chrome.runtime.onMessage` listener in each:

| Context | File | Owns |
| --- | --- | --- |
| Service worker | `background/index.js` | AI calls, settings, downloads, screenshots, multi-page crawl, window control |
| Content script | `content/index.jsx` | `ping`, `toggle_sidebar`, `run_scan`, `run_keyboard_test`, `run_ai_analysis` |
| Popup | `popup/Popup.jsx` | sends only |

**Never add a second listener to a context.** Chrome delivers only the first
`sendResponse` for a message, so two listeners race and the loser's answer is discarded.
A handler that does not own an action must `return false` **without responding**, so
another context can answer.

The content script is a lazy bootstrap: about 3 kB loads on every page, and React, the
panel and the rule engine are dynamically imported on first use. The panel host is
appended to `<html>`, not `<body>`, so the vision-simulation filter applied to `<body>`
does not distort the tool's own interface.

---

## The AI layer

```
aiService.js                 One function per product capability
  └─ ai/providers.js         callWithFallback → callProvider → provider.complete
       ├─ ai/prompts.js      Prompt text
       ├─ ai/json.js         parseModelJson, validateRemediation
       └─ ai/redact.js       Applied by the caller before anything is sent
```

A provider declares its capabilities:

```js
{
  id: 'gemini',
  label: 'Gemini',
  storageKey: 'geminiApiKey',
  modelKey: 'geminiModel',
  defaultModel: 'gemini-1.5-flash',
  supportsVision: true,
  visionNote: null,               // required when supportsVision is false
  keyUrl: 'https://...',
  async complete({ prompt, apiKey, model, image, maxTokens, timeoutMs }) {
    return { text, truncated };
  },
}
```

`callProvider` refuses a vision request to a provider with `supportsVision: false` rather
than sending a prompt with no image — a model asked to describe an image it never
received will invent a description, and fabricated alt text is worse than none.

Every request is bounded by `AbortSignal.timeout`. Errors are attributed to the provider
that produced them and translated into something actionable ("Gemini rejected the API
key. Check it in the extension settings.").

Remediations from a model go through `validateRemediation()`, which permits only
`setAttribute`, `removeAttribute` and `setText`, rejects `on*` / `style` / `srcdoc`
attributes, and rejects `javascript:` and `data:` URLs in `href`-like attributes.
`replaceElement` is refused outright — the fix is offered as code to copy instead.

---

## Design tokens and UI primitives

`design/tokens.js` is the single source for colour, the type scale and the severity map.
Before it existed the same values lived in Tailwind classes, inline `style` objects, hex
literals in a config file and two inline report stylesheets — which is why `minor`
rendered yellow in the panel and blue in the report.

The severity map carries `{ label, glyph, weight, color, wash, borderColor, rank }`.
Every consumer renders the glyph and the word alongside the colour, so severity survives
greyscale and colour-vision differences (1.4.1).

The type scale starts at 13px. The previous UI used 10px for tab labels, rule ids,
occurrence counts and severity badges.

`ui/primitives.jsx` holds the components that make accessibility a property of the system
rather than of each call site:

| Primitive | Guarantees |
| --- | --- |
| `Dialog` | `role="dialog"`, `aria-modal`, named by its heading, focus moved in and restored, Escape closes, Tab cycles within |
| `Field` | Label/control paired by id; description and error wired via `aria-describedby`; `aria-invalid` when in error |
| `Tabs` / `TabPanel` | Real `tablist` semantics, arrow-key navigation, `aria-controls`/`aria-labelledby` |
| `Announcer` | `role="status"` (polite) and `role="alert"` (assertive) regions |
| `SeverityBadge` | Glyph + word + colour, from the token map |
| `IconButton` | An accessible name is a required prop |
| `Toasts` | Replaces `window.alert()` |

---

## Adding a rule

Custom validators live in `content/CustomValidators.js`. A validator is a function
returning an array built by `createIssue()`:

```js
export function validateMyThing() {
    const issues = [];
    const offenders = [];

    // queryVisible filters out extension-owned and non-rendered elements.
    for (const el of queryVisible('button')) {
        if (someCondition(el)) {
            // [element, detail] — per-element data goes on the node.
            offenders.push([el, `Specific detail about this element.`]);
        }
    }

    if (offenders.length) {
        issues.push(createIssue({
            id: 'my-thing',
            help: 'Generic rule text with no per-element numbers',
            impact: 'serious',
            nodes: offenders,
            criteria: ['4.1.2'],       // omit entirely for tier: 'advisory'
            description: 'What is wrong and who it affects.',
            // tier: 'advisory',       // when no criterion applies
            // needsReview: true,      // when the check is heuristic
        }));
    }

    return issues;
}
```

Then:

1. Add it to the `VALIDATORS` array.
2. Add a `helpUrl` to `RULE_DOCS`, so "Learn more" is never a dead link.
3. If it cites a criterion, confirm the level is right in `AAA_CRITERIA` / `AA_CRITERIA`.
   Getting this wrong leaks findings across levels — `2.5.5` was once absent from the
   AAA set, so an AAA finding appeared in every AA scan.
4. Write two fixtures: markup that should trigger it, and markup that should not. The
   negative case is the one that matters.

Before adding a rule, check whether axe-core already covers it. Duplicating axe produces
two findings for one problem.

---

## Adding an AI provider

1. Add an entry to `PROVIDERS` in `background/ai/providers.js` with the shape above.
2. Add it to `AUTO_ORDER`.
3. Add its models to `PROVIDER_MODELS` in `popup/Popup.jsx`.
4. Add the API host to `host_permissions` in `src/manifest.json`.
5. Set `supportsVision` honestly. If it is `false`, `visionNote` is required and is shown
   to the user.

You should not need to touch prompts, JSON parsing, redaction, timeouts, retries or error
messages — those are shared.

---

## Testing

```bash
npm test              # 322 tests
npm run test:watch
npm run verify        # lint + test + build, as CI runs it
```

| Suite | Covers |
| --- | --- |
| `dom.test.js` | Selector generation, accessible names, visibility, focusability |
| `wcagConfig.test.js` | Tag maps, version detection, conformance summary, risk index |
| `customValidators.test.js` | Each validator, positive and negative, plus tier and criterion-level mapping |
| `keyboardTester.test.js` | Each keyboard check plus the weighted score |
| `scanner.test.js` | Level and version filtering, advisory handling, metrics |
| `ai.test.js` | JSON extraction, remediation validation, redaction, provider capabilities |
| `report.test.js` | Escaping, report structure, failed-page rendering, CSV safety |
| `cli.test.js` | Argument parsing and the exit-code threshold |
| `selfAudit.test.jsx` | **The product's own UI, audited by its own rules** |

`selfAudit.test.jsx` is a release gate. It renders the primitives and runs the
validators and keyboard checks against them, failing on any critical or serious finding.

### What jsdom cannot tell you

jsdom computes no layout, so `getBoundingClientRect()` returns zeros and
`getClientRects()` is empty. Two consequences:

- Code that filters on element geometry must not treat "no box" as "not rendered" without
  first checking whether layout exists at all. `isVisible()` and `focusableWithin()` both
  do this.
- Tests that exercise geometry must stub `getBoundingClientRect`, including `left` and
  `top` — the touch-target spacing exception needs positions, and a partial rect produces
  `NaN` comparisons.

jsdom's CSSOM also differs from Chrome's. It exposes `cssText` reliably but not typed
shorthand accessors (`rule.style.boxShadow` is empty), and its `CSSStyleRule` has no
`cssRules` property — whereas Chrome gives every style rule one since CSS nesting shipped.
A stylesheet walker that treats the presence of `cssRules` as "this is a group, skip it"
passes every jsdom test and skips every rule in a real browser. **Verify anything that
reads the CSSOM against the real thing** with:

```bash
node scripts/accessisense-cli.js "file://$PWD/tests/fixtures/broken.html" --keyboard --json
```

`tests/fixtures/broken.html` deliberately contains around twenty distinct problems and
several correct patterns that used to be reported falsely — redundant `role` attributes on
native elements, a link named by `aria-labelledby`, an inline link in body text.
`tests/fixtures/clean.html` must scan completely clean at Level AA.

---

## Known limitations and open work

Honest list of what is not done.

### Service-worker lifetime

`MultiPageScanner` orchestrates a multi-minute crawl from the service worker, which
Chrome terminates when idle. A `chrome.alarms` keepalive removes the routine 30-second
kill, but it is a mitigation, not a fix.

The durable fix is a `chrome.offscreen` document, which has a normal document lifetime and
`URL.createObjectURL` — the latter also removing the base64 data-URL path in
`background/download.js`. This is the largest remaining piece of work.

### Viewport emulation

Window resizing is a poor approximation of a viewport: the OS enforces a minimum width,
and window size is not viewport size. The panel and the reports say when a size was
clamped. Real emulation needs `chrome.debugger` and `Emulation.setDeviceMetricsOverride`.

### No side panel

`chrome.sidePanel` would give the audit UI resizing, docking and reflow for free, and
would stop it overlaying page content at the right edge. The panel is currently injected
and hand-resizable. The permission and the non-functional stub were removed rather than
left advertising a feature that did not exist.

### No type checking

The bugs this codebase has had cluster in data shapes: a provider returning `{altText}`
where the caller read `{options}`, `helpUrl` missing on custom findings, string-versus-number
`tabindex`. A typed `Issue` and `Provider` interface would eliminate the class.
`@types/react` is already installed; the migration is not done.

### Chrome's sandbox in CI

`scripts/launchBrowser.mjs` is the single place either script starts Chrome. It
keeps the sandbox on and only drops it when the OS refuses to provide one,
warning when it does. The CI workflow relaxes
`kernel.apparmor_restrict_unprivileged_userns` so the sandbox works properly on
Ubuntu 23.10+ runners rather than relying on that fallback. If you add another
Chrome launch site, route it through this module — passing `--no-sandbox`
directly would remove the boundary on developers' machines as well as in CI.

### Screenshot evidence is heavy

`html2canvas` is about 200 kB and is loaded on demand. Multi-page runs default to
screenshots off, because base64 images inlined per viewport per page dominate report size.
