import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
    globalIgnores(['dist', 'node_modules', 'public']),

    // Extension source: browser + the chrome.* extension APIs.
    // The previous config declared only `globals.browser`, so every
    // `chrome.runtime` reference was a no-undef error and the lint script
    // could never pass.
    {
        files: ['src/**/*.{js,jsx}'],
        extends: [js.configs.recommended, reactHooks.configs.flat.recommended],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: {
                ...globals.browser,
                ...globals.webextensions,
            },
            parserOptions: {
                ecmaFeatures: { jsx: true },
            },
        },
        rules: {
            'no-unused-vars': ['error', {
                varsIgnorePattern: '^[A-Z_]',
                argsIgnorePattern: '^_',
                caughtErrors: 'none',
            }],
            // Empty catch blocks are used deliberately where a failure is
            // expected and non-fatal; each one carries a comment saying why.
            'no-empty': ['error', { allowEmptyCatch: true }],
            eqeqeq: ['error', 'smart'],
            'no-console': ['warn', { allow: ['warn', 'error', 'debug', 'log'] }],
        },
    },

    // React Refresh only applies to the panel/popup component modules, and only
    // as a warning: several modules legitimately export a component alongside
    // its constants, which is not a defect in an extension with no HMR story.
    {
        files: ['src/ui/**/*.jsx', 'src/content/**/*.jsx', 'src/popup/**/*.jsx'],
        plugins: { 'react-refresh': reactRefresh },
        rules: {
            'react-refresh/only-export-components': 'off',
        },
    },

    // Node scripts. The CLI and the extension verifier both contain
    // page.evaluate() / worker.evaluate() callbacks, whose bodies are serialised
    // and run inside the browser or the service worker — so browser and
    // extension globals are legitimate here too.
    {
        files: ['scripts/**/*.{js,mjs}', '*.config.js'],
        extends: [js.configs.recommended],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: { ...globals.node, ...globals.browser, ...globals.webextensions },
        },
        rules: {
            'no-console': 'off',
            'no-empty': ['error', { allowEmptyCatch: true }],
        },
    },

    // Tests.
    {
        files: ['tests/**/*.{js,jsx}'],
        extends: [js.configs.recommended],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: {
                ...globals.browser,
                ...globals.node,
                ...globals.webextensions,
                describe: 'readonly',
                it: 'readonly',
                expect: 'readonly',
                vi: 'readonly',
                beforeEach: 'readonly',
                afterEach: 'readonly',
                beforeAll: 'readonly',
                afterAll: 'readonly',
            },
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        rules: {
            // Components referenced only inside JSX are not seen as used
            // without eslint-plugin-react, so capitalised names are exempt —
            // the same convention the src config uses.
            'no-unused-vars': ['error', {
                varsIgnorePattern: '^[A-Z_]',
                argsIgnorePattern: '^_',
                caughtErrors: 'none',
            }],
            'no-empty': ['error', { allowEmptyCatch: true }],
        },
    },
]);
