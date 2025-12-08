# AccessiSense Documentation

## 1. Overview
**AccessiSense** is a powerful Chrome extension designed to help developers and QA testers identify, understand, and fix web accessibility issues. It combines industry-standard scanning (axe-core) with advanced AI insights (Gemini) and manual testing tools to ensure websites are accessible to all users.

### Key Features
-   **Automated Scanning**: Detects WCAG violations using `axe-core`.
-   **AI Insights**: Uses Google Gemini to explain issues and suggest code fixes.
-   **Keyboard Testing**: Automated checks for tab order, focus traps, and skip links.
-   **Report Generation**: Exports comprehensive HTML and JSON reports.
-   **Visual Highlighting**: Visually identifies issues directly on the page.

---

## 2. User Guide (Non-Technical)

### Getting Started
1.  **Installation**: Load the extension in Chrome (Developer Mode -> Load Unpacked -> Select `dist` folder).
2.  **Open Sidebar**: Click the floating "Open AccessiSense" button (blue icon) in the bottom-right corner of any webpage.

### Running a Scan
1.  **Automatic Scan**: The extension automatically scans the page when opened.
2.  **Manual Rescan**: Click the "Rescan Page" button (refresh icon) to update results after making changes.
3.  **Configuration**:
    -   **WCAG Level**: Select A, AA, or AAA to filter issues by compliance level.
    -   **Best Practices**: Toggle "Include Best Practices" to see additional recommendations.

### Understanding Results
-   **Issue List**: Issues are grouped by type (e.g., "Images must have alt text").
-   **Impact Badges**:
    -   🔴 **Critical**: Must fix immediately (blocks users).
    -   🟠 **Serious**: High priority (significant barrier).
    -   🟡 **Moderate**: Medium priority.
    -   🔵 **Minor**: Low priority.
-   **AI Fix**: Click "Fix with AI" on any issue to get an explanation and a suggested code fix.

### Keyboard Testing
1.  Scroll down to the "Keyboard Navigation" section.
2.  Click "Run Keyboard Test".
3.  Review the score and specific checks (Tab Order, Focus Visible, Traps).

### Exporting Reports
-   **HTML Report**: Click the "File" icon to download a formatted report suitable for sharing with stakeholders.
-   **JSON Data**: Click the "Download" icon to get raw data for developers.
-   **CSV Data**: Click the "List" icon to download a spreadsheet-compatible CSV file.

### Vision Simulator
1.  Click the "Simulate" tab in the sidebar.
2.  Select a condition (e.g., Protanopia, Blurred Vision) to simulate how users with visual impairments see the page.
3.  Click "Reset View" to return to normal.

### Scan History
1.  Click the "History" tab in the sidebar.
2.  View a list of your recent scans, including date and issue counts.
3.  Click "Clear" to remove all history.

#### Report Details Include:
Each issue occurrence in the report now includes:
-   **Element Badges**: Tag name, ID (if present), and class names displayed as visual badges
-   **Key Attributes**: Accessibility-related attributes like `role`, `aria-*`, `alt`, `title`, `href`, etc.
-   **HTML Source**: The actual HTML snippet of the affected element in a styled code block
-   **CSS Selector**: The full CSS path to locate the element
-   **Issue Details**: Specific failure information from the accessibility check

---

## 3. Technical Architecture

### Technology Stack
-   **Framework**: React 19 (UI), Vite (Build Tool).
-   **Extension Platform**: Manifest V3, CRXJS Vite Plugin.
-   **Styling**: Tailwind CSS (scoped via Shadow DOM).
-   **Core Engines**:
    -   `axe-core`: Accessibility rules engine.
    -   `@google/generative-ai`: AI integration.

### Core Engine: axe-core
AccessiSense relies on **axe-core** as its primary accessibility testing engine. It is the industry standard for automated accessibility testing, developed by Deque Systems.

