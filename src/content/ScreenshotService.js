import html2canvas from 'html2canvas';

/**
 * Captures a screenshot of a specific DOM element.
 * @param {string|HTMLElement} target - The CSS selector or DOM element to capture.
 * @returns {Promise<string|null>} - A Promise resolving to the Base64 image string, or null if failed.
 */
export const captureNodeScreenshot = async (target) => {
    try {
        let element = target;
        if (typeof target === 'string') {
            element = document.querySelector(target);
        }

        if (!element) {
            console.warn('ScreenshotService: Element not found for target:', target);
            return null;
        }

        // Ensure element is visible/scrolled into view for better capture
        // We use scrollIntoView with 'nearest' to minimize disruption
        element.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });

        // Add a small delay to allow any lazy-loading/rendering to settle
        await new Promise(resolve => setTimeout(resolve, 100));

        // Use html2canvas to capture the element
        const canvas = await html2canvas(element, {
            useCORS: true, // Allow capturing cross-origin images if configured correctly
            allowTaint: true,
            backgroundColor: null, // Transparent background if possible
            logging: false, // Reduce console noise
            scale: 1, // Default scale, can be increased for higher quality
        });

        // Convert to data URL
        return canvas.toDataURL('image/png');

    } catch (error) {
        console.error('ScreenshotService: Failed to capture screenshot:', error);
        return null;
    }
};
