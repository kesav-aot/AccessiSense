# AccessiSense Documentation (Unified & Extended)

A comprehensive, merged, and enhanced documentation combining both provided documents into a single, well‑structured Markdown guide.

---

# 📘 AccessiSense: The AI‑Native Accessibility Co‑Pilot

**AccessiSense** is a next‑generation, AI‑powered accessibility assistant designed to help developers, QA testers, and teams not only **find** accessibility issues but also **understand and fix** them with intelligent remediation. Powered by **axe-core**, **Gemini**, and optional **Groq LPU™ inference**, AccessiSense integrates seamlessly into your development workflow via a Chrome extension with an in‑context sidebar.

---

# 1. 🌟 Overview

AccessiSense is built to make accessibility an everyday part of development instead of an afterthought. It blends automated scanning, AI explanations, visual testing tools, and detailed reporting into one unified experience.

## 🎯 Key Capabilities

* Automated accessibility scanning using **axe-core**
* AI‑powered issue explanations & **context‑aware code fixes**
* Visual issue highlighting overlay
* **On-Demand Screenshots**: Capture and report visual evidence of issues
* Keyboard navigation tester
* Vision simulator for visual disabilities
* Automated reporting (HTML, JSON, CSV)
* Optional hybrid AI engine (Gemini + Groq)
* Responsive design tester
* Fully privacy‑first BYOK (Bring Your Own Key) model

---

# 2. 🏆 Competitive Advantage

| Feature                  | 🛑 Traditional Tools   | ✅ AccessiSense                                         |
| ------------------------ | ---------------------- | ------------------------------------------------------ |
| Detection                | Yes                    | Yes                                                    |
| **Remediation**          | Generic, static tips   | **AI‑generated, context‑aware code fixes**             |
| **Explanations**         | Technical jargon       | Plain‑English, human‑readable reasoning                |
| **Performance**          | Single engine          | **Hybrid AI routing** (Gemini primary → Groq fallback) |
| **Privacy**              | Often sends full pages | **Only minimal element context is sent**               |
| **Empathy Tools**        | Rare                   | **Vision simulator built‑in**                          |
| **Workflow Integration** | Separate UI            | **In‑context sidebar overlay**                         |
| **Education**            | Limited                | Every issue explains *why it matters to real users*    |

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
* **Gemini → Groq fallback model** for speed and reliability
* Prompt engineering ensures consistent, WCAG‑compliant recommendations
* Multimodal Gemini allows auto‑alt text generation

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

## 4.3 ⌨️ Keyboard Testing

Automated check includes:

* Focus order
* Skip link presence
* Focus traps
* Missing focus indicators
* Keyboard‑inaccessible interactive roles

## 4.4 📱 Responsive Accessibility Tester

Checks:

* Layout behavior across breakpoints (mobile/tablet/desktop)
* Touch target sizing (44×44px WCAG requirement)

## 4.5 📊 Reporting

Exports include:

* **HTML** (beautiful stakeholder‑friendly report)
* **JSON** (for CI/CD pipelines)
* **CSV** (for PM tracking)

Each issue contains:

* Element metadata (tag, id, classes)
* **Visual Snapshot**: On-demand screenshot of the failing element
* Accessibility attributes (`role`, `aria*`, `alt`, etc.)
* Full HTML snippet
* CSS selector
* Detailed description

---

# 5. 🧑‍🏫 User Guide (Non‑Technical)

## 5.1 Installation

1. Clone repo
2. `npm install`
3. `npm run build`
4. Load `dist/` into Chrome extensions (Developer Mode → Load Unpacked)

## 5.2 Opening the Sidebar

Click the blue floating **AccessiSense** button at bottom‑right of any website.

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
