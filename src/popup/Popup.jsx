import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { Settings, Check, Shield, Globe, Plus, X } from 'lucide-react';

const Popup = () => {
    const [apiKey, setApiKey] = useState('');
    const [groqApiKey, setGroqApiKey] = useState('');
    const [groqModel, setGroqModel] = useState('llama-3.3-70b-versatile');
    const [aiProvider, setAiProvider] = useState('auto');
    const [status, setStatus] = useState('');
    const [urls, setUrls] = useState(['']);
    const [scanning, setScanning] = useState(false);

    useEffect(() => {
        chrome.storage.local.get(['geminiApiKey', 'groqApiKey', 'aiProvider', 'groqModel'], (result) => {
            if (result.geminiApiKey) {
                setApiKey(result.geminiApiKey);
            }
            if (result.groqApiKey) {
                setGroqApiKey(result.groqApiKey);
            }
            if (result.aiProvider) {
                setAiProvider(result.aiProvider);
            }
            if (result.groqModel) {
                setGroqModel(result.groqModel);
            }
        });
    }, []);

    const handleSave = () => {
        // Save Gemini API key
        chrome.runtime.sendMessage({ action: 'set_api_key', apiKey }, (response) => {
            if (response && response.success) {
                // Save Groq API key
                chrome.runtime.sendMessage({ action: 'set_groq_api_key', apiKey: groqApiKey }, (response2) => {
                    if (response2 && response2.success) {
                        // Save AI provider preference
                        chrome.runtime.sendMessage({ action: 'set_ai_provider', provider: aiProvider }, (response3) => {
                            if (response3 && response3.success) {
                                // Save Groq Model directly to storage
                                chrome.storage.local.set({ groqModel }, () => {
                                    setStatus('Saved!');
                                    setTimeout(() => setStatus(''), 2000);
                                });
                            }
                        });
                    }
                });
            }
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
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-3 uppercase tracking-wide">
                        <Settings size={14} className="text-blue-500" />
                        AI Provider
                    </label>
                    <div className="flex gap-2 mb-4">
                        <button
                            onClick={() => setAiProvider('auto')}
                            className={`flex-1 p-2.5 rounded-lg text-xs font-bold transition-all ${aiProvider === 'auto'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
                                }`}
                        >
                            Auto
                        </button>
                        <button
                            onClick={() => setAiProvider('gemini')}
                            className={`flex-1 p-2.5 rounded-lg text-xs font-bold transition-all ${aiProvider === 'gemini'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
                                }`}
                        >
                            Gemini
                        </button>
                        <button
                            onClick={() => setAiProvider('groq')}
                            className={`flex-1 p-2.5 rounded-lg text-xs font-bold transition-all ${aiProvider === 'groq'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
                                }`}
                        >
                            Groq
                        </button>
                    </div>
                    <p className="text-[10px] text-slate-500 mb-4 ml-1">
                        <strong>Auto:</strong> Tries Gemini first, falls back to Groq on failure
                    </p>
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
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        <Settings size={14} className="text-purple-500" />
                        Groq API Key
                    </label>
                    <div className="relative group mb-3">
                        <input
                            type="password"
                            value={groqApiKey}
                            onChange={(e) => setGroqApiKey(e.target.value)}
                            className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all shadow-sm group-hover:border-purple-300"
                            placeholder="Enter your Groq API Key"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        Groq Model
                    </label>
                    <div className="relative group mb-2">
                        <select
                            value={groqModel}
                            onChange={(e) => setGroqModel(e.target.value)}
                            className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all shadow-sm group-hover:border-purple-300 appearance-none"
                        >
                            <option value="llama-3.3-70b-versatile">Llama 3.3 70B (Recommended)</option>
                            <option value="moonshotai/kimi-k2-instruct-0905">Kimi k2 Instruct</option>
                            <option value="qwen/qwen3-32b">Qwen3 32B</option>
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <Settings size={14} />
                        </div>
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
