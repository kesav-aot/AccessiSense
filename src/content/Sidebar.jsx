import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { runScan } from './Scanner';
import { highlightIssues, clearHighlights } from './Highlighter';
import { generateReport, exportJson } from '../components/ReportGenerator';
import { AlertCircle, CheckCircle, RefreshCw, X, FileText, Download, Eye, EyeOff, Info, ChevronDown, ChevronUp, Keyboard, Sparkles, Wand2 } from 'lucide-react';
import {
    WCAG_LEVELS,
    WCAG_VERSIONS,
    WCAG_LEVEL_INFO,
    WCAG_VERSION_INFO,
    getDefaultWCAGPreferences,
    groupIssuesByLevel,
    calculateCompliance
} from '../utils/wcagConfig.js';
import { runKeyboardTest } from './KeyboardTester.js';

const Sidebar = () => {
    const [issues, setIssues] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isVisible, setIsVisible] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIssue, setSelectedIssue] = useState(null);
    const [aiResponse, setAiResponse] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [highlightsVisible, setHighlightsVisible] = useState(true);
    const [filterImpact, setFilterImpact] = useState('all');

    // WCAG preferences
    const [wcagLevels, setWcagLevels] = useState(['wcag-aa']);
    const [wcagVersion, setWcagVersion] = useState('2.1');
    const [includeBestPractices, setIncludeBestPractices] = useState(true);
    const [showEducation, setShowEducation] = useState(false);

    // Keyboard testing
    const [keyboardResults, setKeyboardResults] = useState(null);
    const [keyboardLoading, setKeyboardLoading] = useState(false);
    const [showKeyboardResults, setShowKeyboardResults] = useState(false);

    // AI insights
    const [aiInsights, setAiInsights] = useState(null);
    const [aiInsightsLoading, setAiInsightsLoading] = useState(false);
    const [showAiInsights, setShowAiInsights] = useState(false);

    const handleScan = async () => {
        setLoading(true);
        clearHighlights();

        // Pass WCAG configuration to scanner
        const violations = await runScan({
            levels: wcagLevels,
            version: wcagVersion,
            includeBestPractices
        });

        setIssues(violations);
        if (highlightsVisible) {
            highlightIssues(violations);
        }
        setLoading(false);

        // Automatically run AI analysis if issues found
        if (violations.length > 0) {
            runAIAnalysis(violations);
        }
    };

    // Run keyboard navigation test
    const handleKeyboardTest = async () => {
        setKeyboardLoading(true);
        setShowKeyboardResults(true); // Show panel immediately
        try {
            const results = await runKeyboardTest();
            setKeyboardResults(results);
        } catch (error) {
            console.error('Keyboard test failed:', error);
        }
        setKeyboardLoading(false);
    };

    // Run AI analysis
    const runAIAnalysis = async (violations) => {
        setAiInsightsLoading(true);
        setShowAiInsights(true); // Show panel
        try {
            const pageContext = {
                url: window.location.href,
                title: document.title
            };

            const response = await chrome.runtime.sendMessage({
                action: 'analyze_page',
                violations,
                pageContext
            });

            if (response && !response.error) {
                setAiInsights(response);
            } else if (response && response.error) {
                console.warn('AI Analysis error:', response.error);
                // Don't show error in UI to avoid clutter, just log it
            }
        } catch (error) {
            console.error('AI analysis failed:', error);
        }
        setAiInsightsLoading(false);
    };

    // Load WCAG preferences from storage
    useEffect(() => {
        chrome.storage.local.get(['wcagPreferences'], (result) => {
            if (result.wcagPreferences) {
                setWcagLevels(result.wcagPreferences.levels || ['wcag-aa']);
                setWcagVersion(result.wcagPreferences.version || '2.1');
                setIncludeBestPractices(result.wcagPreferences.includeBestPractices !== false);
                setShowEducation(result.wcagPreferences.showEducation !== false);
            }
        });
    }, []);

    // Save WCAG preferences to storage
    const saveWcagPreferences = (levels, version, bestPractices) => {
        const preferences = { levels, version, includeBestPractices: bestPractices, showEducation };
        chrome.storage.local.set({ wcagPreferences: preferences });
    };

    // Toggle WCAG level
    const toggleWcagLevel = (level) => {
        let newLevels;
        if (wcagLevels.includes(level)) {
            newLevels = wcagLevels.filter(l => l !== level);
            if (newLevels.length === 0) newLevels = [level]; // Keep at least one
        } else {
            newLevels = [...wcagLevels, level];
        }
        setWcagLevels(newLevels);
        saveWcagPreferences(newLevels, wcagVersion, includeBestPractices);
    };

    // Change WCAG version
    const changeWcagVersion = (version) => {
        setWcagVersion(version);
        saveWcagPreferences(wcagLevels, version, includeBestPractices);
    };

    const toggleBestPractices = () => {
        const newValue = !includeBestPractices;
        setIncludeBestPractices(newValue);
        saveWcagPreferences(wcagLevels, wcagVersion, newValue);
    };

    const toggleHighlights = () => {
        if (highlightsVisible) {
            clearHighlights();
        } else {
            highlightIssues(issues);
        }
        setHighlightsVisible(!highlightsVisible);
    };

    useEffect(() => {
        const messageListener = (request, sender, sendResponse) => {
            if (request.action === 'toggle_sidebar') {
                setIsVisible(true);
                setIsOpen(true);
                handleScan();
            } else if (request.action === 'run_scan') {
                // Run scan and return results without showing UI
                runScan({ levels: wcagLevels, version: wcagVersion, includeBestPractices }).then(violations => {
                    sendResponse({ issues: violations });
                });
                return true; // Keep message channel open for async response
            }
        };
        chrome.runtime.onMessage.addListener(messageListener);
        return () => chrome.runtime.onMessage.removeListener(messageListener);
    }, [wcagLevels, wcagVersion, includeBestPractices]);

    useEffect(() => {
        if (isVisible) {
            handleScan();
        }
    }, [isVisible]);

    const handleExplain = async (issue) => {
        setSelectedIssue(issue);
        setAiLoading(true);
        setAiResponse(null);

        // Get HTML context (simplified)
        const node = issue.nodes[0];
        const element = document.querySelector(node.target[0]);
        const html = element ? element.outerHTML : '<!-- Element not found -->';

        chrome.runtime.sendMessage({
            action: 'analyze_issue',
            issue,
            html
        }, (response) => {
            setAiResponse(response);
            setAiLoading(false);
        });
    };

    const handleGenerateAltText = async (issue) => {
        setSelectedIssue(issue);
        setAiLoading(true);
        setAiResponse(null);

        const node = issue.nodes[0];
        const element = document.querySelector(node.target[0]);

        if (element && element.tagName === 'IMG') {
            try {
                // Fetch image and convert to base64
                const response = await fetch(element.src);
                const blob = await response.blob();
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64data = reader.result;
                    chrome.runtime.sendMessage({
                        action: 'generate_alt_text',
                        imageBase64: base64data
                    }, (response) => {
                        setAiResponse(response);
                        setAiLoading(false);
                    });
                };
                reader.readAsDataURL(blob);
            } catch (e) {
                setAiResponse({ error: 'Could not access image data (CORS restriction). Try a local image or one on the same domain.' });
                setAiLoading(false);
            }
        } else {
            setAiResponse({ error: 'Target is not an image.' });
            setAiLoading(false);
        }
    };

    const applyRemediation = (remediation, issue) => {
        if (!remediation) return;

        try {
            const node = issue.nodes[0];
            // Use the selector from the remediation or fallback to the issue target
            const selector = remediation.target || node.target[0];
            const element = document.querySelector(selector);

            if (!element) {
                alert('Could not find element to fix. It may have moved or changed.');
                return;
            }

            switch (remediation.type) {
                case 'setAttribute':
                    element.setAttribute(remediation.attribute, remediation.value);
                    break;
                case 'removeAttribute':
                    element.removeAttribute(remediation.attribute);
                    break;
                case 'setText':
                    element.textContent = remediation.value;
                    break;
                case 'replaceElement':
                    element.outerHTML = remediation.html;
                    break;
                default:
                    console.warn('Unknown remediation type:', remediation.type);
                    return;
            }

            // Show success feedback
            const originalBorder = element.style.outline;
            element.style.outline = '4px solid #22c55e';
            setTimeout(() => {
                element.style.outline = originalBorder;
            }, 2000);

            // Close modal and refresh scan
            setSelectedIssue(null);
            handleScan();

        } catch (error) {
            console.error('Failed to apply fix:', error);
            alert('Failed to apply fix automatically. Please try manually.');
        }
    };

    const applyAltText = (text, issue) => {
        const remediation = {
            type: 'setAttribute',
            target: issue.nodes[0].target[0],
            attribute: 'alt',
            value: text
        };
        applyRemediation(remediation, issue);
    };

    // Always show FAB when extension is active
    const renderFAB = () => (
        <div
            className="fixed bottom-6 right-6 z-[100000] flex items-center gap-3 group pointer-events-auto"
            style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 2147483647, display: 'flex', alignItems: 'center', gap: '12px' }}
        >
            <span className="bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                {isOpen ? 'Close Sidebar' : 'Open AccessiSense'}
            </span>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 rounded-full shadow-2xl hover:shadow-blue-500/50 hover:scale-110 transition-all duration-300 relative"
                style={{
                    background: 'linear-gradient(to right, #2563eb, #4f46e5)',
                    color: 'white',
                    padding: '16px',
                    borderRadius: '9999px',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}
            >
                <span className="absolute inset-0 rounded-full bg-blue-500 opacity-20 animate-ping"></span>
                <AlertCircle size={28} className="relative z-10 group-hover:rotate-12 transition-transform" />
            </button>
        </div>
    );

    if (!isVisible) return null;

    const filteredIssues = filterImpact === 'all'
        ? issues
        : issues.filter(issue => issue.impact === filterImpact);

    // Calculate compliance metrics
    const groupedByLevel = groupIssuesByLevel(issues);
    const complianceA = calculateCompliance(issues, groupedByLevel.A);
    const complianceAA = calculateCompliance(issues, groupedByLevel.AA);
    const complianceAAA = calculateCompliance(issues, groupedByLevel.AAA);

    return (
        <>
            {renderFAB()}
            {isOpen && (
                <div className="fixed top-0 right-0 h-screen w-96 bg-white/90 backdrop-blur-xl shadow-2xl z-[100000] overflow-y-auto border-l border-white/20 font-sans text-slate-800 transition-all duration-300 ease-in-out pointer-events-auto">
                    <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-white/50 backdrop-blur-sm sticky top-0 z-10">
                        <h2 className="text-xl font-bold flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                            AccessiSense
                        </h2>
                        <button
                            onClick={() => setIsOpen(false)}
                            className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* WCAG Level Selection */}
                    <div className="px-5 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">WCAG Conformance</h3>
                            <button
                                onClick={() => setShowEducation(!showEducation)}
                                className="p-1 rounded-full hover:bg-white/50 text-blue-600 transition-colors"
                                title="Learn about WCAG levels"
                            >
                                <Info size={14} />
                            </button>
                        </div>

                        <div className="flex gap-2 mb-2">
                            {Object.entries(WCAG_LEVELS).map(([key, value]) => {
                                const isActive = wcagLevels.includes(value);
                                const info = WCAG_LEVEL_INFO[key];
                                return (
                                    <button
                                        key={key}
                                        onClick={() => toggleWcagLevel(value)}
                                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all border-2 ${isActive
                                            ? 'bg-white shadow-md border-blue-500 text-blue-700'
                                            : 'bg-white/50 border-slate-200 text-slate-500 hover:border-slate-300'
                                            }`}
                                        style={isActive ? { borderColor: info.color, color: info.color } : {}}
                                    >
                                        Level {key}
                                    </button>
                                );
                            })}
                        </div>

                        <select
                            value={wcagVersion}
                            onChange={(e) => changeWcagVersion(e.target.value)}
                            className="w-full p-2 rounded-lg text-xs font-medium bg-white text-slate-600 border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                        >
                            {Object.entries(WCAG_VERSIONS).map(([key, value]) => (
                                <option key={key} value={value}>
                                    WCAG {value} ({WCAG_VERSION_INFO[value].releaseYear})
                                </option>
                            ))}

                        </select>

                        <div className="mt-2 flex items-center gap-2">
                            <button
                                onClick={toggleBestPractices}
                                className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all border-2 flex items-center justify-center gap-2 ${includeBestPractices
                                    ? 'bg-white shadow-md border-emerald-500 text-emerald-700'
                                    : 'bg-white/50 border-slate-200 text-slate-500 hover:border-slate-300'
                                    }`}
                            >
                                <div className={`w-3 h-3 rounded-full border ${includeBestPractices ? 'bg-emerald-500 border-emerald-500' : 'bg-transparent border-slate-400'}`}>
                                    {includeBestPractices && <CheckCircle size={10} className="text-white" />}
                                </div>
                                Include Best Practices
                            </button>
                        </div>
                    </div>

                    {/* Educational Section */}
                    {showEducation && (
                        <div className="px-5 py-4 bg-white border-b border-slate-100">
                            <div className="space-y-3">
                                <h4 className="text-sm font-bold text-slate-800 mb-3">Understanding WCAG Levels</h4>
                                {Object.entries(WCAG_LEVEL_INFO).map(([key, info]) => (
                                    <div key={key} className="p-3 rounded-lg border-l-4" style={{ borderColor: info.color, backgroundColor: `${info.color}10` }}>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ backgroundColor: info.color, color: 'white' }}>
                                                {key}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-700">{info.name}</span>
                                        </div>
                                        <p className="text-xs text-slate-600 mb-2">{info.description}</p>
                                        <ul className="text-xs text-slate-500 space-y-1">
                                            {info.examples.slice(0, 2).map((example, i) => (
                                                <li key={i} className="flex items-start gap-1">
                                                    <span className="text-slate-400">•</span>
                                                    <span>{example}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Compliance Metrics */}
                    {issues.length > 0 && (
                        <div className="px-5 py-3 bg-slate-50 border-b border-slate-100">
                            <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Compliance Score</h4>
                            <div className="space-y-2">
                                {[
                                    { level: 'A', score: complianceA, color: WCAG_LEVEL_INFO.A.color, count: groupedByLevel.A.length },
                                    { level: 'AA', score: complianceAA, color: WCAG_LEVEL_INFO.AA.color, count: groupedByLevel.AA.length },
                                    { level: 'AAA', score: complianceAAA, color: WCAG_LEVEL_INFO.AAA.color, count: groupedByLevel.AAA.length }
                                ].map(({ level, score, color, count }) => (
                                    <div key={level} className="flex items-center gap-2">
                                        <span className="text-xs font-bold w-8" style={{ color }}>{level}</span>
                                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                            <div
                                                className="h-full transition-all duration-500"
                                                style={{ width: `${score}%`, backgroundColor: color }}
                                            />
                                        </div>
                                        <span className="text-xs font-medium text-slate-600 w-12 text-right">{count} issues</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex gap-2">
                        <button
                            onClick={toggleHighlights}
                            className={`flex-1 p-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${highlightsVisible
                                ? 'bg-yellow-500 text-white shadow-md shadow-yellow-500/30 hover:bg-yellow-600'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                                }`}
                            title={highlightsVisible ? 'Hide highlights' : 'Show highlights'}
                        >
                            {highlightsVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                            <span>{highlightsVisible ? 'Highlights On' : 'Highlights Off'}</span>
                        </button>
                        <select
                            value={filterImpact}
                            onChange={(e) => setFilterImpact(e.target.value)}
                            className="flex-1 p-2 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                        >
                            <option value="all">All Issues</option>
                            <option value="critical">Critical Only</option>
                            <option value="serious">Serious Only</option>
                            <option value="moderate">Moderate Only</option>
                            <option value="minor">Minor Only</option>
                        </select>
                    </div>

                    {/* AI Insights Panel */}
                    {(showAiInsights || aiInsights) && (
                        <div className="mx-5 mt-4 mb-2 bg-gradient-to-br from-indigo-50 to-purple-50 p-4 rounded-xl border border-indigo-100">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                                    <Sparkles size={16} className="text-indigo-600" />
                                    AI Accessibility Insights
                                </h3>
                                <button
                                    onClick={() => setShowAiInsights(!showAiInsights)}
                                    className="text-indigo-400 hover:text-indigo-600"
                                >
                                    {showAiInsights ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </button>
                            </div>

                            {showAiInsights && (
                                <>
                                    {aiInsightsLoading ? (
                                        <div className="flex items-center gap-2 text-sm text-indigo-600 py-2">
                                            <RefreshCw size={14} className="animate-spin" />
                                            Analyzing page accessibility...
                                        </div>
                                    ) : aiInsights ? (
                                        <div className="space-y-4">
                                            <div className="flex items-center gap-4 bg-white p-3 rounded-lg border border-indigo-100">
                                                <div className="text-center">
                                                    <div className="text-2xl font-bold text-indigo-600">{aiInsights.score}</div>
                                                    <div className="text-[10px] text-indigo-400 uppercase font-bold">Score</div>
                                                </div>
                                                <div className="text-xs text-indigo-800 border-l border-indigo-100 pl-4">
                                                    {aiInsights.summary}
                                                </div>
                                            </div>

                                            {aiInsights.priorities && aiInsights.priorities.length > 0 && (
                                                <div>
                                                    <h4 className="text-xs font-bold text-indigo-800 uppercase mb-2">Top Priorities</h4>
                                                    <ul className="space-y-2">
                                                        {aiInsights.priorities.map((priority, idx) => (
                                                            <li key={idx} className="text-xs bg-white p-2 rounded border border-indigo-100 text-indigo-900">
                                                                <span className="font-bold text-indigo-600 mr-1">#{idx + 1}</span>
                                                                {priority}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {aiInsights.quickWins && aiInsights.quickWins.length > 0 && (
                                                <div>
                                                    <h4 className="text-xs font-bold text-teal-700 uppercase mb-2">Quick Wins</h4>
                                                    <ul className="space-y-1">
                                                        {aiInsights.quickWins.map((win, idx) => (
                                                            <li key={idx} className="text-xs flex items-start gap-2 text-teal-800">
                                                                <CheckCircle size={12} className="mt-0.5 text-teal-500" />
                                                                {win}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="text-xs text-indigo-500 italic">
                                            Run a scan to generate AI insights.
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {/* Keyboard Testing Panel */}
                    <div className="mx-5 mt-4 mb-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                <Keyboard size={16} className="text-slate-500" />
                                Keyboard Navigation
                            </h3>
                            {keyboardResults && (
                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${keyboardResults.overallScore >= 80 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                    Score: {keyboardResults.overallScore}%
                                </span>
                            )}
                        </div>

                        {!showKeyboardResults ? (
                            <button
                                onClick={handleKeyboardTest}
                                disabled={keyboardLoading}
                                className="w-full bg-white border border-slate-300 text-slate-700 py-2 px-4 rounded-lg text-xs font-bold hover:bg-slate-50 hover:border-slate-400 transition-all flex items-center justify-center gap-2"
                            >
                                {keyboardLoading ? (
                                    <>
                                        <RefreshCw size={14} className="animate-spin" />
                                        Running Tests...
                                    </>
                                ) : (
                                    <>
                                        <Keyboard size={14} />
                                        Run Keyboard Test
                                    </>
                                )}
                            </button>
                        ) : (
                            <div className="space-y-3">
                                {keyboardLoading ? (
                                    <div className="text-center py-4 text-slate-500 text-xs">
                                        <RefreshCw size={20} className="animate-spin mx-auto mb-2" />
                                        Testing tab order, focus indicators, and traps...
                                    </div>
                                ) : keyboardResults ? (
                                    <>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className={`p-2 rounded border ${keyboardResults.tests.tabOrder.passed ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                                                <div className="text-[10px] font-bold uppercase mb-1">Tab Order</div>
                                                <div className={`text-xs font-bold ${keyboardResults.tests.tabOrder.passed ? 'text-green-700' : 'text-red-700'}`}>
                                                    {keyboardResults.tests.tabOrder.passed ? 'Passed' : `${keyboardResults.tests.tabOrder.issues.length} Issues`}
                                                </div>
                                            </div>
                                            <div className={`p-2 rounded border ${keyboardResults.tests.focusIndicators.passed ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                                                <div className="text-[10px] font-bold uppercase mb-1">Focus Visible</div>
                                                <div className={`text-xs font-bold ${keyboardResults.tests.focusIndicators.passed ? 'text-green-700' : 'text-red-700'}`}>
                                                    {keyboardResults.tests.focusIndicators.passRate}%
                                                </div>
                                            </div>
                                            <div className={`p-2 rounded border ${keyboardResults.tests.keyboardTraps.passed ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                                                <div className="text-[10px] font-bold uppercase mb-1">Traps</div>
                                                <div className={`text-xs font-bold ${keyboardResults.tests.keyboardTraps.passed ? 'text-green-700' : 'text-red-700'}`}>
                                                    {keyboardResults.tests.keyboardTraps.passed ? 'None' : 'Detected'}
                                                </div>
                                            </div>
                                            <div className={`p-2 rounded border ${keyboardResults.tests.skipLinks.passed ? 'bg-green-50 border-green-100' : 'bg-amber-50 border-amber-100'}`}>
                                                <div className="text-[10px] font-bold uppercase mb-1">Skip Links</div>
                                                <div className={`text-xs font-bold ${keyboardResults.tests.skipLinks.hasSkipLinks ? 'text-green-700' : 'text-amber-700'}`}>
                                                    {keyboardResults.tests.skipLinks.hasSkipLinks ? 'Present' : 'Missing'}
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            onClick={() => setShowKeyboardResults(false)}
                                            className="w-full text-xs text-slate-500 hover:text-slate-700 underline mt-2"
                                        >
                                            Close Results
                                        </button>
                                    </>
                                ) : null}
                            </div>
                        )}
                    </div>

                    <div className="p-5 space-y-6">
                        <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-100">
                            <div className="flex flex-col">
                                <span className="text-2xl font-bold text-slate-800">{filteredIssues.length}</span>
                                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                                    {filterImpact === 'all' ? 'Total Issues' : `${filterImpact} Issues`}
                                </span>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => generateReport(issues, keyboardResults, aiInsights)}
                                    title="Export HTML Report"
                                    disabled={issues.length === 0 && !keyboardResults && !aiInsights}
                                    className="p-2.5 bg-white text-slate-600 rounded-lg shadow-sm border border-slate-100 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <FileText size={18} />
                                </button>
                                <button
                                    onClick={() => exportJson(issues, keyboardResults, aiInsights)}
                                    title="Export JSON Data"
                                    disabled={issues.length === 0 && !keyboardResults && !aiInsights}
                                    className="p-2.5 bg-white text-slate-600 rounded-lg shadow-sm border border-slate-100 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Download size={18} />
                                </button>
                                <button
                                    onClick={handleScan}
                                    disabled={loading}
                                    title="Rescan Page"
                                    className="p-2.5 bg-blue-600 text-white rounded-lg shadow-lg shadow-blue-500/30 hover:bg-blue-700 hover:shadow-blue-600/40 transition-all disabled:opacity-70"
                                >
                                    <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                                </button>
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-12 text-slate-400 animate-pulse">
                                <RefreshCw size={32} className="animate-spin mb-3 text-blue-500" />
                                <span className="text-sm font-medium">Analyzing page accessibility...</span>
                            </div>
                        ) : filteredIssues.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12">
                                <div className={`${issues.length === 0 ? 'bg-green-50' : 'bg-slate-50'} p-4 rounded-full mb-4`}>
                                    {issues.length === 0 ? <CheckCircle size={48} className="text-green-500" /> : <AlertCircle size={48} className="text-slate-400" />}
                                </div>
                                <h3 className="text-lg font-bold text-slate-800 mb-1">
                                    {issues.length === 0 ? 'All Clear!' : `No ${filterImpact} issues`}
                                </h3>
                                <p className="text-sm text-slate-500 text-center max-w-[200px]">
                                    {issues.length === 0 ? 'No accessibility issues detected on this page.' : 'Try a different filter to see other issues.'}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {filteredIssues.map((issue, idx) => (
                                    <div
                                        key={`${issue.id}-${idx}`}
                                        className="group p-4 bg-white border border-slate-100 rounded-xl shadow-sm hover:shadow-md hover:border-blue-100 transition-all duration-200"
                                    >
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex gap-2 flex-wrap">
                                                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full tracking-wide uppercase ${issue.impact === 'critical' ? 'bg-red-50 text-red-600 border border-red-100' :
                                                    issue.impact === 'serious' ? 'bg-orange-50 text-orange-600 border border-orange-100' :
                                                        'bg-yellow-50 text-yellow-600 border border-yellow-100'
                                                    }`}>
                                                    {issue.impact}
                                                </span>
                                                {issue.wcagLevel && (
                                                    <span
                                                        className="text-[10px] font-bold px-2.5 py-1 rounded-full tracking-wide uppercase border"
                                                        style={{
                                                            backgroundColor: `${WCAG_LEVEL_INFO[issue.wcagLevel]?.color}20`,
                                                            borderColor: WCAG_LEVEL_INFO[issue.wcagLevel]?.color,
                                                            color: WCAG_LEVEL_INFO[issue.wcagLevel]?.color
                                                        }}
                                                    >
                                                        WCAG {issue.wcagLevel}
                                                    </span>
                                                )}
                                                {issue.wcagVersions && issue.wcagVersions.length > 0 && (
                                                    <span className="text-[10px] font-medium px-2 py-1 rounded bg-slate-100 text-slate-600">
                                                        {issue.wcagVersions.join(', ')}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs font-mono text-slate-400 group-hover:text-blue-500 transition-colors">{issue.id}</span>
                                        </div>
                                        <p className="text-sm font-semibold text-slate-800 mb-2 leading-relaxed">{issue.help}</p>
                                        <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-50">
                                            <span className="text-xs text-slate-400 font-medium">{issue.nodes.length} occurrences</span>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleExplain(issue)}
                                                    className="text-xs bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-100 font-semibold transition-colors flex items-center gap-1"
                                                >
                                                    <span>Fix with AI</span>
                                                </button>
                                                {issue.id === 'image-alt' && (
                                                    <button
                                                        onClick={() => handleGenerateAltText(issue)}
                                                        className="text-xs bg-purple-50 text-purple-600 px-3 py-1.5 rounded-lg hover:bg-purple-100 font-semibold transition-colors flex items-center gap-1"
                                                    >
                                                        <span>Gen Alt Text</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Modal for AI Response */}
                    {selectedIssue && (
                        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-[100001] p-4">
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto relative border border-white/20">
                                <div className="sticky top-0 bg-white/80 backdrop-blur-md p-4 border-b border-slate-100 flex justify-between items-center z-10">
                                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                        <span className="bg-blue-100 p-1.5 rounded-lg text-blue-600"><RefreshCw size={16} /></span>
                                        AI Analysis
                                    </h3>
                                    <button
                                        onClick={() => setSelectedIssue(null)}
                                        className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>

                                <div className="p-6">
                                    {aiLoading ? (
                                        <div className="flex flex-col items-center justify-center py-12 space-y-4">
                                            <div className="relative">
                                                <div className="w-12 h-12 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin"></div>
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></div>
                                                </div>
                                            </div>
                                            <span className="text-slate-500 font-medium animate-pulse">Generating insights...</span>
                                        </div>
                                    ) : aiResponse ? (
                                        <div className="space-y-6">
                                            {aiResponse.explanation && (
                                                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Explanation</h4>
                                                    <p className="text-sm text-slate-700 leading-relaxed">{aiResponse.explanation}</p>
                                                </div>
                                            )}
                                            {aiResponse.fix && (
                                                <div>
                                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Suggested Fix</h4>
                                                    <div className="relative group">
                                                        <pre className="bg-slate-900 text-slate-50 p-4 rounded-xl text-xs font-mono overflow-x-auto shadow-inner border border-slate-800">
                                                            {aiResponse.fix}
                                                        </pre>
                                                        <button
                                                            onClick={() => navigator.clipboard.writeText(aiResponse.fix)}
                                                            className="absolute top-2 right-2 p-1.5 bg-white/10 text-white rounded hover:bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity"
                                                            title="Copy Code"
                                                        >
                                                            <FileText size={14} />
                                                        </button>
                                                    </div>
                                                    {aiResponse.remediation && (
                                                        <button
                                                            onClick={() => applyRemediation(aiResponse.remediation, selectedIssue)}
                                                            className="mt-3 w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg font-bold text-xs shadow-md hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center justify-center gap-2"
                                                        >
                                                            <Wand2 size={14} />
                                                            Auto-Fix Issue
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                            {aiResponse.options && (
                                                <div>
                                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Suggested Alt Text</h4>
                                                    <div className="space-y-2">
                                                        {aiResponse.options.map((opt, i) => (
                                                            <div key={i} className="flex items-center gap-2">
                                                                <div className="flex-1 flex items-start gap-3 p-3 bg-purple-50 border border-purple-100 rounded-lg hover:bg-purple-100 transition-colors cursor-pointer group" onClick={() => navigator.clipboard.writeText(opt)}>
                                                                    <span className="bg-purple-200 text-purple-700 w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold flex-shrink-0 mt-0.5">{i + 1}</span>
                                                                    <p className="text-sm text-purple-900 leading-relaxed">{opt}</p>
                                                                </div>
                                                                <button
                                                                    onClick={() => applyAltText(opt, selectedIssue)}
                                                                    className="p-3 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
                                                                    title="Apply this Alt Text"
                                                                >
                                                                    <Wand2 size={16} />
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <p className="text-xs text-center text-slate-400 mt-2">Click an option to copy</p>
                                                </div>
                                            )}
                                            {aiResponse.error && (
                                                <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-xl text-red-700">
                                                    <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
                                                    <p className="text-sm font-medium">{aiResponse.error}</p>
                                                </div>
                                            )}
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
};

export default Sidebar;
