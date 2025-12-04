// Multi-page scanner for collecting issues across multiple pages
export const scanMultiplePages = async (urls) => {
  const allResults = [];

  for (const url of urls) {
    try {
      const result = await chrome.tabs.create({ url, active: false });
      const tabId = result.id;

      // Wait for page to load
      await new Promise((resolve) => {
        const listener = (tabIdUpdated, changeInfo) => {
          if (tabIdUpdated === tabId && changeInfo.status === 'complete') {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
          }
        };
        chrome.tabs.onUpdated.addListener(listener);
      });

      // Inject content script and run scan
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['src/content/index.jsx']
      });

      // Get scan results
      const response = await chrome.tabs.sendMessage(tabId, { action: 'run_scan' });

      allResults.push({
        url,
        timestamp: new Date().toISOString(),
        issues: response.issues || []
      });

      // Close the tab
      await chrome.tabs.remove(tabId);

    } catch (error) {
      console.error(`Error scanning ${url}:`, error);
      allResults.push({
        url,
        timestamp: new Date().toISOString(),
        error: error.message,
        issues: []
      });
    }
  }

  return allResults;
};

export const generateMultiPageReport = (results) => {
  const timestamp = new Date().toLocaleString();
  const totalIssues = results.reduce((sum, r) => sum + r.issues.length, 0);

  // Calculate WCAG level breakdown
  const wcagBreakdown = { A: 0, AA: 0, AAA: 0 };
  results.forEach(r => {
    r.issues.forEach(issue => {
      if (issue.wcagLevel) {
        wcagBreakdown[issue.wcagLevel]++;
      }
    });
  });

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>AccessiSense Multi-Page WCAG Report</title>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #333; max-width: 1200px; margin: 0 auto; padding: 2rem; background: #f9fafb; }
        h1 { color: #2563eb; border-bottom: 2px solid #e5e7eb; padding-bottom: 1rem; }
        h2 { color: #1e40af; margin-top: 2rem; border-bottom: 1px solid #e5e7eb; padding-bottom: 0.5rem; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
        .card { background: white; padding: 1.5rem; border-radius: 0.75rem; text-align: center; border: 1px solid #e5e7eb; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .card h3 { margin: 0; font-size: 2rem; color: #2563eb; }
        .card p { margin: 0; color: #6b7280; font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; }
        .wcag-legend { background: white; padding: 1.5rem; border-radius: 0.75rem; margin-bottom: 2rem; border: 1px solid #e5e7eb; }
        .wcag-legend h3 { margin-top: 0; font-size: 1.125rem; color: #1e40af; }
        .wcag-levels { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-top: 1rem; }
        .wcag-level-card { padding: 1rem; border-radius: 0.5rem; border-left: 4px solid; }
        .wcag-level-card h4 { margin: 0 0 0.5rem 0; font-size: 0.875rem; }
        .wcag-level-card p { margin: 0; font-size: 0.75rem; color: #6b7280; }
        .wcag-a { border-color: #10b981; background: #10b98110; }
        .wcag-aa { border-color: #3b82f6; background: #3b82f610; }
        .wcag-aaa { border-color: #8b5cf6; background: #8b5cf610; }
        .page-section { border: 2px solid #e5e7eb; border-radius: 0.75rem; padding: 1.5rem; margin-bottom: 2rem; page-break-inside: avoid; background: white; }
        .page-header { background: #f9fafb; padding: 1rem; border-radius: 0.5rem; margin-bottom: 1rem; }
        .issue { border: 1px solid #e5e7eb; border-radius: 0.5rem; padding: 1.5rem; margin-bottom: 1rem; background: #fafafa; }
        .issue-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem; }
        .badge-group { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .badge { padding: 0.25rem 0.75rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; display: inline-block; }
        .critical { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
        .serious { background: #ffedd5; color: #9a3412; border: 1px solid #fdba74; }
        .moderate { background: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
        .minor { background: #f3f4f6; color: #374151; border: 1px solid #d1d5db; }
        .wcag-badge-a { background: #10b98120; color: #059669; border: 1px solid #10b981; }
        .wcag-badge-aa { background: #3b82f620; color: #1d4ed8; border: 1px solid #3b82f6; }
        .wcag-badge-aaa { background: #8b5cf620; color: #6d28d9; border: 1px solid #8b5cf6; }
        .version-badge { background: #f3f4f6; color: #6b7280; border: 1px solid #d1d5db; font-size: 0.7rem; }
        code { background: #f3f4f6; padding: 0.2rem 0.4rem; border-radius: 0.25rem; font-size: 0.875rem; word-break: break-all; }
        .occurrence { margin-top: 0.5rem; padding: 0.75rem; background: white; border: 1px solid #e5e7eb; border-radius: 0.25rem; }
        @media print {
          body { max-width: 100%; background: white; }
          .page-section { page-break-inside: avoid; }
          @page { margin: 1cm; }
        }
      </style>
    </head>
    <body>
      <h1>AccessiSense Multi-Page WCAG Report</h1>
      <p><strong>Generated:</strong> ${timestamp}</p>
      <p><strong>Pages Scanned:</strong> ${results.length}</p>
      
      <div class="summary">
        <div class="card"><h3>${totalIssues}</h3><p>Total Issues</p></div>
        <div class="card"><h3>${results.length}</h3><p>Pages Scanned</p></div>
        <div class="card"><h3>${results.filter(r => r.issues.length > 0).length}</h3><p>Pages with Issues</p></div>
      </div>
      
      <div class="wcag-legend">
        <h3>WCAG Conformance Level Breakdown</h3>
        <div class="wcag-levels">
          <div class="wcag-level-card wcag-a">
            <h4 style="color: #059669;">Level A: ${wcagBreakdown.A} issues</h4>
            <p>Minimum conformance - basic accessibility features</p>
          </div>
          <div class="wcag-level-card wcag-aa">
            <h4 style="color: #1d4ed8;">Level AA: ${wcagBreakdown.AA} issues</h4>
            <p>Recommended conformance - addresses major barriers</p>
          </div>
          <div class="wcag-level-card wcag-aaa">
            <h4 style="color: #6d28d9;">Level AAA: ${wcagBreakdown.AAA} issues</h4>
            <p>Highest conformance - enhanced accessibility</p>
          </div>
        </div>
      </div>

      ${results.map((result, idx) => `
        <div class="page-section">
          <div class="page-header">
            <h2>Page ${idx + 1}: ${result.url}</h2>
            <p><strong>Issues Found:</strong> ${result.issues.length}</p>
            ${result.error ? `<p style="color: #dc2626;"><strong>Error:</strong> ${result.error}</p>` : ''}
          </div>
          
          ${result.issues.length > 0 ? `
            ${result.issues.map(issue => `
              <div class="issue">
                <div class="issue-header">
                  <div class="badge-group">
                    <span class="badge ${issue.impact}">${issue.impact}</span>
                    ${issue.wcagLevel ? `<span class="badge wcag-badge-${issue.wcagLevel.toLowerCase()}">WCAG ${issue.wcagLevel}</span>` : ''}
                    ${issue.wcagVersions && issue.wcagVersions.length > 0 ? `<span class="badge version-badge">${issue.wcagVersions.join(', ')}</span>` : ''}
                  </div>
                  <span style="color: #6b7280; font-size: 0.875rem;">${issue.id}</span>
                </div>
                <h3 style="margin-top: 0;">${issue.help}</h3>
                <p>${issue.description}</p>
                <p><a href="${issue.helpUrl}" target="_blank">Learn more</a></p>
                <h4>Occurrences (${issue.nodes.length})</h4>
                ${issue.nodes.map((node, nodeIdx) => `
                  <div class="occurrence">
                    <strong>Occurrence ${nodeIdx + 1}:</strong>
                    <code>${node.target.join(', ')}</code>
                    <p>${node.failureSummary || 'No additional details'}</p>
                  </div>
                `).join('')}
              </div>
            `).join('')}
          ` : '<p style="color: #059669; font-weight: 600;">✓ No accessibility issues found on this page</p>'}
        </div>
      `).join('')}
    </body>
    </html>
  `;

  const blob = new Blob([htmlContent], { type: 'text/html' });
  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = `accessisense-wcag-report-${Date.now()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(downloadUrl);
};
