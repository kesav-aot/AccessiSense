# AccessiSense Documentation (Unified & Extended)

A comprehensive, merged, and enhanced documentation combining both provided documents into a single, well‑structured Markdown guide.

---

# 📘 AccessiSense: The AI‑Native Accessibility Co‑Pilot

**AccessiSense** is a next‑generation, AI‑powered accessibility assistant designed to help developers, QA testers, and teams not only **find** accessibility issues but also **understand and fix** them with intelligent remediation. Powered by **axe-core**, **Gemini**, and optional **Groq LPU™ inference**, AccessiSense integrates seamlessly into your development workflow via a Chrome extension with an in‑context sidebar.

---

# 1. 🌟 Overview

AccessiSense is built to make accessibility an everyday part of development instead of an afterthought. It blends automated scanning, AI explanations, visual testing tools, and detailed reporting into one unified experience.

## 🎯 Key Capabilities

* Automated accessibility scanning using **axe-core** (with iframe support)
* AI‑powered issue explanations & **context‑aware code fixes**
* Visual issue highlighting overlay with **toggle controls**
* **On-Demand Screenshots**: Capture and report visual evidence of issues
* **Advanced Keyboard Navigation Tester**: 10+ automated checks with scoring
* **Vision Simulator**: Real-time simulation of 5 visual impairments
* **Educational Audio Simulator**: Real-time representation of **Screen Reader announcements**
* **Batch AI Remediation**: Analyze and fix entire categories of issues with one click
* **AccessiSense CLI**: Headless scanning for **CI/CD integration**
* **Automated reporting**: HTML, JSON, CSV with keyboard results
* **Multi-Provider AI Engine**: Gemini, Groq, Bytez, and OpenRouter
* **Responsive Design Tester**: Real-time layout and touch-target validation
* **Privacy‑First**: BYOK (Bring Your Own Key) model

---

# 2. 🏆 Competitive Advantage

| Feature                  | 🛑 Traditional Tools   | ✅ AccessiSense                                         |
| ------------------------ | ---------------------- | ------------------------------------------------------ |
| Detection                | Yes                    | Yes                                                    |
| **Remediation**          | Generic, static tips   | **Context‑aware fixes from 4+ AI providers**          |
| **Explanations**         | Technical jargon       | Plain‑English reasoning & impact analysis              |
| **Performance**          | Single engine          | **Intelligent Routing** (Gemini, Groq, Bytez, OpenRouter) |
| **Privacy**              | Often sends full pages | **Minimal element context encryption**                 |
| **Empathy Tools**        | Rare                   | **Vision simulator & accessibility educational mode**  |
| **Workflow Integration** | Separate UI            | **Persistent FAB & In‑context sidebar**                |
| **Education**            | Limited                | Explains *why* issues affect real users                |

---

# 3. 🔧 Architecture Overview

AccessiSense is built on a **three‑layer architecture**:

## 3.1 Detection Layer (Eyes)

Powered by `axe-core`:

* Scans DOM for WCAG 2.0, 2.1, 2.2 (A/AA/AAA)
* Auto‑groups issues into logical categories (Color, Screen Reader, Forms, ARIA, etc.)
* Runs fully locally (no data leaves the browser)
* Known for near‑zero false positives

## 3.2 Intelligence Layer (Brain)

A hybrid AI orchestration engine:

* Extracts *only relevant HTML + computed styles* of failing elements
* **Multi‑Provider Support**: Gemini (Multimodal), Groq (LPU Speed), Bytez (Specialized), OpenRouter (Gateway)
* Prompt engineering ensures consistent, WCAG‑compliant recommendations
* Multimodal capabilities allow auto‑alt text generation from actual images

## 3.3 Presentation Layer (UI)

* Sidebar injected into Shadow DOM (no style conflicts)
* Visual overlays highlight issues inline
* Tabs for Scan, Simulator, Keyboard, Reports, History

---

# 4. 🚀 Features (Deep Dive)

