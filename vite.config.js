import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './src/manifest.json';

export default defineConfig({
    plugins: [
        react(),
        crx({ manifest }),
    ],
    build: {
        // axe-core is ~600 kB on its own and is loaded on demand by the content
        // script, not on page load. Raising the threshold keeps the warning
        // meaningful for chunks we actually control.
        chunkSizeWarningLimit: 700,
    },
});
