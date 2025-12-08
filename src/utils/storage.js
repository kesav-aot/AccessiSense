export const saveScanToHistory = async (scanResult) => {
    try {
        const history = await getScanHistory();
        const newEntry = {
            id: Date.now(),
            date: new Date().toISOString(),
            url: window.location.href,
            issueCount: scanResult.length,
            criticalCount: scanResult.filter(i => i.impact === 'critical').length,
            seriousCount: scanResult.filter(i => i.impact === 'serious').length,
        };
        // Keep last 50 entries
        const updatedHistory = [newEntry, ...history].slice(0, 50);
        await chrome.storage.local.set({ scanHistory: updatedHistory });
        return updatedHistory;
    } catch (error) {
        console.error('Failed to save scan history:', error);
        return [];
    }
};

export const getScanHistory = async () => {
    try {
        const result = await chrome.storage.local.get('scanHistory');
        return result.scanHistory || [];
    } catch (error) {
        console.error('Failed to get scan history:', error);
        return [];
    }
};

export const clearScanHistory = async () => {
    try {
        await chrome.storage.local.remove('scanHistory');
        return [];
    } catch (error) {
        console.error('Failed to clear scan history:', error);
        return [];
    }
};
