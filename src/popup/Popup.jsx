/**
 * Settings and launcher popup.
 *
 * Every control is now labelled: the previous version had four password inputs
 * and four selects sitting under <label> elements with no htmlFor and no id, so
 * a screen reader announced eight unlabelled controls, and there were no ARIA
 * attributes anywhere in the file.
 *
 * The multi-page section also reports the truth. It used to print "Scan failed.
 * Please try again." on every run — a duplicate background listener answered
 * first with "Unknown action" — and re-enabled its button immediately, letting
 * the user queue overlapping scans.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../ui/panel.css';
import { Announcer, useAnnouncer, Field, Button, IconButton, Disclosure } from '../ui/primitives.jsx';

const PROVIDER_MODELS = {
    gemini: [
        { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash — fast, supports images' },
        { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro — slower, more capable' },
        { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
    ],
    groq: [
        { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B' },
        { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B — fastest' },
        { value: 'qwen/qwen3-32b', label: 'Qwen3 32B' },
    ],
    openrouter: [
        { value: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B' },
        { value: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
        { value: 'openai/gpt-4o-mini', label: 'GPT-4o mini' },
        { value: 'mistralai/mistral-7b-instruct:free', label: 'Mistral 7B (free)' },
    ],
    bytez: [
        { value: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B' },
        { value: 'Qwen/Qwen3-Coder-30B-A3B-Instruct', label: 'Qwen3 Coder 30B' },
        { value: 'mistralai/Mistral-7B-Instruct-v0.1', label: 'Mistral 7B Instruct' },
    ],
};

const STORAGE_KEYS = {
    gemini: 'geminiApiKey',
    groq: 'groqApiKey',
    openrouter: 'openRouterApiKey',
    bytez: 'bytezApiKey',
};

const MODEL_KEYS = {
    gemini: 'geminiModel',
    groq: 'groqModel',
    openrouter: 'openRouterModel',
    bytez: 'bytezModel',
};

const MAX_URLS = 20;

/** The extension mark, matching public/icon-*.png. */
function Mark() {
    return (
        <svg className="as-popup-mark" viewBox="0 0 128 128" role="img" aria-label="AccessiSense">
            <rect x="1" y="1" width="126" height="126" rx="28" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <path
                d="M64 25 L30 103 M64 25 L98 103 M42 77 L86 77"
                stroke="#fff"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
        </svg>
    );
}