## 4.1 🧠 AI Remediation

Each issue includes:

* **Explain This**: Plain‑English breakdown
* **Get Fix**: Copy‑paste ready HTML/JS/ARIA fix
* **Severity guidance**: Critical, Serious, Moderate, Minor
* **Auto Alt Text** (Gemini multimodal)

### Example Fix

**Before:**

```html
<div onclick="submit()">Submit</div>
```

**After:**

```html
<button onclick="submit()" type="button">Submit</button>
```

## 4.2 👁️ Vision Simulator

Simulates how users with the following conditions see your site:

* Protanopia
* Deuteranopia
* Tritanopia
* Achromatopsia
* Blurred vision / low acuity

## 4.3 ⌨️ Advanced Keyboard Testing

Automated check includes 10+ categories:

* **Tab Order**: Logical sequence and sequence analysis
* **Focus Indicators**: Visual state validation
* **Keyboard Traps**: Stuck-user detection in modals
* **Skip Links**: Presence and functionality check
* **Interactive Elements**: Custom role accessibility
* **ARIA States**: Validation of expanded/selected states
* **Live Regions & Scrollable Areas**: Keyboard access to dynamic content
* **Scoring**: Overall keyboard health score (0-100%)
* **Rescan**: Run tests multiple times without page reload

## 4.4 📱 Responsive Accessibility Tester

Checks:

* Layout behavior across breakpoints (mobile/tablet/desktop)
* Touch target sizing (44×44px WCAG requirement)

## 4.5 📊 Reporting

Exports include:

* **HTML** (Stakeholder‑friendly report with embedded screenshots and keyboard results)
* **JSON** (Raw data for CI/CD pipelines)
* **CSV** (Spreadsheet format for team tracking)

## 4.6 🔋 Advanced Power Features (Phase 4)

AccessiSense now includes enterprise-grade automation features:

### 4.6.1 ⚡ Batch AI Remediation
Stop fixing issues one-by-one. Use **"Fix All"** in any category header to run a batch AI analysis. Review all suggested fixes in a unified modal and apply them instantly to your code.

### 4.6.2 🎧 Educational Audio Simulator
Click the **"Hear"** button on any issue to listen to exactly how a screen reader would announce that element. Or, enable **"Screen Reader Mode"** to hear announcements in real-time as you hover over any part of the page.

### 4.6.3 🤖 AccessiSense CLI
Integrate accessibility into your build pipeline. The AccessiSense CLI uses Headless Puppeteer to scan any URL and output structured JSON or human-readable summaries.

```bash
# Run a headless scan via CLI
node scripts/accessisense-cli.js https://example.com --json
```

## 4.7 🌐 Multi-Page Scanner (Add-on)

Perform site-wide accessibility audits by scanning multiple URLs simultaneously:

* **Batch Scanning**: Input a list of URLs for automated sequential auditing.
* **Consolidated Reporting**: Generates a single unified HTML report containing results from all scanned pages.
* **WCAG Breakdown**: Detailed conformance statistics across multiple pages.

## 4.7 🔌 AI Service Add-ons (BYOK)

AccessiSense supports a diverse range of AI backends to suit your performance and accuracy needs:

* **Google Gemini Add-on**: Multimodal analysis including image evaluation and alt-text generation.
* **Groq Add-on**: Ultra-fast LPU inference for near-instant text remediation.
* **Bytez Add-on**: Access to massive 120B+ parameter models for complex accessibility reasoning.
* **OpenRouter Add-on**: Gateway to specialized models like Claude 3.5 Sonnet, GPT-4o, and Llama 3.

### 🤖 Supported AI Models (via Add-ons)
* **Google**: Gemini 1.5 Pro, Gemini 1.5 Flash
* **Bytez**: GPT-OSS-120B, Qwen 2.5 Coder

---

# 5. 🧑‍🏫 User Guide (Non‑Technical)

## 5.1 Installation

