import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { Settings, Check, Shield, Globe, Plus, X } from 'lucide-react';

const Popup = () => {
    const [apiKey, setApiKey] = useState('');
    const [groqApiKey, setGroqApiKey] = useState('');
    const [openRouterApiKey, setOpenRouterApiKey] = useState('');
    const [bytezApiKey, setBytezApiKey] = useState('');
    const [groqModel, setGroqModel] = useState('llama-3.3-70b-versatile');
    const [openRouterModel, setOpenRouterModel] = useState('google/gemma-7b-it:free');
    const [bytezModel, setBytezModel] = useState('openai/gpt-oss-120b');
    const [aiProvider, setAiProvider] = useState('auto');
    const [status, setStatus] = useState('');
    const [urls, setUrls] = useState(['']);
    const [scanning, setScanning] = useState(false);

    useEffect(() => {
        chrome.storage.local.get([
            'geminiApiKey', 'groqApiKey', 'openRouterApiKey', 'bytezApiKey',
            'aiProvider', 'groqModel', 'openRouterModel', 'bytezModel'
        ], (result) => {
            if (result.geminiApiKey) setApiKey(result.geminiApiKey);
            if (result.groqApiKey) setGroqApiKey(result.groqApiKey);
            if (result.openRouterApiKey) setOpenRouterApiKey(result.openRouterApiKey);
            if (result.bytezApiKey) setBytezApiKey(result.bytezApiKey);
            if (result.aiProvider) setAiProvider(result.aiProvider);
            if (result.groqModel) setGroqModel(result.groqModel);
            if (result.openRouterModel) setOpenRouterModel(result.openRouterModel);
            if (result.bytezModel) setBytezModel(result.bytezModel);
        });
    }, []);

    const handleSave = () => {
        // Save keys via message to ensure service initialization
        chrome.runtime.sendMessage({ action: 'set_api_key', apiKey });
        chrome.runtime.sendMessage({ action: 'set_groq_api_key', apiKey: groqApiKey });
        chrome.runtime.sendMessage({ action: 'set_openrouter_api_key', apiKey: openRouterApiKey });
        chrome.runtime.sendMessage({ action: 'set_bytez_api_key', apiKey: bytezApiKey });
        chrome.runtime.sendMessage({ action: 'set_ai_provider', provider: aiProvider });

        // Save models and preferences to storage
        chrome.storage.local.set({
            groqModel,
            openRouterModel,
            bytezModel
        }, () => {
            setStatus('Saved!');
            setTimeout(() => setStatus(''), 2000);
        });
    };

    const addUrl = () => setUrls([...urls, '']);
    const removeUrl = (index) => setUrls(urls.filter((_, i) => i !== index));
    const updateUrl = (index, value) => {
        const newUrls = [...urls];
        newUrls[index] = value;
        setUrls(newUrls);
    };

    const handleMultiPageScan = () => {
        const validUrls = urls.filter(url => url.trim() !== '');
        if (validUrls.length === 0) return;

        setScanning(true);
        chrome.runtime.sendMessage({
            action: 'scan_multiple_pages',
            urls: validUrls
        }, (response) => {
            setScanning(false);
            if (response && response.success) {
                setStatus('Scan complete! Report downloaded.');
                setTimeout(() => setStatus(''), 3000);
            } else {
                setStatus('Scan failed. Please try again.');
                setTimeout(() => setStatus(''), 3000);
            }
        });
    };

    return (
        <div className="w-96 bg-slate-50 font-sans text-slate-800 overflow-hidden max-h-[600px] overflow-y-auto">
            <div className="bg-white p-6 border-b border-slate-100 shadow-sm relative overflow-hidden sticky top-0 z-10">
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-full -mr-16 -mt-16 blur-2xl opacity-50"></div>
                <div className="relative z-10 flex items-center gap-4 mb-2">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                        <Shield size={20} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                            AccessiSense
                        </h1>
                        <p className="text-xs text-slate-500 font-medium">AI-Powered Accessibility Co-Pilot</p>
                    </div>
                </div>
            </div>

            <div className="p-6">
                <div className="mb-6 bg-blue-50 p-4 rounded-xl border border-blue-100">
                    <h3 className="text-xs font-bold text-blue-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                        <Shield size={14} />
                        Single Page Scan
                    </h3>
                    <p className="text-xs text-blue-600 mb-3 leading-relaxed">
                        Launch the accessibility sidebar on the current page.
                    </p>
                    <button
                        onClick={async () => {
                            let tab = null;
                            try {
                                const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
                                tab = activeTab;

                                if (!tab || !tab.id) {
                                    setStatus('No active tab found');
                                    setTimeout(() => setStatus(''), 3000);
                                    return;
                                }

                                if (tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('edge://'))) {
                                    setStatus('Cannot scan Chrome internal pages');
                                    setTimeout(() => setStatus(''), 3000);
                                    return;
                                }

                                await chrome.tabs.sendMessage(tab.id, { action: 'toggle_sidebar' });
                                window.close();
                            } catch (error) {
                                console.log('Connection failed:', error);
                                // Content script not loaded on this page - user needs to refresh
                                // Content scripts are automatically injected on page load via manifest
                                setStatus('Please refresh the page first, then try again');
                                setTimeout(() => setStatus(''), 4000);
                            }
                        }}
                        className="w-full bg-blue-600 text-white p-2.5 rounded-lg text-sm font-bold hover:bg-blue-700 active:scale-95 transition-all shadow-md shadow-md shadow-blue-500/20 flex items-center justify-center gap-2"
                    >
                        <span>Launch Sidebar</span>
                    </button>
                </div>

                <div className="mb-6 bg-purple-50 p-4 rounded-xl border border-purple-100">
                    <h3 className="text-xs font-bold text-purple-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                        <Globe size={14} />
                        Multi-Page Scan
                    </h3>
                    <p className="text-xs text-purple-600 mb-3 leading-relaxed">
                        Scan multiple pages and generate a consolidated report.
                    </p>

                    <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                        {urls.map((url, index) => (
                            <div key={index} className="flex gap-2">
                                <input
                                    type="url"
                                    value={url}
                                    onChange={(e) => updateUrl(index, e.target.value)}
                                    placeholder="https://example.com/page"
                                    className="flex-1 p-2 bg-white border border-purple-200 rounded-lg text-xs focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all"
                                />
                                {urls.length > 1 && (
                                    <button
                                        onClick={() => removeUrl(index)}
                                        className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={addUrl}
                            className="flex-1 bg-white text-purple-600 p-2 rounded-lg text-xs font-bold hover:bg-purple-100 active:scale-95 transition-all border border-purple-200 flex items-center justify-center gap-1"
                        >
                            <Plus size={14} />
                            <span>Add URL</span>
                        </button>
                        <button
                            onClick={handleMultiPageScan}
                            disabled={scanning || urls.filter(u => u.trim()).length === 0}
                            className="flex-1 bg-purple-600 text-white p-2 rounded-lg text-xs font-bold hover:bg-purple-700 active:scale-95 transition-all shadow-md shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                        >
                            {scanning ? 'Scanning...' : 'Scan All'}
                        </button>
                    </div>
                </div>

                <div className="mb-6">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        <Settings size={14} className="text-blue-500" />
                        AI Provider
                    </label>
                    <div className="relative group mb-4">
                        <select
                            value={aiProvider}
                            onChange={(e) => setAiProvider(e.target.value)}
                            className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all shadow-sm appearance-none"
                        >
                            <option value="auto">Auto (Gemini → Groq → OpenRouter → Bytez)</option>
                            <option value="gemini">Gemini (Google)</option>
                            <option value="groq">Groq (Llama, Mixtral)</option>
                            <option value="openrouter">OpenRouter (Free Models)</option>
                            <option value="bytez">Bytez (Aggregator)</option>
                        </select>
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <Settings size={12} />
                        </div>
                    </div>
                </div>

                <div className="mb-4">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        <Settings size={14} className="text-blue-500" />
                        Gemini API Key
                    </label>
                    <div className="relative group">
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all shadow-sm group-hover:border-blue-300"
                            placeholder="Enter your Gemini API Key"
                        />
                    </div>
                </div>

                <div className="mb-6">
                    <div className="mb-4">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                            <Settings size={14} className="text-purple-500" />
                            Groq Configuration
                        </label>
                        <input
                            type="password"
                            value={groqApiKey}
                            onChange={(e) => setGroqApiKey(e.target.value)}
                            className="w-full p-3.5 mb-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all shadow-sm"
                            placeholder="Groq API Key"
                        />
                        <select
                            value={groqModel}
                            onChange={(e) => setGroqModel(e.target.value)}
                            className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 transition-all shadow-sm"
                        >
                            <option value="llama-3.3-70b-versatile">Llama 3.3 70B (Recommended)</option>
                            <option value="moonshotai/kimi-k2-instruct-0905">Kimi k2 Instruct</option>
                            <option value="qwen/qwen3-32b">Qwen3 32B</option>
                        </select>
                    </div>

                    <div className="mb-4">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                            <Settings size={14} className="text-green-500" />
                            OpenRouter Configuration
                        </label>
                        <input
                            type="password"
                            value={openRouterApiKey}
                            onChange={(e) => setOpenRouterApiKey(e.target.value)}
                            className="w-full p-3.5 mb-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/10 transition-all shadow-sm"
                            placeholder="OpenRouter API Key"
                        />
                        <select
                            value={openRouterModel}
                            onChange={(e) => setOpenRouterModel(e.target.value)}
                            className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/10 transition-all shadow-sm"
                        >
                            <option value="meta-llama/llama-3-8b-instruct:free">Llama 3 8B (Free)</option>
                            <option value="google/gemma-7b-it:free">Google Gemma 7B (Free)</option>
                            <option value="mistralai/mistral-7b-instruct:free">Mistral 7B (Free)</option>
                            <option value="microsoft/phi-3-medium-128k-instruct:free">Phi-3 Medium (Free)</option>
                            <option value="moonshotai/kimi-k2">Kimi k2</option>
                            <option value="z-ai/glm-4.5-air">GLM-4.5 Air</option>
                            <option value="openai/gpt-oss-120b">GPT-OSS 120B</option>
                        </select>
                    </div>

                    <div className="mb-4">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                            <Settings size={14} className="text-orange-500" />
                            Bytez Configuration
                        </label>
                        <input
                            type="password"
                            value={bytezApiKey}
                            onChange={(e) => setBytezApiKey(e.target.value)}
                            className="w-full p-3.5 mb-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 transition-all shadow-sm"
                            placeholder="Bytez API Key"
                        />
                        <select
                            value={bytezModel}
                            onChange={(e) => setBytezModel(e.target.value)}
                            className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 transition-all shadow-sm"
                        >
                            <option value="openai/gpt-oss-120b">GPT-OSS 120B</option>
                            <option value="google/gemini-1.5-flash">Gemini 1.5 Flash</option>
                            <option value="google/gemini-2.0-flash-exp">Gemini 2.0 Flash (Experimental)</option>
                            <option value="Qwen/Qwen3-0.6B">Qwen3 0.6B</option>
                            <option value="Qwen/Qwen3-Coder-30B-A3B-Instruct">Qwen3 Coder 30B</option>
                            <option value="meta-llama/Llama-3.2-11B-Vision-Instruct">Llama 3.2 11B Vision</option>
                            <option value="mistralai/Mistral-7B-Instruct-v0.1">Mistral 7B Instruct v0.1</option>
                        </select>
                    </div>

                    <p className="text-[10px] text-slate-400 mt-2 ml-1">
                        Keys are stored locally and never shared.
                    </p>
                </div>

                <button
                    onClick={handleSave}
                    className="w-full bg-gradient-to-r from-slate-900 to-slate-800 text-white p-3.5 rounded-xl text-sm font-bold hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group mb-4"
                >
                    {status === 'Saved!' ? (
                        <>
                            <Check size={18} className="text-green-400" />
                            <span className="text-green-100">Configuration Saved</span>
                        </>
                    ) : status ? (
                        <span>{status}</span>
                    ) : (
                        <>
                            <span>Save Configuration</span>
                            <div className="w-5 h-5 bg-white/10 rounded-full flex items-center justify-center group-hover:bg-white/20 transition-colors">
                                <Check size={12} />
                            </div>
                        </>
                    )}
                </button>
            </div>

            <div className="bg-slate-100 p-3 text-[10px] text-slate-400 text-center border-t border-slate-200 font-medium">
                Version 1.0.0 • MVP Build
            </div>
        </div>
    );
};

const root = createRoot(document.getElementById('root'));
root.render(<Popup />);