function Popup() {
    const [providerStatus, setProviderStatus] = useState(null);
    const [preference, setPreference] = useState('auto');
    const [keys, setKeys] = useState({ gemini: '', groq: '', openrouter: '', bytez: '' });
    const [models, setModels] = useState({});
    const [saving, setSaving] = useState(false);

    const [urls, setUrls] = useState(['']);
    const [urlErrors, setUrlErrors] = useState({});
    const [scanState, setScanState] = useState(null);
    const [scanOutcome, setScanOutcome] = useState(null);

    const [launchError, setLaunchError] = useState(null);
    const { status, alert, announce, announceError } = useAnnouncer();

    useEffect(() => {
        chrome.storage.local.get(
            [...Object.values(STORAGE_KEYS), ...Object.values(MODEL_KEYS), 'aiProvider'],
            (stored) => {
                setKeys({
                    gemini: stored[STORAGE_KEYS.gemini] || '',
                    groq: stored[STORAGE_KEYS.groq] || '',
                    openrouter: stored[STORAGE_KEYS.openrouter] || '',
                    bytez: stored[STORAGE_KEYS.bytez] || '',
                });
                setModels({
                    gemini: stored[MODEL_KEYS.gemini] || PROVIDER_MODELS.gemini[0].value,
                    groq: stored[MODEL_KEYS.groq] || PROVIDER_MODELS.groq[0].value,
                    openrouter: stored[MODEL_KEYS.openrouter] || PROVIDER_MODELS.openrouter[0].value,
                    bytez: stored[MODEL_KEYS.bytez] || PROVIDER_MODELS.bytez[0].value,
                });
                if (stored.aiProvider) setPreference(stored.aiProvider);
            }
        );

        chrome.runtime.sendMessage({ action: 'get_provider_status' })
            .then((response) => { if (response && !response.error) setProviderStatus(response); })
            .catch(() => { /* background not ready */ });
    }, []);

    const save = useCallback(async () => {
        setSaving(true);
        const problems = [];

        for (const [provider, key] of Object.entries(keys)) {
            const response = await chrome.runtime.sendMessage({
                action: 'set_api_key',
                provider,
                apiKey: key,
            });
            if (response && response.success === false) problems.push(`${provider}: ${response.error}`);
        }

        const providerResponse = await chrome.runtime.sendMessage({
            action: 'set_ai_provider',
            provider: preference,
        });
        if (providerResponse && providerResponse.success === false) problems.push(providerResponse.error);

        await chrome.storage.local.set({
            [MODEL_KEYS.gemini]: models.gemini,
            [MODEL_KEYS.groq]: models.groq,
            [MODEL_KEYS.openrouter]: models.openrouter,
            [MODEL_KEYS.bytez]: models.bytez,
        });

        const refreshed = await chrome.runtime.sendMessage({ action: 'get_provider_status' }).catch(() => null);
        if (refreshed && !refreshed.error) setProviderStatus(refreshed);

        setSaving(false);

        if (problems.length) announceError(`Some settings did not save: ${problems.join('; ')}`);
        else announce('Settings saved.');
    }, [keys, models, preference, announce, announceError]);

    const launch = useCallback(async () => {
        setLaunchError(null);
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) {
                setLaunchError('No active tab was found.');
                return;
            }
            if (/^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(tab.url || '')) {
                setLaunchError('Browser internal pages cannot be scanned. Open a normal web page and try again.');
                return;
            }

            // Injects on demand, so there is no "please refresh the page first"
            // dead end any more.
            const prepared = await chrome.runtime.sendMessage({ action: 'ensure_content_script', tabId: tab.id });
            if (!prepared?.ok) {
                setLaunchError(prepared?.error || 'The audit script could not be injected into this page.');
                return;
            }

            await chrome.tabs.sendMessage(tab.id, { action: 'toggle_sidebar' });
            window.close();
        } catch (error) {
            setLaunchError(error?.message || 'The panel could not be opened.');
        }
    }, []);

    // ---------- Multi-page ----------
    const updateUrl = (index, value) => {
        setUrls((list) => list.map((u, i) => (i === index ? value : u)));
        setUrlErrors((errs) => { const next = { ...errs }; delete next[index]; return next; });
    };

    const validate = useCallback(() => {
        const errors = {};
        const cleaned = [];
        urls.forEach((raw, index) => {
            const value = raw.trim();
            if (!value) return;
            const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
            try {
                const parsed = new URL(withScheme);
                if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                    errors[index] = 'Only http and https pages can be scanned.';
                    return;
                }
                cleaned.push(parsed.toString());
            } catch {
                errors[index] = 'That is not a valid web address.';
            }
        });
        setUrlErrors(errors);
        return { errors, cleaned: Array.from(new Set(cleaned)) };
    }, [urls]);

    const startMultiScan = useCallback(async () => {
        const { errors, cleaned } = validate();
        if (Object.keys(errors).length) {
            announceError('Some addresses are not valid. Correct them and try again.');
            return;
        }
        if (cleaned.length === 0) {
            announceError('Add at least one page address to scan.');
            return;
        }

        setScanOutcome(null);
        setScanState({ phase: 'starting', completed: 0, total: cleaned.length });
        announce(`Scanning ${cleaned.length} page${cleaned.length === 1 ? '' : 's'}. This opens each one in a background tab.`);

        // Poll progress so the button stays disabled for the real duration.
        const poll = setInterval(async () => {
            try {
                const p = await chrome.runtime.sendMessage({ action: 'scan_progress' });
                if (p?.running) setScanState({ phase: p.phase, completed: p.completed, total: p.total, currentUrl: p.currentUrl });
            } catch { /* worker asleep */ }
        }, 800);

        try {
            const response = await chrome.runtime.sendMessage({
                action: 'scan_multiple_pages',
                urls: cleaned,
                options: { includeScreenshots: false, runAI: true },
            });
            clearInterval(poll);
            setScanState(null);
            setScanOutcome(response);

            if (response?.success) {
                announce(`All ${response.summary.scanned} pages scanned. The report has been downloaded.`);
            } else if (response?.partial) {
                announceError(`${response.summary.scanned} of ${response.summary.requested} pages scanned. ${response.summary.errors.length} failed.`);
            } else {
                announceError(`The scan did not complete. ${response?.summary?.errors?.[0]?.error || response?.download?.error || ''}`);
            }
        } catch (error) {
            clearInterval(poll);
            setScanState(null);
            setScanOutcome({ success: false, summary: { errors: [{ url: null, error: error.message }], scanned: 0 } });
            announceError(`The scan failed: ${error.message}`);
        }
    }, [validate, announce, announceError]);

    const cancel = useCallback(async () => {
        await chrome.runtime.sendMessage({ action: 'cancel_scan' });
        announce('Cancelling after the current page finishes.');
    }, [announce]);

    const configuredCount = providerStatus?.configured?.length ?? 0;

    return (
        <div className="as-panel-root as-popup">
            <Announcer status={status} alert={alert} />

            <header className="as-popup-head">
                <Mark />
                <div>
                    <h1>AccessiSense</h1>
                    <p>Accessibility auditing for developers</p>
                </div>
            </header>

            <div className="as-popup-body">

            {/* ---------- Launch ---------- */}
            <section className="as-card" data-accent="scan" aria-labelledby="as-sec-page">
                <div className="as-card-head">
                    <span className="as-card-icon" aria-hidden="true">&#9678;</span>
                    <h2 id="as-sec-page">Audit this page</h2>
                </div>
                <p className="as-card-note">
                    Scans the active tab. Shortcut <strong>Alt+Shift+A</strong>.
                </p>
                <Button tone="primary" onClick={launch}>Open audit panel</Button>
                {launchError ? (
                    <div className="as-notice as-notice-error" role="alert">{launchError}</div>
                ) : null}
            </section>

            {/* ---------- Multi-page ---------- */}
            <section className="as-card" data-accent="multi" aria-labelledby="as-sec-multi">
                <div className="as-card-head">
                    <span className="as-card-icon" aria-hidden="true">&#9707;</span>
                    <h2 id="as-sec-multi">Audit several pages</h2>
                </div>
                <p className="as-card-note">
                    Scans each page at three widths and downloads one report. Your window is resized
                    during the scan, then restored.
                </p>

                {urls.map((url, index) => (
                    <div key={index} className="as-row" style={{ alignItems: 'flex-end', gap: 6 }}>
                        <div style={{ flex: 1 }}>
                            <Field
                                label={`Page address ${index + 1}`}
                                error={urlErrors[index]}
                                id={`as-url-${index}`}
                            >
                                {(props) => (
                                    <input
                                        {...props}
                                        type="url"
                                        className="as-input"
                                        placeholder="https://example.com/pricing"
                                        value={url}
                                        onChange={(e) => updateUrl(index, e.target.value)}
                                        disabled={!!scanState}
                                    />
                                )}
                            </Field>
                        </div>
                        {urls.length > 1 ? (
                            <IconButton
                                label={`Remove page address ${index + 1}`}
                                onClick={() => setUrls((list) => list.filter((_, i) => i !== index))}
                                disabled={!!scanState}
                            >
                                <span aria-hidden="true">×</span>
                            </IconButton>
                        ) : null}
                    </div>
                ))}

                <div className="as-row" style={{ gap: 6 }}>
                    <Button
                        onClick={() => setUrls((list) => [...list, ''])}
                        disabled={!!scanState || urls.length >= MAX_URLS}
                    >
                        Add another
                    </Button>
                    {scanState ? (
                        <Button tone="danger" onClick={cancel}>Cancel scan</Button>
                    ) : (
                        <Button tone="primary" onClick={startMultiScan}>
                            Scan all pages
                        </Button>
                    )}
                </div>

                {urls.length >= MAX_URLS ? (
                    <p className="as-subtle">{MAX_URLS} pages is the limit for one run.</p>
                ) : null}

                {scanState ? (
                    <div className="as-stack">
                        <div className="as-progress">
                            <div
                                className="as-progress-bar"
                                style={{ width: `${scanState.total ? (scanState.completed / scanState.total) * 100 : 0}%` }}
                            />
                        </div>
                        <p className="as-subtle" aria-live="polite">
                            Page {Math.min(scanState.completed + 1, scanState.total)} of {scanState.total}
                            {scanState.phase ? ` — ${scanState.phase}` : ''}
                        </p>
                    </div>
                ) : null}

                {scanOutcome ? <ScanOutcome outcome={scanOutcome} /> : null}
            </section>

            {/* ---------- AI ----------
                Optional, and the least urgent thing in the popup — so it is one
                collapsed card rather than the ~900px of always-open prose,
                selects and four provider panels it used to be. Chrome caps a
                popup at about 600px, so anything past that is scrolled past
                and effectively hidden anyway. */}
            <section className="as-card" data-accent="ai" aria-labelledby="as-sec-ai">
                <div className="as-card-head">
                    <span className="as-card-icon" aria-hidden="true">&#10022;</span>
                    <h2 id="as-sec-ai">AI explanations</h2>
                    {configuredCount > 0 ? (
                        <span className="as-badge as-badge-pass">
                            {configuredCount} key{configuredCount === 1 ? '' : 's'}
                        </span>
                    ) : (
                        <span className="as-badge as-badge-meta">Off</span>
                    )}
                </div>

                <p className="as-card-note">
                    {configuredCount === 0
                        ? 'Optional. Add a key for explanations and alt-text suggestions.'
                        : providerStatus?.visionAvailable
                            ? 'Explanations and alt-text suggestions are available.'
                            : 'Explanations are available. Alt text needs Gemini — the other providers cannot read images.'}
                </p>

                <Disclosure summary={configuredCount === 0 ? 'Set up a provider' : 'Change providers and keys'}>
                    <Field
                        label="Provider to use"
                        description={preference === 'auto'
                            ? 'Tries each configured provider in turn until one answers.'
                            : undefined}
                        id="as-provider"
                    >
                        {(props) => (
                            <select {...props} className="as-select" value={preference} onChange={(e) => setPreference(e.target.value)}>
                                <option value="auto">Automatic</option>
                                <option value="gemini">Gemini only</option>
                                <option value="groq">Groq only</option>
                                <option value="openrouter">OpenRouter only</option>
                                <option value="bytez">Bytez only</option>
                            </select>
                        )}
                    </Field>

                    {Object.entries(PROVIDER_MODELS).map(([provider, options]) => {
                        const meta = providerStatus?.all?.find((p) => p.id === provider);
                        const name = provider[0].toUpperCase() + provider.slice(1);
                        return (
                            <div key={provider} className="as-provider">
                                <div className="as-provider-row">
                                    <span className="as-provider-name">{name}</span>
                                    {meta?.supportsVision ? (
                                        <span className="as-badge as-badge-meta">Reads images</span>
                                    ) : null}
                                    {keys[provider] ? (
                                        <button
                                            type="button"
                                            className="as-btn as-btn-subtle"
                                            onClick={() => setKeys((k) => ({ ...k, [provider]: '' }))}
                                        >
                                            Clear
                                        </button>
                                    ) : null}
                                </div>

                                <Field label={`${name} API key`} id={`as-key-${provider}`}>
                                    {(props) => (
                                        <input
                                            {...props}
                                            type="password"
                                            className="as-input"
                                            autoComplete="off"
                                            spellCheck="false"
                                            placeholder={keys[provider] ? 'Saved — type to replace' : 'Paste your key'}
                                            value={keys[provider]}
                                            onChange={(e) => setKeys((k) => ({ ...k, [provider]: e.target.value }))}
                                        />
                                    )}
                                </Field>

                                <Field label={`${name} model`} id={`as-model-${provider}`}>
                                    {(props) => (
                                        <select
                                            {...props}
                                            className="as-select"
                                            value={models[provider] || options[0].value}
                                            onChange={(e) => setModels((m) => ({ ...m, [provider]: e.target.value }))}
                                        >
                                            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                        </select>
                                    )}
                                </Field>

                                {meta?.keyUrl ? (
                                    <p className="as-subtle">
                                        <a href={meta.keyUrl} target="_blank" rel="noopener noreferrer">
                                            Get a {name} key
                                        </a>
                                    </p>
                                ) : null}
                            </div>
                        );
                    })}

                    <Button tone="primary" onClick={save} disabled={saving}>
                        {saving ? 'Saving…' : 'Save settings'}
                    </Button>
                </Disclosure>

                <Disclosure summary="What leaves your browser">
                    <p className="as-card-note">
                        Nothing is sent unless you use <strong>Explain</strong> or <strong>Alt text</strong>.
                        A request then carries the affected element&rsquo;s markup and the page address,
                        directly from your browser to the provider you chose. Before it goes:
                    </p>
                    <ul className="as-bullets">
                        <li>Input values, placeholders and unrecognised <code>data-*</code> values become <code>[redacted]</code>.</li>
                        <li>Text over 60 characters is cut to a preview.</li>
                        <li>URL query values, fragments and embedded credentials are removed.</li>
                    </ul>
                    <p className="as-card-note">
                        Your key is stored on this device in <code>chrome.storage.local</code>,
                        <strong> unencrypted</strong>. Use one with a limited budget. The provider&rsquo;s
                        own retention policy applies.
                    </p>
                </Disclosure>
            </section>

            </div>

            <footer className="as-popup-foot">
                <p>
                    v1.1.0 &middot; Automated checks cover only part of WCAG, so a clean result is not
                    a conformance claim.
                </p>
            </footer>
        </div>
    );
}

