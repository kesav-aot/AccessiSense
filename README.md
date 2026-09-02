# AccessiSense

A Chrome extension and CLI for auditing web accessibility. It runs axe-core plus a set
of custom validators, checks keyboard operability, simulates colour-vision and acuity
conditions, and can optionally ask a language model to explain a finding.

**What it reports is deliberately conservative.** Automated testing can only cover a
minority of WCAG success criteria. This tool tells you which criteria fail, which
findings need a human to confirm them, and which of its own suggestions are
recommendations rather than conformance requirements. It does not produce a
"compliance percentage", because a percentage of a pass/fail requirement is not a
meaningful number.

---

## Install

### From a release

Grab the latest zip from the [Releases](../../releases) page, unzip it, then:

1. Open `chrome://extensions`
2. Turn on **Developer mode**
3. **Load unpacked** → select the unzipped folder (the one containing `manifest.json`)

Keep the folder where it is — Chrome loads an unpacked extension from that path
on every start, so moving or deleting it disables the extension.

Chrome will not install a downloaded `.crx` outside the Web Store, so a zip plus
**Load unpacked** is the only route for a build that is not published there. The
same zip is what you upload to the Web Store dashboard.

### From source

Requires **Node 20.19 or newer** (see `.nvmrc`).

```bash
git clone <this repo>
cd AccessiSense
npm install
npm run build
```

Then load it in Chrome:

1. Open `chrome://extensions`
2. Turn on **Developer mode**
3. **Load unpacked** → select the `dist/` folder

---

## Using the extension

Click the toolbar icon, then **Open audit panel** — or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd>.

The panel has four views:

| View | What it does |
| --- | --- |
| **Findings** | axe-core rules and the custom validators, grouped by category, filterable by severity, status, category and free text. Each finding has **Reveal**, which scrolls to and outlines the element it describes. |
| **Keyboard** | Ten read-only checks: tab order, focus indicators, dialog escape routes, skip links, custom controls, access keys, ARIA states, live regions, scrollable regions and drag-and-drop. |
| **Simulate** | Colour-vision and acuity filters applied to the page, plus a screen-reader announcement preview on hover. |
| **History** | Previous scans grouped by page, with a diff showing which rules are newly failing, which are fixed, and which persist. |

Findings come in three tiers, and the distinction matters:

- **Conformance failure** — a WCAG success criterion is failing. These are what a CI gate should block on.
- **Needs review** — the check is heuristic, or axe-core could not decide. A person has to confirm it.
- **Advisory** — good practice with no success criterion behind it. Never blocks a build.

### Applying a fix

When you ask for an explanation, the panel offers to copy the suggested fix — that is
the primary action, because the change belongs in your source. Where the fix is a single
attribute or text change, you can also preview it on the live page: you get a
before/after diff, an explicit confirmation, and an Undo. Only attribute and text edits
are ever applied; whole-element replacement is copy-only.

Applying a fix changes the page in your browser. It does not change your code.

---

## Using the CLI

See [CLI_DOCS.md](CLI_DOCS.md) for the full reference.

```bash
# Audit a URL
npm run scan -- https://example.com

# Fail a build on anything serious or worse (the default)
node scripts/accessisense-cli.js https://staging.example.com --fail-on serious

# Audit built HTML before it is deployed
node scripts/accessisense-cli.js file://$PWD/dist/index.html --output report.html
```

The CLI and the extension run the same rules on the same page. The rule modules are
bundled and injected into a Puppeteer page, so a fix verified in CI behaves the same
way in the panel.

---

## Optional AI features

AccessiSense works fully without AI. Three features use a model if you configure one:

- **Explain** — a plain-language explanation of a finding, plus a suggested fix.
- **Alt text** — three candidate descriptions for an image. Requires a provider that can
  actually read images; only Gemini can, and the others say so rather than guessing.
- **Commentary** — a short narrative summary of the findings, labelled as interpretation.

### What is sent, and to whom

You supply your own API key, and requests go directly from your browser to the provider
you chose. Nothing is sent unless you ask for it. Before a request leaves the browser:

- **Input values are removed.** `value`, `placeholder`, `srcdoc` and unrecognised
  `data-*` attribute values are replaced with `[redacted]`.
- **Long text is truncated** to a 60-character preview plus a length.
- **URL query values are stripped.** Parameter names are kept; values are not. Fragments
  and any embedded credentials are removed.
- **Only accessibility-relevant attributes are kept verbatim** — ARIA, `role`, `id`,
  `class`, `alt`, `for`, `type` and similar.

Be aware of what this does and does not do:

- Your API key is stored in `chrome.storage.local`, in plaintext, on this device. It is
  not encrypted. Anyone with access to your browser profile can read it. Use a key with
  a limited budget.
- The element markup and page path still leave your machine. Redaction reduces what is
  sent; it does not make the request local.
- The model provider's own retention and training policies apply. Check them.

If you do not want any of this, do not add a key. Every non-AI feature keeps working.

### Providers

| Provider | Text | Images | Notes |
| --- | --- | --- | --- |
| Gemini | yes | yes | The only provider that can generate alt text. |
| Groq | yes | no | Fast text inference. |
| OpenRouter | yes | no | Gateway to many models; vision depends on the model. |
| Bytez | yes | no | Large open models. |

"Automatic" tries Gemini, then Groq, then OpenRouter, then Bytez, skipping any without a
key and any that cannot do the job asked of it. Errors are attributed to the provider
that produced them.

---

## Development

```bash
npm run dev              # Vite dev server
npm run build            # Build to dist/
npm run lint             # ESLint
npm test                 # Vitest
npm run verify           # lint + test + build + real-Chrome checks, as CI runs it
npm run package          # Build and zip to release/
npm run verify:package   # Unzip the artefact and load it into Chrome
npm run version:check    # package.json / manifest / tag agreement
npm run icons            # Regenerate the extension icons
npm run release:local    # Everything above, in release order
```

### Cutting a release

Versions live in three places and Chrome only reads the manifest, so they move
together:

```bash
# 1. Bump package.json and src/manifest.json to the same version
npm run version:check

# 2. Rehearse the whole pipeline locally
npm run release:local

# 3. Tag and push — CI verifies, packages and publishes
git tag v1.2.0 && git push origin v1.2.0
```

CI runs the full verification on the tag, unzips the artefact and loads it into
Chrome, and only then creates the GitHub Release with the zip attached. The tag
must match the manifest version: a release tagged `v1.2.0` shipping manifest
`1.1.0` would install as `1.1.0` and no existing install would ever update, so
the build fails instead.

Every branch and PR build also uploads the zip as a workflow artifact, so you
can install a build without tagging.

CI runs `verify` plus a **self-audit**: the extension's own UI is scanned by its own
validators, and the build fails on any critical or serious finding. A tool that reports
4.1.2 failures cannot ship a dialog without an accessible name.

Architecture, module layout and how to add a rule or a provider are in
[DOCUMENTATION.md](DOCUMENTATION.md).

---

## Limitations

Worth being explicit about:

- **Automated coverage is partial.** A clean result is not a conformance claim. Whether
  alt text is *meaningful*, whether focus order is *logical*, whether language is
  *understandable* — none of that is machine-decidable.
- **Viewport testing resizes the real browser window.** Your OS enforces a minimum window
  width, so narrow widths are approximate. The panel says when a size was clamped. For
  exact device emulation, use DevTools device mode.
- **The screen-reader preview is an approximation** of one screen reader's behaviour. It
  is a teaching aid, not a substitute for testing with NVDA, JAWS or VoiceOver.
- **Vision simulation is an approximation.** The filters are standard colour-matrix
  transforms; they do not reproduce any individual's actual vision.
- **Multi-page scanning opens real tabs** and resizes your window, restoring it
  afterwards. It runs in the extension service worker, which Chrome can terminate; long
  runs may be interrupted, and the report marks any page that did not complete as
  **not scanned** rather than clean.

---

## Licence

MIT.
