// Multi-page scanner with multi-viewport support and deep metrics
import { savePageResult, getAllResults, clearResults } from '../utils/scanStorage.js';

const waitForContentScript = async (tabId, maxRetries = 20) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      // Ping the content script. If it responds (or doesn't throw), it's ready.
      // We expect the catch block to trigger if the connection fails.
      await chrome.tabs.sendMessage(tabId, { action: 'ping' });
      return true;
    } catch (e) {
      // Connection failed, wait and retry
      await new Promise(r => setTimeout(r, 500));
    }
  }
  return false;
};

export const scanMultiplePages = async (urls) => {
  // Clear previous session results to prevent mixing data
  await clearResults();

  const viewports = [
    { name: 'Mobile', width: 375, height: 667 },
    { name: 'Tablet', width: 768, height: 1024 },
    { name: 'Desktop', width: 1440, height: 900 }
  ];

  let scannedCount = 0;
  const errors = [];

  for (const url of urls) {
    const pageResults = {
      url,
      timestamp: new Date().toISOString(),
      viewports: [],
      keyboardResults: null,
      aiInsights: null,
      metrics: null
    };

    let tabId = null;

    try {
      const tab = await chrome.tabs.create({ url, active: true });
      tabId = tab.id;
      const windowId = tab.windowId;

      // Wait for page to load (status=complete)
      await new Promise((resolve) => {
        const listener = (tabIdUpdated, changeInfo) => {
          if (tabIdUpdated === tabId && changeInfo.status === 'complete') {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
          }
        };
        chrome.tabs.onUpdated.addListener(listener);
      });

      // Wait for content script to be ready (replaces hardcoded setTimeout)
      const isReady = await waitForContentScript(tabId);
      if (!isReady) {
        throw new Error('Content script failed to initialize');
      }

      for (const vp of viewports) {
        // Resize window for this viewport
        await chrome.windows.update(windowId, { width: vp.width, height: vp.height, state: 'normal' });

        // Wait for usage of new dimensions (resize event is async)
        // A small buffer is still useful for layout reflows, but we minimize it.
        await new Promise(r => setTimeout(r, 500));

        let response = null;
        try {
          // We already waited for script ready, so single attempt should suffice, 
          // but keeping retry logic purely for robustness against frame reloads.
          response = await chrome.tabs.sendMessage(tabId, {
            action: 'run_scan',
            includeScreenshots: true
          });
        } catch (e) {
          console.warn(`Scan failed for viewport ${vp.name}:`, e);
        }

        if (response) {
          pageResults.viewports.push({
            name: vp.name,
            dimensions: `${vp.width}x${vp.height}`,
            issues: response.issues || [],
            environment: response.environment
          });

          // Use metrics from desktop scan (most comprehensive usually)
          if (vp.name === 'Desktop') {
            pageResults.metrics = response.metrics;
          }
        }
      }

      // ALWAYS run keyboard test and AI analysis for complete coverage (on desktop size)
      await chrome.windows.update(windowId, { width: 1440, height: 900 });
      await new Promise(r => setTimeout(r, 500)); // Reflow buffer

      // Run keyboard test
      try {
        const kbResponse = await chrome.tabs.sendMessage(tabId, { action: 'run_keyboard_test' });
        pageResults.keyboardResults = kbResponse?.results;
      } catch (e) {
        console.warn('Keyboard test failed for page:', url);
      }

      // Run AI analysis
      try {
        // Combine issues from all viewports for aggregate AI analysis
        const allIssues = pageResults.viewports.reduce((acc, v) => [...acc, ...v.issues], []);
        const aiResponse = await chrome.tabs.sendMessage(tabId, {
          action: 'run_ai_analysis',
          issues: allIssues,
          keyboardResults: pageResults.keyboardResults
        });
        pageResults.aiInsights = aiResponse?.insights;
      } catch (e) {
        console.warn('AI analysis failed for page:', url);
      }

      // Save to IndexedDB immediately to free memory
      await savePageResult(pageResults);
      scannedCount++;

      if (tabId) await chrome.tabs.remove(tabId);

    } catch (error) {
      console.error(`Error scanning ${url}:`, error);
      errors.push({ url, error: error.message });
      // Save error result too
      await savePageResult({
        url,
        timestamp: new Date().toISOString(),
        error: error.message,
        viewports: []
      });
      if (tabId) {
        try { await chrome.tabs.remove(tabId); } catch (e) { }
      }
    }
  }

  return { scanned: scannedCount, errors };
};

