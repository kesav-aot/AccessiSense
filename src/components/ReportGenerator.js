export const generateReport = (issues, keyboardResults = null, aiInsights = null, metrics = null) => {
  const timestamp = new Date().toLocaleString();
  const url = typeof window !== 'undefined' ? window.location.href : 'Multiple Pages';



  const summary = {
    total: issues.length,
    critical: issues.filter(i => i.impact === 'critical').length,
    serious: issues.filter(i => i.impact === 'serious').length,
    moderate: issues.filter(i => i.impact === 'moderate').length,
    minor: issues.filter(i => i.impact === 'minor').length,
    keyboardScore: keyboardResults ? keyboardResults.overallScore : 'N/A',
    aiScore: aiInsights ? aiInsights.score : 'N/A'
  };

  // WCAG level breakdown
  const wcagBreakdown = {
    A: issues.filter(i => i.wcagLevel === 'A').length,
    AA: issues.filter(i => i.wcagLevel === 'AA').length,
    AAA: issues.filter(i => i.wcagLevel === 'AAA').length
  };

  // Helper function to escape HTML
  const escapeHtml = (text) => {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  // Helper function to parse element details from HTML string
  const parseElementDetails = (html) => {
    if (!html) return null;

    // Extract tag name
    const tagMatch = html.match(/^<(\w+)/);
    const tagName = tagMatch ? tagMatch[1].toLowerCase() : null;

    // Extract ID
    const idMatch = html.match(/\bid=["']([^"']+)["']/i);
    const id = idMatch ? idMatch[1] : null;

    // Extract classes
    const classMatch = html.match(/\bclass=["']([^"']+)["']/i);
    const classes = classMatch ? classMatch[1].split(/\s+/).filter(c => c) : [];

    // Extract key accessibility attributes
    const attrs = {};
    const attrPatterns = [
      { name: 'role', pattern: /\brole=["']([^"']+)["']/i },
      { name: 'aria-label', pattern: /\baria-label=["']([^"']+)["']/i },
      { name: 'aria-labelledby', pattern: /\baria-labelledby=["']([^"']+)["']/i },
      { name: 'aria-describedby', pattern: /\baria-describedby=["']([^"']+)["']/i },
      { name: 'alt', pattern: /\balt=["']([^"']*?)["']/i },
      { name: 'title', pattern: /\btitle=["']([^"']+)["']/i },
      { name: 'href', pattern: /\bhref=["']([^"']+)["']/i },
      { name: 'src', pattern: /\bsrc=["']([^"']+)["']/i },
      { name: 'type', pattern: /\btype=["']([^"']+)["']/i },
      { name: 'name', pattern: /\bname=["']([^"']+)["']/i },
      { name: 'tabindex', pattern: /\btabindex=["']([^"']+)["']/i },
    ];

    attrPatterns.forEach(({ name, pattern }) => {
      const match = html.match(pattern);
      if (match) attrs[name] = match[1];
    });

    return { tagName, id, classes, attrs };
  };

  // Helper function to truncate HTML for display
  const truncateHtml = (html, maxLength = 300) => {
    if (!html || html.length <= maxLength) return html;
    return html.substring(0, maxLength) + '...';
  };

  // Build issues HTML separately
  const issuesHtml = issues.map((issue, issueIdx) => {
    const nodesHtml = issue.nodes.map((node, nodeIdx) => {
      const targetStr = Array.isArray(node.target) ? node.target.join(' > ') : String(node.target);
      const failureSummary = node.failureSummary || 'No additional details available';
      const htmlSnippet = node.html || '';
      const elementDetails = parseElementDetails(htmlSnippet);

      // Build element details HTML
      let elementDetailsHtml = '';
      if (elementDetails && elementDetails.tagName) {
        const { tagName, id, classes, attrs } = elementDetails;

        // Tag badge
        elementDetailsHtml = `
              <div class="element-details">
                <div class="element-badges">
                  <span class="tag-badge">&lt;${escapeHtml(tagName)}&gt;</span>
                  ${id ? `<span class="id-badge">#${escapeHtml(id)}</span>` : ''}
                  ${classes.length > 0 ? `<span class="class-badges">${classes.slice(0, 5).map(c => '<span class="class-badge">.' + escapeHtml(c) + '</span>').join('')}${classes.length > 5 ? '<span class="more-badge">+' + (classes.length - 5) + ' more</span>' : ''}</span>` : ''}
                </div>
                ${Object.keys(attrs).length > 0 ? `
                <div class="element-attrs">
                  ${Object.entries(attrs).map(([name, value]) => `
                    <span class="attr-item">
                      <span class="attr-name">${escapeHtml(name)}:</span>
                      <span class="attr-value">${escapeHtml(value.length > 50 ? value.substring(0, 50) + '...' : value)}</span>
                    </span>
                  `).join('')}
                </div>
                ` : ''}
              </div>`;
      }

      // Build HTML snippet section
      const htmlSnippetHtml = htmlSnippet ? `
              <div class="html-snippet">
                <div class="snippet-header">
                  <span class="snippet-label">📄 HTML Source</span>
                </div>
                <pre><code>${escapeHtml(truncateHtml(htmlSnippet, 400))}</code></pre>
              </div>` : '';

      return `
            <div class="occurrence">
              <div class="occurrence-header">
                <span class="occurrence-number">#${nodeIdx + 1}</span>
                <span class="occurrence-label">Element Location</span>
              </div>
              ${elementDetailsHtml}
              <div class="occurrence-selector">
                <code>${escapeHtml(targetStr)}</code>
              </div>
              ${htmlSnippetHtml}
              ${node.screenshot ? `
              <div class="occurrence-screenshot">
                <div class="snippet-header">
                  <span class="snippet-label">📸 Screenshot</span>
                </div>
                <div class="screenshot-container">
                    <img src="${node.screenshot}" alt="Element Screenshot" loading="lazy" />
                </div>
              </div>` : ''}
              <div class="occurrence-details">
                <strong>Issue Details:</strong>
                <p>${escapeHtml(failureSummary)}</p>
              </div>
            </div>`;
    }).join('');

    const impactClass = issue.impact || 'minor';
    const impactIcon = {
      critical: '🔴',
      serious: '🟠',
      moderate: '🟡',
      minor: '🔵'
    }[impactClass] || '⚪';

    return `
        <div class="issue" id="issue-${issueIdx}">
          <div class="issue-number">Issue ${issueIdx + 1} of ${issues.length}</div>
          <div class="issue-header">
            <div class="issue-title-row">
              <div class="badge-group">
                <span class="badge ${impactClass}">${impactIcon} ${impactClass.toUpperCase()}</span>
                ${issue.wcagLevel ? `<span class="badge wcag-badge-${issue.wcagLevel.toLowerCase()}">WCAG ${issue.wcagLevel}</span>` : ''}
                ${issue.wcagVersions && issue.wcagVersions.length > 0 ? `<span class="badge version-badge">${issue.wcagVersions.join(', ')}</span>` : ''}
              </div>
              <span class="issue-id">${issue.id}</span>
            </div>
          </div>
          <h3 class="issue-title">${escapeHtml(issue.help)}</h3>
          <div class="issue-description">
            <p>${escapeHtml(issue.description || 'No description available')}</p>
          </div>
          <div class="issue-meta">
            <div class="meta-item">
              <strong>Impact Level:</strong> ${impactClass}
            </div>
            <div class="meta-item">
              <strong>WCAG Rule:</strong> ${issue.id}
            </div>
            ${issue.wcagLevel ? `<div class="meta-item"><strong>WCAG Level:</strong> ${issue.wcagLevel}</div>` : ''}
            <div class="meta-item">
              <strong>Affected Elements:</strong> ${issue.nodes.length}
            </div>
          </div>
          <div class="issue-help">
            <a href="${issue.helpUrl}" target="_blank" rel="noopener noreferrer">
              📚 Learn more about this accessibility issue →
            </a>
          </div>
          <div class="occurrences-section">
            <h4>📍 Affected Elements (${issue.nodes.length} total)</h4>
            ${nodesHtml}
          </div>
        </div>`;
  }).join('');

  // Build Keyboard Results HTML
  let keyboardHtml = '';
  if (keyboardResults) {
    const getStatusBadge = (passed) => passed
      ? '<span class="badge" style="background: #dcfce7; color: #166534; border: 1px solid #86efac; font-size: 0.65rem;">PASSED</span>'
      : '<span class="badge" style="background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; font-size: 0.65rem;">FAILED</span>';

    keyboardHtml = `
      <div class="section-header">
        <h2 style="font-size: 2.5rem; letter-spacing: -0.05em; font-weight: 900; color: #0f172a;">⌨️ Keyboard Compatibility</h2>
        <p style="font-size: 1.1rem; color: #64748b;">Comprehensive audit of focus management and interactive navigation</p>
      </div>
      
      <div class="summary-section" style="background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border-radius: 24px; border: 1px solid #bae6fd; margin-bottom: 3rem;">
        <div class="summary" style="display: flex; justify-content: space-around; padding: 1rem 0;">
            <div class="card" style="border: none; background: transparent; box-shadow: none;">
                <h3 style="color: #0369a1; font-size: 4rem;">${keyboardResults.overallScore}%</h3>
                <p style="color: #0c4a6e; font-weight: 800; letter-spacing: 0.1em;">Overall Compliance</p>
            </div>
            <div class="card" style="border: none; background: transparent; box-shadow: none;">
                <h3 style="${keyboardResults.totalIssues === 0 ? 'color: #059669;' : 'color: #dc2626;'} font-size: 4rem;">${keyboardResults.totalIssues}</h3>
                <p style="color: ${keyboardResults.totalIssues === 0 ? '#064e3b;' : '#7f1d1d;'} font-weight: 800; letter-spacing: 0.1em;">Accessibility Blockers</p>
            </div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1.5rem; margin-bottom: 4rem;">
        ${Object.entries(keyboardResults.tests).map(([key, test]) => `
          <div style="background: white; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
            <header style="background: #f8fafc; padding: 1.25rem; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
              <h4 style="font-size: 1rem; font-weight: 800; color: #1e293b; text-transform: capitalize;">${key.replace(/([A-Z])/g, ' $1').trim()}</h4>
              ${getStatusBadge(test.passed)}
            </header>
            <div style="padding: 1.5rem;">
              ${test.issues && test.issues.length > 0 ? `
                <div style="display: flex; flex-direction: column; gap: 1rem;">
                  ${test.issues.map(issue => `
                    <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 1rem; border-radius: 8px;">
                      <div style="font-weight: 700; color: #991b1b; font-size: 0.9rem; margin-bottom: 0.25rem;">${escapeHtml(issue.type || 'Detection Error')}</div>
                      <p style="color: #7f1d1d; font-size: 0.85rem; line-height: 1.5;">${escapeHtml(issue.message)}</p>
                      ${issue.element ? `
                        <div style="margin-top: 0.75rem; font-family: monospace; font-size: 0.75rem; color: #ef4444; background: white; padding: 0.5rem; border-radius: 4px; border: 1px solid #fecaca;">
                          ${escapeHtml(issue.element.selector || issue.element.tagName)}
                        </div>
                      ` : ''}
                    </div>
                  `).join('')}
                </div>
              ` : `
                <div style="text-align: center; color: #059669; font-size: 0.85rem; font-weight: 600;">
                  ✓ No issues detected in this category.
                </div>
              `}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AccessiSense Report - ${issues.length} Issues Found</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6; 
      color: #1f2937; 
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 2rem 1rem;
      min-height: 100vh;
    }
    
    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      overflow: hidden;
    }
    
    .header {
      background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
      color: white;
      padding: 3rem 2rem;
      text-align: center;
    }
    
    .header h1 {
      font-size: 2.5rem;
      font-weight: 800;
      margin-bottom: 1rem;
      text-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }
    
    .header-meta {
      display: flex;
      justify-content: center;
      gap: 2rem;
      flex-wrap: wrap;
      margin-top: 1.5rem;
      font-size: 0.95rem;
      opacity: 0.95;
    }
    
    .header-meta-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    
    .header-meta-item strong {
      font-weight: 600;
    }
    
    .summary-section {
      padding: 2rem;
      background: #f9fafb;
      border-bottom: 2px solid #e5e7eb;
    }
    
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1.5rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .card {
      background: white;
      padding: 2rem;
      border-radius: 12px;
      text-align: center;
      border: 2px solid #e5e7eb;
      box-shadow: 0 4px 6px rgba(0,0,0,0.05);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    
    .card:hover {
      transform: translateY(-4px);
      box-shadow: 0 8px 12px rgba(0,0,0,0.1);
    }
    
    .card h3 {
      font-size: 3rem;
      font-weight: 800;
      color: #2563eb;
      margin-bottom: 0.5rem;
    }
    
    .card p {
      color: #6b7280;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 600;
    }
    
    .card.critical h3 { color: #dc2626; }
    .card.serious h3 { color: #ea580c; }
    .card.moderate h3 { color: #ca8a04; }
    .card.minor h3 { color: #2563eb; }
    
    .content {
      padding: 2rem;
    }
    
    .section-header {
      text-align: center;
      margin: 2rem 0 3rem;
    }
    
    .section-header h2 {
      font-size: 2rem;
      color: #1e40af;
      margin-bottom: 0.5rem;
    }
    
    .section-header p {
      color: #6b7280;
      font-size: 1rem;
    }
    
    .issue {
      background: white;
      border: 2px solid #e5e7eb;
      border-radius: 12px;
      padding: 2rem;
      margin-bottom: 2rem;
      box-shadow: 0 2px 4px rgba(0,0,0,0.05);
      page-break-inside: avoid;
    }
    
    .issue-number {
      display: inline-block;
      background: #f3f4f6;
      color: #6b7280;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.25rem 0.75rem;
      border-radius: 6px;
      margin-bottom: 1rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    
    .issue-header {
      margin-bottom: 1rem;
    }
    
    .issue-title-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
    }
    
    .badge-group {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      align-items: center;
    }
    
    .badge {
      padding: 0.5rem 1rem;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.025em;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
    
    .badge.critical {
      background: #fee2e2;
      color: #991b1b;
      border: 2px solid #fca5a5;
    }
    
    .badge.serious {
      background: #ffedd5;
      color: #9a3412;
      border: 2px solid #fdba74;
    }
    
    .badge.moderate {
      background: #fef9c3;
      color: #854d0e;
      border: 2px solid #fde047;
    }
    
    .badge.minor {
      background: #dbeafe;
      color: #1e40af;
      border: 2px solid #93c5fd;
    }
    
    .badge.wcag-badge-a {
      background: #10b98120;
      color: #059669;
      border: 2px solid #10b981;
      font-size: 0.75rem;
    }
    
    .badge.wcag-badge-aa {
      background: #3b82f620;
      color: #1d4ed8;
      border: 2px solid #3b82f6;
      font-size: 0.75rem;
    }
    
    .badge.wcag-badge-aaa {
      background: #8b5cf620;
      color: #6d28d9;
      border: 2px solid #8b5cf6;
      font-size: 0.75rem;
    }
    
    .badge.version-badge {
      background: #f3f4f6;
      color: #6b7280;
      border: 2px solid #d1d5db;
      font-size: 0.7rem;
    }
    
    .issue-id {
      font-family: 'Courier New', monospace;
      color: #6b7280;
      font-size: 0.875rem;
      background: #f3f4f6;
      padding: 0.25rem 0.75rem;
      border-radius: 6px;
    }
    
    .issue-title {
      font-size: 1.5rem;
      color: #1f2937;
      margin: 1rem 0;
      font-weight: 700;
    }
    
    .issue-description {
      background: #f9fafb;
      padding: 1.5rem;
      border-radius: 8px;
      border-left: 4px solid #3b82f6;
      margin: 1.5rem 0;
    }
    
    .issue-description p {
      color: #4b5563;
      line-height: 1.7;
    }
    
    .issue-meta {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
      margin: 1.5rem 0;
      padding: 1.5rem;
      background: #f9fafb;
      border-radius: 8px;
    }
    
    .meta-item {
      font-size: 0.875rem;
    }
    
    .meta-item strong {
      color: #1f2937;
      display: block;
      margin-bottom: 0.25rem;
    }
    
    .issue-help {
      margin: 1.5rem 0;
    }
    
    .issue-help a {
      color: #2563eb;
      text-decoration: none;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      background: #eff6ff;
      border-radius: 8px;
      transition: all 0.2s;
    }
    
    .issue-help a:hover {
      background: #dbeafe;
      transform: translateX(4px);
    }
    
    .occurrences-section {
      margin-top: 2rem;
      padding-top: 2rem;
      border-top: 2px solid #e5e7eb;
    }
    
    .occurrences-section h4 {
      font-size: 1.25rem;
      color: #1f2937;
      margin-bottom: 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    
    .occurrence {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-left: 4px solid #3b82f6;
      border-radius: 8px;
      padding: 1.5rem;
      margin-bottom: 1rem;
    }
    
    .occurrence-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
    }
    
    .occurrence-number {
      background: #3b82f6;
      color: white;
      font-weight: 700;
      font-size: 0.75rem;
      padding: 0.25rem 0.75rem;
      border-radius: 6px;
    }
    
    .occurrence-label {
      color: #6b7280;
      font-size: 0.875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    
    .occurrence-selector {
      margin: 1rem 0;
    }
    
    .occurrence-selector code {
      display: block;
      background: white;
      padding: 1rem;
      border-radius: 6px;
      font-size: 0.875rem;
      word-break: break-all;
      font-family: 'Courier New', monospace;
      border: 1px solid #e5e7eb;
      color: #1f2937;
      line-height: 1.6;
    }
    
    .occurrence-details {
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid #e5e7eb;
    }
    
    .occurrence-details strong {
      color: #1f2937;
      display: block;
      margin-bottom: 0.5rem;
      font-size: 0.875rem;
    }
    
    .occurrence-details p {
      color: #4b5563;
      font-size: 0.875rem;
      line-height: 1.6;
    }
    
    /* Element Details Styles */
    .element-details {
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      border-radius: 8px;
      padding: 1rem;
      margin: 1rem 0;
    }
    
    .element-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      margin-bottom: 0.75rem;
    }
    
    .tag-badge {
      display: inline-block;
      background: linear-gradient(135deg, #3b82f6, #1d4ed8);
      color: white;
      font-family: 'Courier New', monospace;
      font-size: 0.8rem;
      font-weight: 700;
      padding: 0.35rem 0.75rem;
      border-radius: 6px;
    }
    
    .id-badge {
      display: inline-block;
      background: linear-gradient(135deg, #8b5cf6, #6d28d9);
      color: white;
      font-family: 'Courier New', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.3rem 0.6rem;
      border-radius: 4px;
    }
    
    .class-badges {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 0.25rem;
    }
    
    .class-badge {
      display: inline-block;
      background: #dbeafe;
      color: #1e40af;
      font-family: 'Courier New', monospace;
      font-size: 0.7rem;
      font-weight: 500;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      border: 1px solid #93c5fd;
    }
    
    .more-badge {
      display: inline-block;
      background: #f3f4f6;
      color: #6b7280;
      font-size: 0.65rem;
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
    }
    
    .element-attrs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    
    .attr-item {
      display: inline-flex;
      align-items: center;
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 4px;
      padding: 0.25rem 0.5rem;
      font-size: 0.75rem;
    }
    
    .attr-name {
      color: #059669;
      font-weight: 600;
      margin-right: 0.25rem;
    }
    
    .attr-value {
      color: #6b7280;
      font-family: 'Courier New', monospace;
      word-break: break-all;
    }
    
    /* HTML Snippet Styles */
    .html-snippet {
      background: #1e293b;
      border-radius: 8px;
      overflow: hidden;
      margin: 1rem 0;
    }
    
    .snippet-header {
      background: #334155;
      padding: 0.5rem 1rem;
      border-bottom: 1px solid #475569;
    }
    
    .snippet-label {
      color: #94a3b8;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    
    .html-snippet pre {
      margin: 0;
      padding: 1rem;
      overflow-x: auto;
    }
    
    .html-snippet code {
      display: block;
      color: #e2e8f0;
      font-family: 'Courier New', Consolas, Monaco, monospace;
      font-size: 0.8rem;
      line-height: 1.6;
      white-space: pre-wrap;
      word-break: break-all;
    }

    /* Screenshot Styles */
    .occurrence-screenshot {
      background: #f8fafc;
      border-radius: 8px;
      overflow: hidden;
      margin: 1rem 0;
      border: 1px solid #e2e8f0;
    }
    
    .screenshot-container {
      padding: 1rem;
      display: flex;
      justify-content: center;
      background: repeating-conic-gradient(#f1f5f9 0% 25%, #fff 0% 50%) 50% / 20px 20px;
    }
    
    .screenshot-container img {
      max-width: 100%;
      height: auto;
      border: 2px solid #cbd5e1;
      border-radius: 4px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    }
    
    .footer {
      background: #f9fafb;
      padding: 2rem;
      text-align: center;
      border-top: 2px solid #e5e7eb;
      margin-top: 3rem;
    }
    
    .footer p {
      color: #6b7280;
      font-size: 0.875rem;
    }
    
    .footer strong {
      color: #1f2937;
    }
    
    @media print {
      body { background: white; padding: 0; }
      .container { box-shadow: none; }
      .issue { page-break-inside: avoid; }
      @page { margin: 1.5cm; }
    }
    
    @media (max-width: 768px) {
      .header h1 { font-size: 1.75rem; }
      .summary { grid-template-columns: 1fr 1fr; }
      .card h3 { font-size: 2rem; }
      .issue-title { font-size: 1.25rem; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🔍 AccessiSense Accessibility Report</h1>
      <div class="header-meta">
        <div class="header-meta-item">
          <strong>URL:</strong> ${escapeHtml(url)}
        </div>
        <div class="header-meta-item">
          <strong>Generated:</strong> ${timestamp}
        </div>
        <div class="header-meta-item">
          <strong>Issues Found:</strong> ${issues.length}
        </div>
      </div>
    </div>

    <div class="summary-section">
      <div class="summary">
        <div class="card">
          <h3>${summary.total}</h3>
          <p>Total Issues</p>
        </div>
        <div class="card critical">
          <h3>${summary.critical}</h3>
          <p>Critical</p>
        </div>
        <div class="card serious">
          <h3>${summary.serious}</h3>
          <p>Serious</p>
        </div>
        <div class="card moderate">
          <h3>${summary.moderate}</h3>
          <p>Moderate</p>
        </div>
      </div>
    </div>
    
    ${wcagBreakdown.A + wcagBreakdown.AA + wcagBreakdown.AAA > 0 ? `
    <div class="summary-section" style="padding-top: 0;">
      <h3 style="text-align: center; color: #1e40af; margin-bottom: 1.5rem; font-size: 1.25rem;">WCAG Conformance Level Breakdown</h3>
      <div class="summary">
        <div class="card" style="border-left: 4px solid #10b981;">
          <h3 style="color: #059669;">${wcagBreakdown.A}</h3>
          <p>Level A Issues</p>
        </div>
        <div class="card" style="border-left: 4px solid #3b82f6;">
          <h3 style="color: #1d4ed8;">${wcagBreakdown.AA}</h3>
          <p>Level AA Issues</p>
        </div>
        <div class="card" style="border-left: 4px solid #8b5cf6;">
          <h3 style="color: #6d28d9;">${wcagBreakdown.AAA}</h3>
          <p>Level AAA Issues</p>
        </div>
      </div>
    </div>
    ` : ''}

    ${aiInsights ? `
    <div class="section-header">
        <h2>✨ AI Accessibility Insights</h2>
        <p>Smart analysis and prioritization powered by Gemini AI</p>
    </div>

    <div class="summary-section" style="background: white; border: none; padding-top: 0;">
        <div class="summary">
            <div class="card" style="border-left: 4px solid #8b5cf6;">
                <h3 style="color: #7c3aed;">${aiInsights.score}</h3>
                <p>AI Score</p>
            </div>
            <div class="card" style="border-left: 4px solid #3b82f6; text-align: left; grid-column: span 2;">
                <h4 style="color: #1e40af; margin-bottom: 0.5rem;">Executive Summary</h4>
                <p style="text-transform: none; font-weight: 400; color: #4b5563;">${escapeHtml(aiInsights.summary)}</p>
            </div>
        </div>
    </div>

    <div class="content" style="padding-top: 0;">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem;">
            ${aiInsights.priorities && aiInsights.priorities.length > 0 ? `
            <div class="issue" style="margin-top: 0;">
                <h3 class="issue-title" style="color: #991b1b; font-size: 1.25rem;">🔥 Top Priorities</h3>
                <ul style="list-style: none; padding: 0;">
                    ${aiInsights.priorities.map((p, i) => `
                        <li style="background: #fef2f2; border: 1px solid #fee2e2; padding: 1rem; margin-bottom: 0.5rem; border-radius: 8px; color: #991b1b;">
                            <strong>#${i + 1}</strong> ${escapeHtml(p)}
                        </li>
                    `).join('')}
                </ul>
            </div>
            ` : ''}

            ${aiInsights.quickWins && aiInsights.quickWins.length > 0 ? `
            <div class="issue" style="margin-top: 0;">
                <h3 class="issue-title" style="color: #0f766e; font-size: 1.25rem;">⚡ Quick Wins</h3>
                <ul style="list-style: none; padding: 0;">
                    ${aiInsights.quickWins.map(w => `
                        <li style="background: #f0fdfa; border: 1px solid #ccfbf1; padding: 1rem; margin-bottom: 0.5rem; border-radius: 8px; color: #0f766e; display: flex; gap: 0.5rem;">
                            <span>✓</span> ${escapeHtml(w)}
                        </li>
                    `).join('')}
                </ul>
            </div>
            ` : ''}
        </div>
    </div>
    ` : ''}

    ${keyboardResults ? keyboardHtml : ''}

    ${metrics ? `
    <div class="content">
      <div class="section-header">
        <h2>📊 System & Performance Metrics</h2>
        <p>Technical indicators affecting accessibility and user experience</p>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem; margin-bottom: 2rem;">
          <div class="card" style="text-align: left; padding: 1.5rem; border-left: 4px solid var(--primary); display: block;">
              <span style="font-size: 0.7rem; font-weight: 800; color: #64748b; text-transform: uppercase;">DOM Complexity</span>
              <div style="font-size: 1.75rem; font-weight: 900; color: #1e293b; margin-top: 0.25rem;">${metrics.domDepth} levels</div>
              <p style="font-size: 0.75rem; color: #94a3b8; margin-top: 0.5rem;">Maximum tag depth</p>
          </div>
          <div class="card" style="text-align: left; padding: 1.5rem; border-left: 4px solid var(--primary); display: block;">
              <span style="font-size: 0.7rem; font-weight: 800; color: #64748b; text-transform: uppercase;">Page Load Time</span>
              <div style="font-size: 1.75rem; font-weight: 900; color: #1e293b; margin-top: 0.25rem;">${Math.round(metrics.loadTime)}ms</div>
              <p style="font-size: 0.75rem; color: #94a3b8; margin-top: 0.5rem;">Navigation duration</p>
          </div>
          <div class="card" style="text-align: left; padding: 1.5rem; border-left: 4px solid var(--primary); display: block;">
              <span style="font-size: 0.7rem; font-weight: 800; color: #64748b; text-transform: uppercase;">Page Weight</span>
              <div style="font-size: 1.75rem; font-weight: 900; color: #1e293b; margin-top: 0.25rem;">${Math.round(metrics.pageWeight / 1024)} KB</div>
              <p style="font-size: 0.75rem; color: #94a3b8; margin-top: 0.5rem;">Resource size</p>
          </div>
          <div class="card" style="text-align: left; padding: 1.5rem; border-left: 4px solid var(--primary); display: block;">
              <span style="font-size: 0.7rem; font-weight: 800; color: #64748b; text-transform: uppercase;">Interactive El.</span>
              <div style="font-size: 1.75rem; font-weight: 900; color: #1e293b; margin-top: 0.25rem;">${metrics.interactiveElements}</div>
              <p style="font-size: 0.75rem; color: #94a3b8; margin-top: 0.5rem;">Focusable controls</p>
          </div>
      </div>
    </div>
    ` : ''}

    <div class="content">
      <div class="section-header">
        <h2>📋 Detailed Issue Breakdown</h2>
        <p>Complete analysis of all ${issues.length} accessibility issues found on this page</p>
      </div>

      ${issuesHtml}
    </div>

    <div class="footer">
      <p>
        <strong>Report Complete</strong> • Generated by AccessiSense • 
        ${issues.length} issues documented across ${issues.reduce((sum, i) => sum + i.nodes.length, 0)} element occurrences
      </p>
      <p style="margin-top: 0.5rem; font-size: 0.75rem;">
        For best results, print this report to PDF using your browser's print function
      </p>
    </div>
  </div>
</body>
</html>`;

  if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    try {
      const blob = new Blob([htmlContent], { type: 'text/html; charset=utf-8' });
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `accessisense-report-${Date.now()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('AccessiSense: Failed to generate report download', error);
    }
  }

  return htmlContent;
};

export const exportJson = (issues, keyboardResults = null, aiInsights = null, metrics = null) => {
  try {
    const data = {
      timestamp: new Date().toISOString(),
      url: typeof window !== 'undefined' ? window.location.href : 'Multiple Pages',
      totalIssues: issues.length,
      totalOccurrences: issues.reduce((sum, i) => sum + i.nodes.length, 0),
      summary: {
        critical: issues.filter(i => i.impact === 'critical').length,
        serious: issues.filter(i => i.impact === 'serious').length,
        moderate: issues.filter(i => i.impact === 'moderate').length,
        minor: issues.filter(i => i.impact === 'minor').length,
      },
      issues,
      keyboardResults,
      aiInsights,
      metrics
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json; charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accessisense-data-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('AccessiSense: Failed to export JSON', error);
    if (typeof window !== 'undefined') {
      alert('Failed to export data. Please try again.');
    }
  }
};

export const exportCSV = (issues) => {
  if (!issues || issues.length === 0) return;

  // Define CSV headers
  const headers = [
    'Issue ID',
    'Impact',
    'Title',
    'Description',
    'WCAG Level',
    'WCAG Criteria',
    'Element Selector',
    'HTML Snippet'
  ];

  // Convert issues to CSV rows
  const rows = issues.flatMap(issue =>
    issue.nodes.map(node => {
      const selector = Array.isArray(node.target) ? node.target.join(' > ') : node.target;
      const html = node.html ? node.html.replace(/"/g, '""').replace(/\n/g, ' ') : '';

      return [
        `"${issue.id}"`,
        `"${issue.impact}"`,
        `"${issue.help.replace(/"/g, '""')}"`,
        `"${(issue.description || '').replace(/"/g, '""')}"`,
        `"${issue.wcagLevel || ''}"`,
        `"${issue.tags.filter(t => t.startsWith('wcag')).join(', ')}"`,
        `"${selector.replace(/"/g, '""')}"`,
        `"${html}"`
      ].join(',');
    })
  );

  const csvContent = [headers.join(','), ...rows].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `accessisense-issues-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
