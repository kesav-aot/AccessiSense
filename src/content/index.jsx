import React from 'react';
import { createRoot } from 'react-dom/client';
import Sidebar from './Sidebar';
import styles from '../index.css?inline';

console.log('AccessiSense content script loaded');

// Check if already injected to prevent duplicates
if (document.getElementById('accessisense-root')) {
    console.log('AccessiSense already loaded, skipping');
} else {
    const root = document.createElement('div');
    root.id = 'accessisense-root';
    // Ensure the host is on top but doesn't block interactions
    root.style.position = 'fixed';
    root.style.top = '0';
    root.style.left = '0';
    root.style.width = '100vw';
    root.style.height = '100vh';
    root.style.zIndex = '2147483647'; // Max z-index
    root.style.pointerEvents = 'none'; // Let clicks pass through
    document.body.appendChild(root);

    // Use Shadow DOM to isolate styles
    const shadow = root.attachShadow({ mode: 'open' });
    const shadowRoot = document.createElement('div');
    shadow.appendChild(shadowRoot);

    // Inject Tailwind/Custom styles into Shadow DOM
    const style = document.createElement('style');
    style.textContent = styles;
    shadow.appendChild(style);

    createRoot(shadowRoot).render(<Sidebar />);
    console.log('AccessiSense Sidebar mounted');
}
