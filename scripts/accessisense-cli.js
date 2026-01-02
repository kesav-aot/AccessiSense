#!/usr/bin/env node

/**
 * AccessiSense CLI - Run accessibility scans from the command line.
 * 
 * Usage: node accessisense-cli.js <url> [--json]
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

async function runScan(url, options = {}) {
    console.log(`Starting scan for: ${url}...`);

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

        // Inject axe-core
        // Note: In a production CLI, we'd bundle this or use a CDN
        await page.addScriptTag({ url: 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.7.2/axe.min.js' });

        // Run axe-core
        const results = await page.evaluate(async () => {
            return await window.axe.run();
        });

        if (options.json) {
            console.log(JSON.stringify(results, null, 2));
        } else {
            console.log('\n--- AccessiSense Scan Results ---');
            console.log(`URL: ${url}`);
            console.log(`Timestamp: ${new Date().toISOString()}`);
            console.log(`Violations: ${results.violations.length}`);
            console.log(`Passes: ${results.passes.length}`);
            console.log('---------------------------------\n');

            if (results.violations.length > 0) {
                console.log('CRITICAL ISSUES:');
                results.violations
                    .filter(v => v.impact === 'critical')
                    .forEach(v => console.log(`- [${v.id}] ${v.help} (${v.nodes.length} occurrences)`));

                console.log('\nSERIOUS ISSUES:');
                results.violations
                    .filter(v => v.impact === 'serious')
                    .forEach(v => console.log(`- [${v.id}] ${v.help} (${v.nodes.length} occurrences)`));
            } else {
                console.log('✅ No accessibility violations found!');
            }
        }

        return results;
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

if (!urlArg) {
    console.log('AccessiSense CLI');
    console.log('Usage: node accessisense-cli.js <url> [--json]');
    process.exit(1);
}

runScan(urlArg, { json: isJson });
