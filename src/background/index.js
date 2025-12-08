console.log('AccessiSense background script loaded');
import './unifiedAIService.js';
import { generateMultiPageReport } from '../components/MultiPageScanner.js';

// Handle multi-page scanning requests
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'scan_multiple_pages') {
        handleMultiPageScan(request.urls).then(results => {
            // Generate and download the multi-page report
            try {
                generateMultiPageReport(results);
                sendResponse({ success: true });
            } catch (error) {
                console.error('Report generation error:', error);
                sendResponse({ success: false, error: error.message });
            }
        }).catch(error => {
            console.error('Multi-page scan error:', error);
            sendResponse({ success: false, error: error.message });
        });
        return true; // Keep the message channel open for async response
    } else if (request.action === 'resize_window') {
        // Handle window resizing for responsiveness testing
        const { width, height } = request;
        chrome.windows.getCurrent((window) => {
            chrome.windows.update(window.id, {
                width: width,
                height: height,
                state: 'normal' // Ensure it's not maximized/minimized
            }).then(() => {
                sendResponse({ success: true });
            }).catch((error) => {
                console.error('Resize error:', error);
                sendResponse({ success: false, error: error.message });
            });
        });
        return true; // Async response
    }
});

async function handleMultiPageScan(urls) {
    const allResults = [];

    for (const url of urls) {
        try {
            // Create a new tab for each URL
            const tab = await chrome.tabs.create({ url, active: false });

            // Wait for the page to load
            await new Promise((resolve) => {
                const listener = (tabId, changeInfo) => {
                    if (tabId === tab.id && changeInfo.status === 'complete') {
                        chrome.tabs.onUpdated.removeListener(listener);
                        setTimeout(resolve, 1000); // Extra delay for JS execution
                    }
                };
                chrome.tabs.onUpdated.addListener(listener);
            });

            // Request scan from content script
            const response = await chrome.tabs.sendMessage(tab.id, { action: 'run_scan' });

            allResults.push({
                url,
                timestamp: new Date().toISOString(),
                issues: response?.issues || []
            });

            // Close the tab
            await chrome.tabs.remove(tab.id);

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
}