1. Clone repo
2. `npm install`
3. `npm run build`
4. Load `dist/` into Chrome extensions (Developer Mode → Load Unpacked)

## 5.2 Opening the Sidebar

Click the blue floating **AccessiSense** button at the **top‑right** of any website. The button is persistent and always accessible.

## 5.3 Running a Scan

* Runs automatically on open
* Click **Rescan** to refresh results
* Choose WCAG Level (A/AA/AAA)
* Toggle Best Practices

## 5.4 Understanding Results

* Issues grouped by type
* Severity badges: 🔴 🟠 🟡 🔵
* Click **Fix with AI** for remediation guidance

## 5.5 Exporting Reports

Use the icons in the Report section:

* 📄 HTML Report
* 📥 JSON
* 📊 CSV

## 5.6 Vision Simulator

Select a condition → the page transforms in real time.

## 5.7 Scan History

Tracks scans with timestamps and issue counts.

---

# 6. 🧑‍💻 Developer Guide

## 6.1 Technology Stack

* **React 19**
* **Vite + CRXJS** for Chrome extension build
* **Tailwind CSS** (scoped inside Shadow DOM)
* **axe-core** for accessibility scanning
* **Google Gemini** for AI
* Optional **Groq** fallback

## 6.2 Core Engine: axe-core

### Why axe-core?

* Zero false positives
* Maintained by Deque
* Supports all major WCAG/508 standards
* Fast and local

### Limitations

* Cannot detect subjective issues
* Limited for dynamic keyboard behaviors
* DOM‑only (misses canvas/webGL)

AccessiSense extends axe-core with:

* Custom keyboard tester
* Visual overlays
* AI contextual analysis

---

# 7. 🔩 System Components (Technical Architecture)

## 7.1 Content Scripts (`src/content/`)

### `index.jsx`

* Creates Shadow DOM root `#accessisense-root`

### `Sidebar.jsx`

* UI logic
* State for issues, AI fixes, history

### `Scanner.js`

* Wraps `axe-core`
* Ignores the Shadow DOM root to avoid self‑scanning

### `KeyboardTester.js`

* Simulates tab navigation
* Tracks focus flow

### `Highlighter.js`

* Injects overlays on top of targeted DOM elements

## 7.2 Background Scripts (`src/background/`)

### `aiService.js`

* Handles Gemini/Groq API calls
* Builds prompts with HTML + context
* Returns structured explanations + fixes

## 7.3 Shared Utilities

* `wcagConfig.js`: maps WCAG → axe rules
* `ReportGenerator.js`: builds HTML/JSON/CSV report files

---

# 8. 📂 Project Structure

```
src/
├── background/      # AI service worker
├── components/      # Reports, shared UI
├── content/         # Sidebar, Scanner, Highlighter, KeyboardTester
├── popup/           # Lightweight popup UI
├── sidepanel/       # Optional Chrome sidepanel UI
└── utils/           # WCAG configs & helpers
```

---

# 9. 🛠️ Extending AccessiSense

## 9.1 Adding Custom Rules

Edit `wcagConfig.js`:

```javascript
export const MAX_COVERAGE_TAGS = [
  ...,
  'my-custom-rule-tag'
];
```

## 9.2 Adding New AI Providers

Extend `unifiedAIService` with new routing rules.

## 9.3 Adding New Visual Simulation Filters

Add new SVG filters and update simulator UI.

---

# 10. 🤝 Contributing

We welcome contributions!

* Add new AI providers
* Improve prompt engineering
* Add more simulations
* Enhance keyboard testing
* Expand WCAG mapping

Submit a PR on GitHub.

---

# 11. 📄 License

Open‑source. MIT License.

---

# 12. 🙌 Final Notes

AccessiSense aims to make accessibility **practical**, **actionable**, and **developer‑friendly**. By combining industry‑standard auditing with AI‑powered guidance, it eliminates guesswork and empowers teams to build more inclusive web experiences.