/** Honest reporting of what a multi-page run actually achieved. */
function ScanOutcome({ outcome }) {
    const summary = outcome.summary || {};
    const errors = summary.errors || [];
    const invalid = summary.invalid || [];

    if (outcome.success) {
        return (
            <div className="as-notice as-notice-success" role="status">
                <strong>All {summary.scanned} pages scanned.</strong>
                <p style={{ marginTop: 4 }}>The report is in your downloads folder.</p>
            </div>
        );
    }

    return (
        <div className={`as-notice ${outcome.partial ? 'as-notice-warn' : 'as-notice-error'}`} role="alert">
            <strong>
                {outcome.partial
                    ? `${summary.scanned} of ${summary.requested} pages scanned.`
                    : 'The scan did not complete.'}
            </strong>
            {summary.cancelled ? <p style={{ marginTop: 4 }}>Cancelled at your request.</p> : null}
            {errors.length ? (
                <>
                    <p style={{ marginTop: 6 }}>These pages failed and are marked as unscanned in the report:</p>
                    <ul style={{ marginTop: 4, paddingLeft: 18 }}>
                        {errors.map((e, i) => (
                            <li key={i} className="as-subtle">{e.url || 'Scan'}: {e.error}</li>
                        ))}
                    </ul>
                </>
            ) : null}
            {invalid.length ? (
                <p style={{ marginTop: 6 }}>
                    Skipped {invalid.length} invalid address{invalid.length === 1 ? '' : 'es'}.
                </p>
            ) : null}
            {outcome.download && !outcome.download.success ? (
                <p style={{ marginTop: 6 }}>The report could not be saved: {outcome.download.error}</p>
            ) : outcome.partial ? (
                <p style={{ marginTop: 6 }}>A report for the pages that did scan is in your downloads.</p>
            ) : null}
        </div>
    );
}

createRoot(document.getElementById('root')).render(<Popup />);