export const generateMultiPageReport = async (preloadedResults = null) => {
  // If results not provided, fetch from DB
  const results = preloadedResults || await getAllResults();

  const timestamp = new Date().toLocaleString();

  // Aggregate stats across all pages and viewports
  let totalIssues = 0;
  let totalKeyboardIssues = 0;
  const wcagBreakdown = { A: 0, AA: 0, AAA: 0 };

  results.forEach(r => {
    // Unique issues per page across all viewports
    const pageIssues = new Map();
    (r.viewports || []).forEach(vp => {
      (vp.issues || []).forEach(issue => {
        if (!pageIssues.has(issue.id)) {
          pageIssues.set(issue.id, issue);
          if (issue.wcagLevel) {
            wcagBreakdown[issue.wcagLevel] = (wcagBreakdown[issue.wcagLevel] || 0) + 1;
          }
        }
      });
    });
    totalIssues += pageIssues.size;
    totalKeyboardIssues += (r.keyboardResults?.totalIssues || 0);
  });

  const escapeHtml = (text) => {
    if (text === null || text === undefined) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AccessiSense Enterprise Multi-Page Audit</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #6366f1;
      --primary-dark: #4f46e5;
      --secondary: #8b5cf6;
      --success: #10b981;
      --warning: #f59e0b;
      --danger: #ef4444;
      --slate-50: #f8fafc;
      --slate-100: #f1f5f9;
      --slate-200: #e2e8f0;
      --slate-400: #94a3b8;
      --slate-600: #475569;
      --slate-800: #1e293b;
      --glass-bg: rgba(255, 255, 255, 0.9);
      --glass-border: rgba(255, 255, 255, 0.2);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    body { 
      font-family: 'Inter', sans-serif;
      line-height: 1.6; 
      color: var(--slate-800); 
      background: #f1f5f9;
      padding: 0;
      margin: 0;
    }
    
    .container {
      max-width: 1400px;
      margin: 2rem auto;
      background: white;
      border-radius: 32px;
      box-shadow: 0 40px 100px -20px rgba(0, 0, 0, 0.1);
      overflow: hidden;
      border: 1px solid var(--slate-200);
    }
    
    .header {
      background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
      color: white;
      padding: 6rem 3rem;
      text-align: center;
      position: relative;
    }

    .header h1 {
      font-size: 4rem;
      font-weight: 900;
      margin-bottom: 1rem;
      letter-spacing: -0.05em;
      background: linear-gradient(to right, #fff, #94a3b8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    
    .header-meta {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      flex-wrap: wrap;
      margin-top: 2rem;
    }

    .header-meta span {
      background: rgba(255, 255, 255, 0.1);
      padding: 0.75rem 1.5rem;
      border-radius: 16px;
      font-weight: 600;
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 0.9rem;
    }
    
    .summary-section { padding: 4rem 3rem; }
    
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 2rem;
      margin-bottom: 5rem;
    }
    
    .stat-card {
      background: white;
      padding: 2.5rem;
      border-radius: 28px;
      text-align: center;
      border: 1px solid var(--slate-100);
      box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.05);
      transition: all 0.3s ease;
    }

    .stat-card:hover {
      transform: translateY(-8px);
      border-color: var(--primary);
    }
    
    .stat-card h3 {
      font-size: 3.5rem;
      font-weight: 900;
      color: var(--slate-800);
      margin-bottom: 0.5rem;
    }
    
    .stat-card p {
      color: var(--slate-400);
      font-size: 0.8rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }
    
    .section-title {
      font-size: 2.5rem;
      font-weight: 900;
      color: var(--slate-800);
      margin-bottom: 3rem;
      letter-spacing: -0.04em;
    }
    
    .page-audit-block {
      margin-bottom: 5rem;
      border: 1px solid var(--slate-200);
      border-radius: 32px;
      background: white;
      overflow: hidden;
    }
    
    .page-audit-header {
      background: var(--slate-50);
      padding: 3rem;
      border-bottom: 1px solid var(--slate-200);
    }

    .page-title-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 2rem;
    }

    .page-title-row h2 {
      font-size: 2rem;
      font-weight: 900;
    }

    .metrics-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 1.5rem;
      margin-top: 2rem;
    }

    .metric-item {
      padding: 1rem;
      background: white;
      border-radius: 16px;
      border: 1px solid var(--slate-200);
    }

    .metric-value {
      display: block;
      font-size: 1.25rem;
      font-weight: 800;
      color: var(--primary);
    }

    .metric-label {
      font-size: 0.7rem;
      font-weight: 700;
      color: var(--slate-400);
      text-transform: uppercase;
    }

    .viewport-tabs {
       display: flex;
       gap: 1rem;
       margin-bottom: 2rem;
       padding: 0 3rem;
       margin-top: 2rem;
    }

    .viewport-tab {
      padding: 0.75rem 1.5rem;
      background: var(--slate-100);
      border-radius: 12px;
      font-weight: 700;
      font-size: 0.85rem;
      color: var(--slate-600);
    }
    
    .viewport-tab.active {
      background: var(--primary);
      color: white;
    }

    .tab-content { padding: 0 3rem 3rem 3rem; }

    .issue-card {
      border: 1px solid var(--slate-100);
      border-radius: 24px;
      padding: 2.5rem;
      margin-bottom: 2rem;
      background: white;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
    }

    .badge {
      display: inline-block;
      padding: 0.5rem 1rem;
      border-radius: 10px;
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      margin-right: 0.5rem;
    }
    
    .critical { background: #fee2e2; color: #991b1b; }
    .serious { background: #ffedd5; color: #9a3412; }
    .success-badge { background: #dcfce7; color: #166534; }
    
    .occurrence-list {
      margin-top: 1.5rem;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.5rem;
    }

    .occurrence-item {
      background: var(--slate-50);
      padding: 1.5rem;
      border-radius: 16px;
      border: 1px solid var(--slate-200);
    }

    .img-evidence {
      width: 100%;
      border-radius: 12px;
      margin-top: 1rem;
      border: 1px solid var(--slate-200);
    }

    .footer {
      padding: 6rem 3rem;
      background: #1e293b;
      color: white;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Audit Intelligence</h1>
      <div class="header-meta">
        <span>📅 ${escapeHtml(timestamp)}</span>
        <span>🖥️ Multi-Viewport Scan</span>
        <span>📑 ${results.length} Pages Audited</span>
      </div>
    </div>

    <div class="summary-section">
      <div class="section-title">Global Health</div>
      <div class="summary-grid">
        <div class="stat-card">
          <h3>${totalIssues}</h3>
          <p>Total Unique Violations</p>
        </div>
        <div class="stat-card">
          <h3>${totalKeyboardIssues}</h3>
          <p>Keyboard Sequence Traps</p>
        </div>
        <div class="stat-card">
           <h3>${wcagBreakdown.AA}</h3>
           <p>Level AA Issues</p>
        </div>
        <div class="stat-card">
           <h3>${results.reduce((acc, r) => acc + (r.viewports?.length || 0), 0)}</h3>
           <p>Total Viewports Tested</p>
        </div>
      </div>

      <div class="section-title">Audit Log</div>

      ${results.map((result, idx) => `
        <div class="page-audit-block">
          <div class="page-audit-header">
            <div class="page-title-row">
              <div>
                <h2>${escapeHtml(new URL(result.url).pathname) || 'Root Index'}</h2>
                <p style="color: var(--primary); font-weight: 600;">${escapeHtml(result.url)}</p>
              </div>
              <div class="badge success-badge">Score: ${escapeHtml(result.aiInsights?.score || 'N/A')}/100</div>
            </div>

            ${result.metrics ? `
              <div class="metrics-bar">
                <div class="metric-item">
                  <span class="metric-value">${escapeHtml(result.metrics.domDepth)}</span>
                  <span class="metric-label">DOM Depth</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${Math.round(result.metrics.pageWeight / 1024)} KB</span>
                  <span class="metric-label">Page Weight</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${Math.round(result.metrics.loadTime)}ms</span>
                  <span class="metric-label">Load Time</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${escapeHtml(result.metrics.interactiveElements)}</span>
                  <span class="metric-label">Interactive El.</span>
                </div>
              </div>
            ` : ''}
          </div>

          <div class="viewport-tabs">
            ${(result.viewports || []).map(vp => `
              <div class="viewport-tab active">${escapeHtml(vp.name)} (${vp.issues.length})</div>
            `).join('')}
          </div>

          <div class="tab-content">
             ${result.aiInsights ? `
                <div style="background: #f5f3ff; padding: 2.5rem; border-radius: 24px; border: 1px solid #ddd6fe; margin-bottom: 3rem;">
                  <h4 style="color: #6d28d9; font-weight: 900; margin-bottom: 1rem;">✨ AI Strategic Insights</h4>
                  <p style="font-weight: 500; font-size: 1.1rem; color: #4c1d95; margin-bottom: 1.5rem;">${escapeHtml(result.aiInsights.summary)}</p>
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                    <div>
                      <h5 style="text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; color: #7c3aed; margin-bottom: 1rem;">Priorities</h5>
                      <ul style="padding-left: 1.2rem; color: #5b21b6;">
                         ${(result.aiInsights.priorities || []).map(p => `<li>${escapeHtml(p)}</li>`).join('')}
                      </ul>
                    </div>
                    <div>
                      <h5 style="text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; color: #059669; margin-bottom: 1rem;">Quick Wins</h5>
                      <ul style="padding-left: 1.2rem; color: #065f46;">
                         ${(result.aiInsights.quickWins || []).map(w => `<li>${escapeHtml(w)}</li>`).join('')}
                      </ul>
                    </div>
                  </div>
                </div>
             ` : ''}

             ${(result.viewports || []).map(vp => `
                <div style="margin-bottom: 4rem;">
                   <h3 style="margin-bottom: 2rem; display: flex; align-items: center; gap: 1rem;">
                      <span style="background: var(--slate-800); color: white; padding: 0.5rem 1rem; border-radius: 12px; font-size: 0.8rem;">${escapeHtml(vp.name)}</span>
                      Issues Captured
                   </h3>
                   ${vp.issues.length === 0 ? '<p style="color: var(--success); font-weight: 700;">No accessibility issues detected for this viewport.</p>' :
      vp.issues.map(issue => `
                        <div class="issue-card">
                          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                             <div>
                               <span class="badge ${escapeHtml(issue.impact)}">${escapeHtml(issue.impact)}</span>
                               <span style="font-weight: 800; color: var(--slate-400); font-size: 0.75rem;">${escapeHtml(issue.id)}</span>
                             </div>
                             <span style="font-size: 0.7rem; background: var(--slate-100); padding: 0.4rem 0.8rem; border-radius: 8px;">WCAG ${escapeHtml(issue.wcagLevel || 'AA')}</span>
                          </div>
                          <h4 style="font-size: 1.4rem; font-weight: 900; margin-bottom: 0.5rem;">${escapeHtml(issue.help)}</h4>
                          <p style="color: var(--slate-600); margin-bottom: 1.5rem;">${escapeHtml(issue.description)}</p>
                          
                          <div class="occurrence-list">
                            ${issue.nodes.map(node => `
                               <div class="occurrence-item">
                                  <code style="font-size: 0.75rem; color: var(--danger); display:block; margin-bottom: 0.5rem;">${escapeHtml(node.target.join(' > '))}</code>
                                  <p style="font-size: 0.85rem; font-weight: 600;">${escapeHtml(node.failureSummary)}</p>
                                  ${node.screenshot ? `<img src="${escapeHtml(node.screenshot)}" class="img-evidence" alt="Evidence Screenshot" />` : ''}
                               </div>
                            `).join('')}
                          </div>
                        </div>
                     `).join('')
    }
                </div>
             `).join('')}
          </div>
        </div>
      `).join('')}
    </div>

    <div class="footer">
      <h2>AccessiSense Enterprise™</h2>
      <p style="opacity: 0.6; margin-top: 1rem;">© 2024 Audit Intelligence Systems • Generated via Autonomous Agent Engine</p>
    </div>
  </div>
</body>
</html>`;

  return htmlContent;
};
