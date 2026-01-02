console.log('AccessiSense background script loaded');
import './unifiedAIService.js';
import { scanMultiplePages, generateMultiPageReport } from '../components/MultiPageScanner.js';

// Handle multi-page scanning requests
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'scan_multiple_pages') {
        scanMultiplePages(request.urls).then(async (scanSummary) => {
            // Generate and download the multi-page report
            try {
                // Pass null to force fetching from storage (as scanSummary doesn't contain the full data)
                const htmlContent = await generateMultiPageReport(null);

                // Convert to data URL for download
                // Using a more robust encoding for Service Workers
                const encoder = new TextEncoder();
                const data = encoder.encode(htmlContent);
                let binary = '';
                const len = data.byteLength;
                for (let i = 0; i < len; i++) {
                    binary += String.fromCharCode(data[i]);
                }
                const base64Content = btoa(binary);
                const dataUrl = `data:text/html;base64,${base64Content}`;

                chrome.downloads.download({
                    url: dataUrl,
                    filename: `accessisense-audit-${Date.now()}.html`,
                    saveAs: false
                }, (downloadId) => {
                    if (chrome.runtime.lastError) {
                        console.error('Download failed:', chrome.runtime.lastError);
                        sendResponse({ success: false, error: chrome.runtime.lastError.message });
                    } else {
                        sendResponse({ success: true, downloadId, summary: scanSummary });
                    }
                });
            } catch (error) {
                console.error('Report generation error stack:', error.stack);
                sendResponse({ success: false, error: `${error.name}: ${error.message}` });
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