#### Why axe-core?
-   **Reliability**: Known for "zero false positives." If axe reports an issue, it is almost certainly a real accessibility barrier.
-   **Standard Compliance**: Rigorously maintained to support WCAG 2.0, 2.1, and 2.2 (Level A, AA, AAA) and Section 508.
-   **Performance**: Runs locally in the browser without sending data to external servers, ensuring speed and privacy.
-   **Community Support**: Widely used by major companies (Google, Microsoft, Amazon), ensuring constant updates and a robust rule set.

#### What it Covers
axe-core automatically detects approximately **30-50%** of all accessibility issues. These are issues that can be programmatically determined without human judgment, including:
-   **Color Contrast**: Text with insufficient contrast against its background.
-   **Missing Alt Text**: Images without alternate text.
-   **Form Labels**: Inputs missing associated labels.
-   **ARIA Misuse**: Invalid or conflicting ARIA attributes.
-   **Structure**: Missing headings, landmarks, or language attributes.
-   **Focus Management**: Duplicate IDs and focusable element issues.

#### Advantages & Disadvantages
| Advantages | Disadvantages |
| :--- | :--- |
| **Zero False Positives**: High confidence in reported results. | **Limited Coverage**: Cannot detect issues requiring human context (e.g., "Does this alt text accurately describe the image?"). |
| **Fast & Lightweight**: Scans pages in milliseconds. | **No Keyboard Logic**: Does not natively test keyboard navigation flow (AccessiSense adds a custom `KeyboardTester.js` to bridge this gap). |
| **Secure**: No data leaves the browser. | **DOM Only**: Primarily tests the DOM state; may miss issues in complex canvas or WebGL implementations. |
| **Configurable**: Easy to toggle rules (e.g., Best Practices, WCAG levels). | |

### System Components

#### 1. Content Script (`src/content/`)
This is the heart of the extension. It runs in the context of the web page.
-   **`index.jsx`**: Entry point. Creates a Shadow DOM host (`#accessisense-root`) to isolate extension styles from the page.
-   **`Sidebar.jsx`**: Main UI component. Manages state (issues, loading, AI results) and renders the interface.
-   **`Scanner.js`**: Wraps `axe-core`.
    -   Configures rules based on user preferences (WCAG level, best practices).
    -   **Crucial**: Explicitly excludes `#accessisense-root` to prevent self-scanning.
-   **`KeyboardTester.js`**: Custom logic to simulate and analyze keyboard navigation.
    -   Checks tab index, focus indicators, and interactive roles.
-   **`Highlighter.js`**: Draws visual overlays on the page to pinpoint issues.

#### 2. Background Service (`src/background/`)
Handles privileged tasks and API coordination.
-   **`aiService.js`**: Manages communication with the Google Gemini API.
    -   Constructs prompts with issue details and HTML context.
    -   Returns structured JSON responses (explanation, fix, priority).

#### 3. Shared Utilities (`src/utils/`, `src/components/`)
-   **`ReportGenerator.js`**: Generates standalone HTML reports.
    -   Embeds CSS and logic into a single file for portability.
    -   Visualizes metrics (charts, scores).
-   **`wcagConfig.js`**: Central configuration for WCAG levels and mapping to axe-core tags.

### Data Flow
1.  **Scan Trigger**: User opens sidebar -> `Sidebar.jsx` calls `Scanner.runScan()`.
2.  **Analysis**: `Scanner.js` runs `axe.run()`, filters results via `wcagConfig.js`, and returns violations.
3.  **Visualization**: `Sidebar.jsx` passes violations to `Highlighter.js` to draw boxes.
4.  **AI Request**: User clicks "Fix" -> `Sidebar.jsx` sends message to `background.js` -> calls Gemini API -> returns fix.
5.  **Reporting**: User clicks Export -> `ReportGenerator.js` compiles all state (issues, keyboard results, AI insights) into an HTML blob and triggers download.

### Directory Structure
```
src/
├── background/      # Service worker (AI service)
├── components/      # Shared UI (ReportGenerator)
├── content/         # Content scripts (Scanner, Sidebar, KeyboardTester)
├── popup/           # Extension popup (minimal)
├── sidepanel/       # Sidepanel (optional entry)
└── utils/           # Helpers (WCAG config)
```


