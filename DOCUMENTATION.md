# AccessiSense: Complete Documentation

**AccessiSense** is a next-generation, AI-powered Chrome extension designed to bridge the gap between *finding* accessibility issues and *fixing* them. By combining industry-standard auditing rules (axe-core) with the cognitive power of Large Language Models (LLMs), AccessiSense transforms accessibility from a compliance checklist into a seamless part of the development workflow.

---

## Table of Contents

1. [Overview](#overview)
2. [Why AccessiSense?](#why-accessisense)
3. [How It Works: Architecture](#how-it-works-architecture)
4. [Key Features](#key-features)
5. [User Guide](#user-guide)
6. [Technical Architecture](#technical-architecture)
7. [Core Engine: axe-core](#core-engine-axe-core)
8. [System Components](#system-components)
9. [Data Flow](#data-flow)
10. [Installation & Configuration](#installation--configuration)
11. [For Developers: Extending AccessiSense](#for-developers-extending-accessisense)

---

## Overview

### What is AccessiSense?

AccessiSense is not just another accessibility scanner. It is an AI-native accessibility co-pilot that helps developers and QA testers identify, understand, and fix web accessibility issues with unprecedented ease. It combines:

- **Industry-Standard Auditing**: WCAG 2.0, 2.1, and 2.2 compliance checking via axe-core
- **AI-Powered Insights**: Real-time explanations and code fixes powered by **Google Gemini**, **Groq LPUs**, **Bytez**, and **OpenRouter**
- **Visual Simulation**: Empathy-first approach with integrated vision simulators (5+ conditions)
- **Privacy-First Design**: "Bring Your Own Key" (BYOK) model with local encryption

### Core Mission

Transform accessibility from a tedious compliance task into an intuitive, developer-friendly workflow that educates, assists, and accelerates.

---

## Why AccessiSense?

### Competitive Advantage

Traditional accessibility tools (like Lighthouse, WAVE, or standard Axe DevTools) excel at *detection*, but fall short on *remediation* and *education*. Here's why AccessiSense stands out:

| Feature | Traditional Tools | AccessiSense |
| :--- | :--- | :--- |
| **Remediation** | Static, generic advice | AI‑Generated Code Fixes from **4+ Providers**. Context‑aware snippets |
| **Understanding** | Technical jargon | Plain‑English Explanations. Impact analysis for users |
| **Speed & Reliability** | Single engine | **Unified AI Orchestrator**. Intelligent routing between Gemini, Groq, Bytez, and OpenRouter |
| **Privacy** | Often requires cloud uploads for advanced features | Privacy-First (BYOK). Your data stays local; only the specific element context is sent to the AI provider |
| **Empathy** | Text-based reports | Integrated Vision Simulator. Instantly see your site through the eyes of users with color blindness or low vision |
| **Workflow** | Separate audit tab | In-Context Sidebar. Stays open while you work, highlighting issues directly on the page |

---

## How It Works: Architecture

AccessiSense operates on a sophisticated three-layer architecture designed for performance, accuracy, and developer experience.

### Layer 1: Detection Layer (The Eyes)

The foundation of AccessiSense leverages `axe-core`, the industry standard for accessibility testing.

**When you click "Scan":**
- A content script is injected into the active tab
- The DOM (Document Object Model) is analyzed against **WCAG 2.0, 2.1, and 2.2** standards
- Violations across levels A, AA, and AAA are identified
- Issues are instantly grouped by type (e.g., "Screen Reader", "Color", "Forms") rather than displayed as a flat list

### Layer 2: Intelligence Layer (The Brain)

This is where AccessiSense truly shines. A **Unified AI Service** (`unifiedAIService.js`) acts as an intelligent orchestrator:

**Context Extraction**: When you request a fix, the extension extracts *only* the relevant HTML snippet and computed styles of the failing element. This minimal data extraction ensures privacy and efficiency.

**Hybrid Routing**:
- **Google Gemini Pro**: Multimodal powerhouse (code + image analysis)
- **Groq LPU™**: Ultra-fast fallback for near-instant text solutions
- **Bytez**: Specialized accessibility-tuned LLM inference
- **OpenRouter**: Unified API for accessing Claude, Llama 3, and GPT-4o

**Prompt Engineering**: Specialized system prompts ensure the AI acts as a senior accessibility engineer, providing strictly compliant and semantic code.

### Layer 3: Presentation Layer (The Interface)

The user-facing interface is carefully designed for clarity and minimal disruption:

- **Shadow DOM Injection**: The sidebar is injected into a Shadow DOM root. This ensures that the extension's styles *never* bleed into your website, and your website's styles *never* break the extension
- **Visual Overlays**: Highlighting draws outlines directly on the page elements, making it easy to locate issues visually
- **Responsive Design**: The interface adapts to different screen sizes and viewport contexts

---

## Key Features

### 🧠 AI Remediation & Insights

Stop guessing how to fix ARIA attributes. AccessiSense provides intelligent, context-aware solutions.

**"Explain This"**: Get a breakdown of the issue in plain English.
- Example: *"This button lacks a label. Screen readers will only announce 'Button', leaving users confused. Add an `aria-label` or visible text."*

**"Get Fix"**: Receive the exact code change needed, ready to copy and paste.
- *Before*: `<div onclick="submit()">Submit</div>`
- *After*: `<button onclick="submit()" type="button">Submit</button>`

**Auto-Alt Text** (Gemini Mode): The AI analyzes images and generates descriptive, context-aware alt text automatically, saving time and improving accuracy.

### 👁️ Vision Simulator

Empathy is the key to accessible design. The vision simulator applies advanced SVG filters to the entire document to mimic various visual conditions:

- **Protanopia/Deuteranopia/Tritanopia**: Simulates different types of color blindness
- **Achromatopsia**: Simulates total color blindness (monochromacy)
- **Blurred Vision**: Simulates cataracts or low visual acuity, helping you test if your UI is usable without sharp focus

This allows developers to experience their website as users with visual impairments would.

### ⌨️ Keyboard Navigation Testing

Accessibility isn't just about screen readers; it's about keyboard navigation too.

- **Focus indicators**: Intelligent visual state validation
- **Keyboard traps**: Stuck-user detection in complex components
- **Skip links validation**: Automated check for bypass mechanisms
- **Interactive Role Check**: Validation of click handlers on non-interactive elements
- **ARIA States**: Checks for expanded, selected, and checked states
- **Live Regions**: Analysis of dynamic content accessibility
- **Scrollable Regions**: Verification of keyboard access to overflow content
- **Drag & Drop**: Keyboard alternative accessibility checks
- **Comprehensive Scoring**: Overall keyboard health score (0-100%)

### 📱 Responsiveness Tester

Ensure accessibility across all devices.

- Test your layout against common breakpoints (Mobile, Tablet, Desktop) directly within the tool
- Ensure touch targets remain large enough (44x44px) on smaller screens
- Validate that all interactive elements are properly sized for touch input

### 📊 Comprehensive Reporting

Track progress and share results with stakeholders.

**Scan History**: Tracks your accessibility journey over time, showing trends and improvements.

- Specific failure information from accessibility checks

### 🌐 Multi-Page Scanner (Add-on)

The Multi-Page Scanner is an advanced feature designed for site-wide accessibility auditing.

**Workflow**:
1. **URL Input**: Provide a list of target URLs.
2. **Automated Navigation**: The extension automatically opens, scans, and closes tabs for each URL.
3. **Consolidated Report**: Generates a single, comprehensive HTML report aggregating issues from all pages.

**Use Cases**:
- Pre-launch site-wide audits.
- Tracking accessibility regression across key user journeys.
- Compliance reporting for multi-page web applications.

---

---

## User Guide

### Getting Started

#### Installation

1. Clone the repository to your local machine
2. Run `npm install` to install dependencies
3. Run `npm run build` to compile the extension
4. Open Chrome and navigate to `chrome://extensions`
5. Enable "Developer Mode" (top-right corner)
6. Click "Load Unpacked" and select the `dist` folder

#### Opening the Extension

1. Navigate to any webpage
2. Click the blue AccessiSense icon in your browser toolbar, or click the persistent **AccessiSense FAB** (blue icon) in the **top-right corner**.
3. The sidebar will open on the right side of the page.

### Running a Scan

#### Automatic Scan
The extension automatically scans the page when you open the sidebar. Results appear instantly as issues are detected.

#### Manual Rescan
Click the "Rescan Page" button (refresh icon) to update results after making changes to your code.

#### Configuration Options

**WCAG Level**: Select your compliance target (Level A, AA, or AAA).
**WCAG Version**: Support for WCAG 2.0, 2.1, and 2.2 standards.
**Best Practices**: Toggle "Include Best Practices" to see additional recommendations beyond rigid WCAG checkpoints.
**Iframe Scanning**: Automatically includes content within iframes for full page coverage.

### Understanding Results

#### Issue List
Issues are intelligently grouped by type (e.g., "Images must have alt text", "Buttons need accessible names") for easy scanning and prioritization.

#### Impact Badges
Each issue is marked with a severity level:
- 🔴 **Critical**: Must fix immediately (blocks users completely)
- 🟠 **Serious**: High priority (significant barrier to access)
- 🟡 **Moderate**: Medium priority (noticeable issue)
- 🔵 **Minor**: Low priority (minor inconvenience)

#### Getting AI-Powered Fixes
1. Click "Fix with AI" on any issue
2. Read the plain-English explanation of why it matters
3. Copy the suggested code fix
4. Apply it to your codebase
5. Rescan to verify the fix

### Keyboard Testing

#### Running Keyboard Tests

1. Scroll down to the "Keyboard Navigation" section in the sidebar
2. Click "Run Keyboard Test"
3. The extension analyzes 10+ categories including Tab order, Focus Indicators, Keyboard Traps, and ARIA States.
4. Tests can be **rescanned** multiple times without reloading the page.

#### Interpreting Keyboard Test Results

- **Score**: Overall keyboard navigation health (0-100%)
- **Tab Order**: Are interactive elements in a logical sequence?
- **Focus Visible**: Is the focused element clearly visible to keyboard users?
- **No Traps**: Are users able to navigate away from all elements using the keyboard?

### Vision Simulator

#### Accessing the Simulator

1. Click the "Simulate" or "Vision" tab in the sidebar
2. A list of visual conditions appears

#### Using the Simulator

1. Select a condition (e.g., Protanopia, Blurred Vision)
2. The page display updates in real-time to show how users with that condition see your website
3. Navigate and interact with your site to identify visual accessibility issues
4. Click "Reset View" to return to normal vision

#### Simulator Conditions

- **Protanopia**: Red-blind color blindness (affects ~1% of men)
- **Deuteranopia**: Green-blind color blindness (affects ~1% of men)
- **Tritanopia**: Blue-yellow color blindness (rare, affects ~0.001% of population)
- **Achromatopsia**: Complete color blindness, seeing only grayscale
- **Blurred Vision**: Simulates low vision or cataracts, reducing visual acuity

### Exporting Reports

#### HTML Report
1. Click the "File" icon in the sidebar controls
2. A formatted HTML report downloads automatically
3. Share this report with stakeholders, managers, or your team
4. The report is self-contained with all styling embedded

#### JSON Data
1. Click the "Download" icon
2. Raw JSON data downloads containing all scan results and metadata
3. Use this for programmatic processing, CI/CD pipelines, or data analysis

#### CSV Data
1. Click the "List" icon
2. A spreadsheet-compatible CSV file downloads
3. Import into Excel, Google Sheets, or project management tools
4. Ideal for tracking issues in a team workflow

### Scan History

#### Viewing History

1. Click the "History" tab in the sidebar
2. See a chronological list of all your scans
3. Each entry shows:
   - Scan date and time
   - Number of critical, serious, moderate, and minor issues
   - Page URL
   - WCAG level used for the scan

#### Managing History

- Click on any scan to review detailed results
- Click "Clear" to remove all history
- History persists across browser sessions (stored locally)

---

## Technical Architecture

### Technology Stack

- **Framework**: React 19 (modern UI) with Vite (fast build tool)
- **Extension Platform**: Chrome Manifest V3 with CRXJS Vite Plugin for seamless development
- **Styling**: Tailwind CSS (scoped via Shadow DOM to prevent style pollution)
- **Core Scanning Engine**: `axe-core` (accessibility auditing)
- **AI Integration**: Google Generative AI SDK (`@google/generative-ai`)
- **Build Tools**: Node.js, npm, Vite

### Why These Technologies?

**React 19**: Provides reactive UI updates, component reusability, and a large ecosystem.

**Vite**: Offers lightning-fast build times and excellent development experience.

**Manifest V3**: The current Chrome extension standard, required for modern security features and future browser support.

**Tailwind CSS**: Utility-first CSS framework that scales well for component-based design.

**Shadow DOM**: Isolates extension styles from page styles, preventing conflicts and ensuring reliability.

---

## Core Engine: axe-core

### What is axe-core?

`axe-core` is the accessibility testing engine that powers AccessiSense's scanning capabilities. It is the industry standard for automated accessibility testing, developed and maintained by Deque Systems.

### Why axe-core?

**Reliability**: Known for "zero false positives." If axe-core reports an issue, it is almost certainly a real accessibility barrier. This high accuracy builds confidence in the tool.

**Standard Compliance**: Rigorously maintained and regularly updated to support:
- WCAG 2.0, 2.1, and 2.2 (all levels: A, AA, AAA)
- Section 508 compliance (US federal accessibility standard)

**Performance**: Runs entirely locally in the browser without sending data to external servers, ensuring:
- Lightning-fast scanning (milliseconds)
- Complete privacy (no data transmission)
- Works offline

**Community Support**: Trusted and used by major companies (Google, Microsoft, Amazon, Mozilla), ensuring constant updates, bug fixes, and community-driven improvements.

### What axe-core Covers

axe-core automatically detects approximately **30-50%** of all accessibility issues. These are issues that can be programmatically determined without human judgment:

**Color & Contrast**
- Text with insufficient contrast against its background
- Color-only conveyance of information (relies on color alone to differentiate)

**Images & Media**
- Images without alternative text
- Missing captions or transcripts for audio/video

**Forms & Input**
- Inputs missing associated labels or accessible names
- Form validation without error messaging
- Missing required field indicators

**ARIA (Accessible Rich Internet Applications)**
- Invalid or conflicting ARIA attributes
- Incorrect ARIA roles, states, or properties
- Missing ARIA labels or descriptions

**Structure & Semantics**
- Missing heading hierarchy
- Missing landmark regions (main, nav, aside, footer)
- Missing language attributes
- Incorrect heading levels (e.g., jumping from h1 to h3)

**Focus & Keyboard**
- Duplicate IDs on a page (breaks associations)
- Focusable elements without visible focus indicators
- Button and link semantics

#### Advantages

✅ **Zero False Positives**: High confidence in reported results  
✅ **Fast & Lightweight**: Scans pages in milliseconds  
✅ **Secure**: No data leaves the browser  
✅ **Configurable**: Easy to toggle rules and WCAG levels  
✅ **Comprehensive**: Covers critical accessibility categories  
✅ **Standard-Compliant**: Regularly updated for latest WCAG standards

#### Limitations & How AccessiSense Bridges Them

❌ **Limited Coverage**: Cannot detect issues requiring human judgment (e.g., "Does this alt text accurately describe the image?")
- *AccessiSense Solution*: AI-powered "Explain This" and "Get Fix" features provide expert analysis

❌ **No Keyboard Navigation Logic**: Does not natively test keyboard navigation flow
- *AccessiSense Solution*: Custom `KeyboardTester.js` module simulates and analyzes keyboard interaction patterns

❌ **DOM-Only Testing**: Primarily tests the DOM state; may miss issues in complex canvas or WebGL implementations
- *AccessiSense Solution*: Visual overlays and manual testing tools complement automated checks

❌ **Context Limitations**: Cannot verify if alt text is accurate or if headings make semantic sense
- *AccessiSense Solution*: AI model can analyze alt text quality and heading appropriateness based on content context

### axe-core Configuration in AccessiSense

AccessiSense wraps axe-core with intelligent configuration:

- **Smart Rule Filtering**: Maps WCAG levels to axe-core tags for selective testing
- **Custom Tag Mapping**: Groups issues by type (Screen Reader, Color, Forms) for better UX
- **Self-Scanning Prevention**: Explicitly excludes `#accessisense-root` to avoid scanning the extension itself
- **Best Practices Toggle**: Optional inclusion of non-critical accessibility recommendations

---

## System Components

### 1. Content Script (`src/content/`)

The content script is the "heart" of the extension. It runs in the context of the web page and manages all user interactions and DOM manipulation.

#### `index.jsx` (Entry Point)

- Creates and manages the Shadow DOM host (`#accessisense-root`)
- Handles mounting the React sidebar component
- Ensures complete style isolation from the host page

#### `Sidebar.jsx` (Main UI Component)

The primary React component that manages:
- **State Management**: Tracks issues, loading states, AI results, user selections
- **Tab Navigation**: Switches between "Issues", "History", "Simulate", etc.
- **User Interactions**: Handles clicks, form inputs, and button actions
- **Real-Time Updates**: Re-renders when scan results or AI responses arrive

**Key Responsibilities**:
- Display issue lists grouped by type and severity
- Render "Fix with AI" buttons and AI response content
- Manage keyboard testing UI and results
- Control vision simulator settings
- Handle report generation and export

#### `Scanner.js` (axe-core Wrapper)

Wraps the axe-core engine and provides:

**Scan Configuration**:
- Applies WCAG level filters (A, AA, AAA)
- Toggles best practices inclusion
- Maps axe-core tags to user-friendly category names

**Crucial Security Feature**: Explicitly excludes `#accessisense-root` from scanning to prevent the extension from analyzing itself, which would create false positives.

**Results Processing**:
- Filters and organizes violations
- Calculates impact ratings
- Groups issues by type for intuitive display

```javascript
// Example: Configuring a scan
const results = await axe.run({
  exclude: [['#accessisense-root']],
  rules: selectedRules // Based on WCAG level
});
```

#### `KeyboardTester.js` (Keyboard Navigation Analysis)

Custom logic to analyze keyboard accessibility:

**Automated Checks**:
1. **Tab Order Analysis**: Simulates tab key navigation and verifies logical focus order
2. **Focus Indicators**: Checks if focused elements have visible focus styles (outline, border, background change, etc.)
3. **Focus Traps**: Identifies situations where keyboard users get stuck (can't tab out of a modal, menu, etc.)
4. **Focusable Elements**: Verifies that all interactive elements are keyboard accessible

**Interactive Elements Tested**:
- Buttons and links
- Form inputs (text, checkbox, radio, select, textarea)
- Custom ARIA widgets (tabs, accordions, etc.)
- Modal dialogs and overlays

**Scoring System**:
- Calculates a keyboard accessibility score (0-100%)
- Provides specific pass/fail results for each check
- Suggests remediation for failures

#### `Highlighter.js` (Visual Overlays)

Draws visual indicators directly on the page:

**Features**:
- Outlines and highlights problem elements with color-coded borders (red for critical, orange for serious, etc.)
- Displays element IDs and class names when hovering over highlights
- Allows clicking on highlights to scroll to and focus on the issue in the sidebar
- Auto-dismisses when sidebar is closed

**Performance Optimization**:
- Uses `requestAnimationFrame` for smooth rendering
- Only highlights visible elements (not off-screen)
- Debounces updates during page scrolling

#### `ScreenshotService.js` (Visual Evidence)

Provides on-demand screenshot capabilities:

**Process**:
1. Uses `html2canvas` to capture specific DOM nodes
2. Handles scrolling targeted elements into view automatically
3. Converts captures to Base64 Data URLs for easy embedding

**Privacy**:
- Screenshots are generated purely client-side
- Images are only stored in local memory and the generated HTML report
- No images are ever sent to external servers unless the user explicitly shares the report

---

### 2. Background Service (`src/background/`)

The background service (service worker) handles privileged tasks that content scripts cannot directly perform.

#### `aiService.js` (AI Orchestration)

Manages all communication with AI providers:

**Primary Responsibility**: Act as a bridge between the content script and AI APIs

**Hybrid AI Routing**:
1. **Unified Router**: Selects between Gemini, Groq, Bytez, and OpenRouter based on availability and request type.
2. **Fallback Logic**: If the primary provider fails, it immediately attempts the next available engine.
3. **Error Handling**: Gracefully handles API failures and returns fallback responses

**Request Processing**:
1. Receives a message from the content script containing:
   - Issue ID and title
   - HTML snippet of the failing element
   - Computed CSS styles
   - WCAG criterion details
   - Impact level

2. Constructs a carefully engineered prompt:
```
You are a senior accessibility engineer. Analyze this accessibility issue and provide:
1. A plain-English explanation of why this matters
2. The exact code fix needed
3. Semantic best practices

[Issue Details]
[HTML Snippet]
[Current Styles]
```

3. Sends the prompt to the selected AI provider
4. Parses the response into structured JSON:
```json
{
  "explanation": "This button lacks a visible label...",
  "fix": "<button type='button'>Submit</button>",
  "impact": "Users relying on screen readers won't know the button's purpose"
}
```

5. Sends the response back to the content script

**API Key Management**:
- Securely stores API keys in Chrome's `chrome.storage.sync`
- Never transmits keys to third-party services
- Implements rate limiting to respect API quotas

---

### 3. Shared Utilities (`src/utils/`, `src/components/`)

#### `ReportGenerator.js` (Report Compilation)

Generates comprehensive, shareable accessibility reports:

**HTML Report Generation**:
- Compiles all scan data, keyboard results, and AI insights
- Embeds all CSS inline to ensure portability (no external files needed)
- Includes interactive elements: expandable sections, filtering, charts
- Styled professionally for presentation to stakeholders

**Report Contents**:
- Executive summary (issue counts by severity)
- Detailed issue list with full context
- Keyboard navigation test results
- Timestamps and page information
- Metrics and visualizations
- Improvement trends (if history is available)

**Data Formats**:
- HTML: Interactive, visual, stakeholder-friendly
- JSON: Complete data dump for programmatic use
- CSV: Spreadsheet-compatible for tracking and collaboration

**Single-File Portability**:
- HTML reports require no external dependencies
- Can be emailed, uploaded, or shared via links
- Opens in any modern browser

#### `wcagConfig.js` (Configuration & Rule Mapping)

Central configuration file that defines WCAG levels and maps axe-core rules:

**WCAG Level Definition**:
```javascript
export const WCAG_LEVELS = {
  A: ['...tag list...'],
  AA: ['...tag list...'],
  AAA: ['...tag list...']
};

export const MAX_COVERAGE_TAGS = [
  'color-contrast',
  'image-alt',
  'label',
  'aria-required-attr',
  // ... etc
];
```

**Custom Rule Addition**:
To add a new rule or tag to the scanner:

1. Open `wcagConfig.js`
2. Add your custom tag to the appropriate WCAG level array
3. Optionally add to `MAX_COVERAGE_TAGS` for inclusion in "best practices"
4. The scanner will automatically include this rule on next scan

```javascript
// Add a custom tag to the scanner
export const MAX_COVERAGE_TAGS = [
    ...existing_tags,
    'my-custom-rule-tag' 
];
```

**Tag Categorization**:
Maps axe-core tags to user-friendly categories:
- "Screen Reader Issues"
- "Color Contrast"
- "Forms & Labels"
- "Keyboard Navigation"
- "Structure & Semantics"

---

## Data Flow

Understanding how data moves through AccessiSense helps developers debug issues and extend functionality.

### Scan Flow

```
1. User opens sidebar
   ↓
2. Sidebar.jsx mounts and calls Scanner.runScan()
   ↓
3. Scanner.js runs axe.run() with configured rules
   ↓
4. axe-core analyzes DOM against WCAG standards
   ↓
5. Results filtered via wcagConfig.js mappings
   ↓
6. Results returned to Sidebar.jsx
   ↓
7. Issues grouped by category and severity
   ↓
8. Highlighter.js draws visual overlays on page
   ↓
9. User sees categorized, prioritized issue list
```

### AI Fix Flow

```
1. User clicks "Fix with AI" on an issue
   ↓
2. Sidebar.jsx extracts HTML snippet + computed styles
   ↓
3. Sidebar.jsx sends message to background.js
   ↓
4. aiService.js constructs specialized prompt
   ↓
5. AI provider selected (Gemini → Groq fallback)
   ↓
6. Prompt sent to API with minimal context
   ↓
7. AI generates explanation and code fix
   ↓
8. Response parsed into JSON structure
   ↓
9. Background.js returns response to Sidebar.jsx
   ↓
10. Sidebar displays fix with syntax highlighting
   ↓
11. User copies and applies fix
   ↓
12. User clicks "Rescan" to verify
```

### Vision Simulator Flow

```
1. User selects a visual condition
   ↓
2. Sidebar.jsx state updates with selected condition
   ↓
3. SVG filter is created based on condition type
   ↓
4. Filter applied to document.body via CSS
   ↓
5. Entire page display transforms in real-time
   ↓
6. User navigates and tests with simulated vision
   ↓
7. User clicks "Reset View"
   ↓
8. Filter removed, page returns to normal
```

### Screenshot Capture Flow

```
1. User clicks "Snap" (camera icon) on an issue
   ↓
2. Sidebar.jsx calls captureNodeScreenshot(selector)
   ↓
3. ScreenshotService.js scrolls element into view
   ↓
4. html2canvas renders DOM element to canvas
   ↓
5. Canvas converted to Base64 image string
   ↓
6. Image stored in Sidebar state mapped to Issue ID
   ↓
7. User sees thumbnail in sidebar
   ↓
8. Upon "Export Report", image is embedded in HTML report
```

### Report Generation Flow

```
1. User clicks "Export Report" button
   ↓
2. Sidebar.jsx collects current state:
   - All issues found
   - Keyboard test results
   - AI insights and fixes
   - Scan metadata (date, URL, WCAG level)
   ↓
3. ReportGenerator.js compiles data
   ↓
4. Styles are inlined (no external CSS files)
   ↓
5. Charts and visualizations are generated
   ↓
6. Single HTML file is created
   ↓
7. Browser downloads file automatically
   ↓
8. User can share, email, or print
```

---

## Installation & Configuration

### Prerequisites

- Node.js 16+ (or latest LTS)
- npm 8+ or yarn
- Chrome/Chromium browser (latest version)
- API keys for AI providers (free tier available)

### Step-by-Step Installation

#### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/accessisense.git
cd accessisense
```

#### 2. Install Dependencies

```bash
npm install
```

This installs all required packages including React, Vite, Tailwind CSS, axe-core, and Google AI SDK.

#### 3. Build the Extension

```bash
npm run build
```

This compiles the TypeScript/JSX code and bundles everything into the `dist` folder.

#### 4. Load in Chrome

1. Open Chrome and navigate to `chrome://extensions`
2. Enable "Developer Mode" toggle (top-right corner)
3. Click "Load Unpacked"
4. Select the `dist` folder from the cloned repository
5. AccessiSense should now appear in your extensions list and toolbar

#### 5. Optional: Development Mode

For active development with hot reload:

```bash
npm run dev
```

This starts Vite's development server. Changes to source files automatically rebuild and reload the extension.

### Setting Up AI (The "BYOK" Model)

AccessiSense is free and open-source. To use AI-powered features, bring your own API keys:

#### Getting a Google Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/)
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy the generated API key
5. Store it securely (never commit to version control)

**Cost**: Gemini has a free tier with generous limits (12,500 requests/minute for free users). Paid tier starts at $0.075 per 1M input tokens.

#### Getting a Groq API Key (Optional)

1. Visit [Groq Console](https://console.groq.com/)
2. Sign up for a free beta account
3. Navigate to API keys section
4. Create a new API key
5. Copy and store securely

**Cost**: Groq offers free beta access with no current charges. Production pricing TBA.

#### Getting a Bytez API Key (Add-on)

1. Visit [Bytez.com](https://bytez.com/)
2. Create an account and navigate to the API console.
3. Generate an API key.

**Special Features**: Access to `gpt-oss-120b` and other large-scale open-source models optimized for reasoning.

#### Getting an OpenRouter API Key (Add-on)

1. Visit [OpenRouter.ai](https://openrouter.ai/)
2. Sign up and create an API key.
3. Set your preferred model (e.g., Claude 3.5 Sonnet).

**Benefits**: Unified API for dozens of leading AI models with competitive pricing and unified billing.

#### Entering API Keys in AccessiSense

1. Click the AccessiSense icon in your Chrome toolbar.
2. Click the Settings icon.
3. Paste keys for your preferred providers (Gemini, Groq, Bytez, OpenRouter).
4. Choose "Auto" mode to let AccessiSense automatically select the best provider, or lock it to a specific service.
5. Click "Save".

#### Security Best Practices

- **Never share your API keys** with anyone
- **Don't commit keys to version control** (use `.env` files)
- **Use environment variables** in production deployments
- **Monitor your API usage** regularly to avoid unexpected charges
- **Rotate keys periodically** for security
- **Restrict key permissions** in your provider's console if possible

---

## For Developers: Extending AccessiSense

### Project Structure

```
accessisense/
├── src/
│   ├── background/           # Service worker (AI service orchestrator)
│   │   ├── unifiedAIService.js # Multi-provider routing logic
│   │   ├── bytezService.js   # Bytez API integration
│   │   ├── openRouterService.js # OpenRouter integration
│   │   ├── groqService.js    # Groq API integration
│   │   └── aiService.js      # Google Gemini core service
│   ├── components/           # Shared UI components
│   │   └── ReportGenerator.js # Report compilation
│   ├── content/              # Content scripts (run on web pages)
│   │   ├── index.jsx         # Shadow DOM setup
│   │   ├── Sidebar.jsx       # Main UI component
│   │   ├── Scanner.js        # axe-core wrapper
│   │   ├── KeyboardTester.js # Keyboard accessibility tests
│   │   └── Highlighter.js    # Visual overlays
│   ├── popup/                # Extension popup UI (minimal)
│   ├── sidepanel/            # Side panel UI (optional)
│   └── utils/                # Utilities & helpers
│       └── wcagConfig.js     # WCAG levels & rule mapping
├── dist/                     # Built extension (generated)
├── package.json              # Dependencies & scripts
├── tsconfig.json             # TypeScript configuration
├── vite.config.ts            # Vite build configuration
└── manifest.json             # Chrome extension manifest
```

### Architecture Philosophy

The project follows a **three-layer architecture**:

1. **Content Layer** (`src/content/`): Direct page interaction, UI rendering, issue detection
2. **Service Layer** (`src/background/`): API calls, privilege escalation, state management
3. **Utility Layer** (`src/utils/`, `src/components/`): Shared logic, configuration, report generation

This separation ensures:
- **Security**: Privilege escalation is controlled and audited
- **Performance**: UI updates don't block API calls
- **Maintainability**: Clear responsibilities for each layer
- **Testability**: Each component can be tested in isolation

