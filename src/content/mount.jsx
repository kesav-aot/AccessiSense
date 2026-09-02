/**
 * Panel mounting, loaded on demand by the bootstrap.
 *
 * Kept separate so React, the panel and its stylesheet are only parsed once the
 * user actually opens the tool.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import Sidebar from './Sidebar.jsx';
import panelStyles from '../ui/panel.css?inline';

let mounted = null;

/**
 * Create the shadow-DOM host and render the panel into it.
 *
 * The host is appended to <html>, not <body>: the vision simulator applies a
 * CSS filter to the page, and a filter applies to the whole subtree — with the
 * panel inside <body> the tool's own UI was recoloured and blurred along with
 * the page it was measuring.
 *
 * Resolves only once the panel has registered its controls. React renders
 * asynchronously, so returning the API synchronously meant the very first
 * `toggle()` — the one triggered by the click that loaded the panel — landed
 * before `controls.toggle` existed and was silently dropped, leaving the user
 * looking at a page where nothing had happened.
 *
 * @param {string} rootId
 * @returns {Promise<{toggle: () => void, open: () => void}>}
 */
export function mountPanel(rootId) {
    if (mounted) return mounted;

    mounted = new Promise((resolve) => {
        const existing = document.getElementById(rootId);
        if (existing) existing.remove();

        const host = document.createElement('div');
        host.id = rootId;
        // Zero-size host; the panel and launcher position themselves, so
        // nothing sits over the page except the elements that need to.
        host.style.cssText = 'all:initial;position:static;width:0;height:0;';
        document.documentElement.appendChild(host);

        // Shadow DOM keeps the page's CSS out and the panel's CSS in.
        const shadow = host.attachShadow({ mode: 'open' });

        const style = document.createElement('style');
        style.textContent = panelStyles;
        shadow.appendChild(style);

        const mountPoint = document.createElement('div');
        shadow.appendChild(mountPoint);

        let settled = false;
        const onControls = (controls) => {
            if (settled) return;
            settled = true;
            resolve({
                toggle: () => controls.toggle?.(),
                open: () => controls.open?.(),
            });
        };

        createRoot(mountPoint).render(<Sidebar registerControls={onControls} />);

        // If the panel somehow never registers, resolve with no-ops rather than
        // leaving every caller awaiting forever.
        setTimeout(() => {
            if (settled) return;
            settled = true;
            console.warn('AccessiSense: the panel did not register its controls');
            resolve({ toggle: () => {}, open: () => {} });
        }, 5000);
    });

    return mounted;
}
