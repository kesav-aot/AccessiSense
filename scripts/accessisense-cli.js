#!/usr/bin/env node

/**
 * AccessiSense CLI - Run accessibility scans from the command line.
 * 
 * Usage: node accessisense-cli.js <url> [--json] [--output <file>] [--wcag <level>] [--wcag-version <version>]
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildAxeConfig } from '../src/utils/wcagConfig.js';
import { generateReport } from '../src/components/ReportGenerator.js';

// ES Module dirname fix
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runScan(url, options = {}) {
  console.log(`Starting AccessiSense scan for: ${url}...`);
  console.log(`Configuration: WCAG ${options.wcagVersion} Level ${options.wcagLevel}`);

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Navigate to URL
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });

    // Inject axe-core from local node_modules
    const axePath = path.resolve(__dirname, '../node_modules/axe-core/axe.min.js');
    if (fs.existsSync(axePath)) {
      const axeContent = fs.readFileSync(axePath, 'utf8');
      await page.evaluate(axeContent);
    } else {
      console.warn('Local axe-core not found, falling back to CDN...');
      await page.addScriptTag({ url: 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.7.2/axe.min.js' });
    }

    // Prepare Axe Configuration
    // Map CLI args to config format (e.g. 'AA' -> ['wcag-aa'])
    const levelMap = {
      'A': ['wcag-a'],
      'AA': ['wcag-aa'],
      'AAA': ['wcag-aaa']
    };
    const levels = levelMap[options.wcagLevel] || ['wcag-aa'];
    const axConfig = buildAxeConfig(levels, options.wcagVersion, true);

    // Run axe-core with configuration
    const results = await page.evaluate(async (config) => {
      return await window.axe.run(document, config);
    }, axConfig);

    // Capture Page Metrics
    const metrics = await page.evaluate(() => {
      const getDomDepth = () => {
        let maxDepth = 0;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
        while (walker.nextNode()) {
          let depth = 0;
          let node = walker.currentNode;
          while (node.parentElement) {
            depth++;
            node = node.parentElement;
          }
          if (depth > maxDepth) maxDepth = depth;
        }
        return maxDepth;
      };

      return {
        domDepth: getDomDepth(),
        totalElements: document.querySelectorAll('*').length,
        interactiveElements: document.querySelectorAll('a, button, input, select, textarea').length,
        scripts: document.querySelectorAll('script').length,
        iframes: document.querySelectorAll('iframe').length,
        pageWeight: performance.getEntriesByType('resource').reduce((total, resource) => total + resource.transferSize, 0),
        loadTime: performance.timing.loadEventEnd - performance.timing.navigationStart
      };
    });

    // Structure results
    const structuredResults = {
      timestamp: new Date().toISOString(),
      url: url,
      issues: results.violations || [],
      metrics: metrics,
      passes: results.passes || [],
      incomplete: results.incomplete || [],
      configuration: {
        wcagLevel: options.wcagLevel,
        wcagVersion: options.wcagVersion
      }
    };

    // Output logic
    if (options.json) {
      console.log(JSON.stringify(structuredResults, null, 2));
    } else {
      console.log('\n--- AccessiSense Scan Results ---');
      console.log(`URL: ${url}`);
      console.log(`Timestamp: ${structuredResults.timestamp}`);
      console.log(`Violations: ${structuredResults.issues.length}`);
      console.log('---------------------------------\n');

      if (structuredResults.issues.length > 0) {
        structuredResults.issues.forEach(v => {
          const impact = v.impact ? v.impact.toUpperCase() : 'UNKNOWN';
          console.log(`[${impact}] ${v.help} (${v.id})`);
          console.log(`  Target: ${v.nodes.length > 0 ? v.nodes[0].target.join(' > ') : 'N/A'}`);
          console.log(`  Help: ${v.helpUrl}\n`);
        });
      } else {
        console.log('✅ No accessibility violations found!');
      }
    }

    if (options.output) {
      const outputPath = path.resolve(process.cwd(), options.output);

      if (outputPath.endsWith('.html')) {
        // Use shared ReportGenerator
        // Note: ReportGenerator might rely on window.location.href, we should mock or ensure it handles it.
        // It checks typeof window.

        // Enrich issues with what ReportGenerator expects if needed
        // It expects standard axe-core issue structure which we have.

        // We need to pass the URL to the report generator somehow if it relies on window.location
        // ReportGenerator uses: const url = typeof window !== 'undefined' ? window.location.href : 'Multiple Pages';
        // In Node, we can't easily change that without dirty hacks. The report will say 'Multiple Pages' or similar. 
        // That is acceptable for a CLI report unless we modify ReportGenerator to accept a URL param.

        const htmlContent = generateReport(
          structuredResults.issues,
          null, // No keyboard results
          null, // No AI insights
          structuredResults.metrics
        );

        // Post-process HTML to inject URL if needed (Hack to fix the URL display)
        const finalHtml = htmlContent.replace(
          'Multiple Pages',
          url
        );

        fs.writeFileSync(outputPath, finalHtml);
        console.log(`\nHTML report saved to: ${outputPath}`);
      } else {
        fs.writeFileSync(outputPath, JSON.stringify(structuredResults, null, 2));
        console.log(`\nJSON report saved to: ${outputPath}`);
      }
    }

    return structuredResults;

  } catch (error) {
    console.error(`Scan failed: ${error.message}`);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
  }
}

// CLI Entry Point
const args = process.argv.slice(2);
const urlArg = args.find(a => a.startsWith('http'));
const isJson = args.includes('--json');
const outputIndex = args.indexOf('--output');
const outputFile = outputIndex !== -1 ? args[outputIndex + 1] : null;

// Parse WCAG args
const wcagIndex = args.indexOf('--wcag');
const wcagLevel = wcagIndex !== -1 ? args[wcagIndex + 1].toUpperCase() : 'AA';

const versionIndex = args.indexOf('--wcag-version');
const wcagVersion = versionIndex !== -1 ? args[versionIndex + 1] : '2.1';

if (!urlArg) {
  console.log('AccessiSense CLI');
  console.log('Usage: node scripts/accessisense-cli.js <url> [options]');
  console.log('Options:');
  console.log('  --json             Output JSON key stats to stdout');
  console.log('  --output <file>    Save report to file (.json or .html)');
  console.log('  --wcag <level>     WCAG Level (A, AA, AAA) [default: AA]');
  console.log('  --wcag-version <v> WCAG Version (2.0, 2.1, 2.2) [default: 2.1]');
  process.exit(1);
}

runScan(urlArg, {
  json: isJson,
  output: outputFile,
  wcagLevel,
  wcagVersion
});
