import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { runScan } from './Scanner';
import { highlightIssues, clearHighlights } from './Highlighter';
import { captureNodeScreenshot } from './ScreenshotService';
import { generateReport, exportJson, exportCSV } from '../components/ReportGenerator';
import { AlertCircle, CheckCircle, RefreshCw, X, FileText, Download, Eye, EyeOff, Info, ChevronDown, ChevronUp, Keyboard, Sparkles, Wand2, Smartphone, Tablet, Monitor, Layout, List, ChevronRight, Clock, Trash2, Camera, MessageSquare, Code, Terminal } from 'lucide-react';
import {
    WCAG_LEVELS,
    WCAG_VERSIONS,
    WCAG_LEVEL_INFO,
    WCAG_VERSION_INFO,
    getDefaultWCAGPreferences,
    groupIssuesByLevel,
    calculateCompliance,
    groupIssuesByCategory
} from '../utils/wcagConfig.js';
import { runKeyboardTest } from './KeyboardTester.js';
import ResponsivenessTester from './ResponsivenessTester';
import { saveScanToHistory, getScanHistory, clearScanHistory } from '../utils/storage';
import SimulationPanel from './SimulationPanel';
import { ScreenReaderSimulator } from './ScreenReaderSimulator';
import { Volume2, VolumeX } from 'lucide-react';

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

    // View Mode & Grouping
    const [viewMode, setViewMode] = useState('issues'); // 'issues' | 'responsiveness' | 'history' | 'simulation'
    const [expandedCategories, setExpandedCategories] = useState({});
    const [issueScreenshots, setIssueScreenshots] = useState({}); // Map of issueId -> base64 string
    const [fabPosition, setFabPosition] = useState({ top: 24, right: 24 });
    const [isDragging, setIsDragging] = useState(false);
    const [metrics, setMetrics] = useState(null);

    // Simulation
    const [activeSimulation, setActiveSimulation] = useState(null);

    // Batch Processing
    const [batchStatus, setBatchStatus] = useState(null); // { category, current, total }
    const [batchResults, setBatchResults] = useState([]);
    const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

    // Screen Reader Simulation
    const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
    const [simulator] = useState(() => new ScreenReaderSimulator());
    const [isSpeaking, setIsSpeaking] = useState(false);

    // Inject SVG filters for color blindness
    useEffect(() => {
        const svgFilters = `
            <svg style="display: none">
                <defs>
                    <filter id="protanopia">
                        <feColorMatrix type="matrix" values="0.567, 0.433, 0, 0, 0 0.558, 0.442, 0, 0, 0 0, 0.242, 0.758, 0, 0 0, 0, 0, 1, 0" />
                    </filter>
                    <filter id="deuteranopia">
                        <feColorMatrix type="matrix" values="0.625, 0.375, 0, 0, 0 0.7, 0.3, 0, 0, 0 0, 0.3, 0.7, 0, 0 0, 0, 0, 1, 0" />
                    </filter>
                    <filter id="tritanopia">
                        <feColorMatrix type="matrix" values="0.95, 0.05, 0, 0, 0 0, 0.433, 0.567, 0, 0 0, 0.475, 0.525, 0, 0 0, 0, 0, 1, 0" />
                    </filter>
                    <filter id="achromatopsia">
                        <feColorMatrix type="matrix" values="0.299, 0.587, 0.114, 0, 0 0.299, 0.587, 0.114, 0, 0 0.299, 0.587, 0.114, 0, 0 0, 0, 0, 1, 0" />
                    </filter>
                </defs>
            </svg>
        `;

        const div = document.createElement('div');
        div.id = 'accessisense-filters';
        div.innerHTML = svgFilters;
        document.body.appendChild(div);

        return () => {
            const existing = document.getElementById('accessisense-filters');
            if (existing) existing.remove();
        };
    }, []);

    // Simulation
    useEffect(() => {
        const html = document.documentElement;

        // Reset
        html.style.filter = '';

        if (activeSimulation) {
            if (activeSimulation === 'blur') {
                html.style.filter = 'blur(4px)';
            } else {
                html.style.filter = `url(#${activeSimulation})`;
            }
        }

        return () => {
            html.style.filter = '';
        };
    }, [activeSimulation]);

    // Screen Reader hover listener
    useEffect(() => {
        if (!screenReaderEnabled) return;

        const handleHover = (e) => {
            // Avoid speaking the sidebar itself
            if (e.target.closest('.accessisense-sidebar-root')) return;

            // Debounce or only speak once per element hover
            if (e.target.dataset.lastSpoken === e.target.id) return;

            simulator.speakElement(e.target);
        };

        document.addEventListener('mouseover', handleHover);
        return () => document.removeEventListener('mouseover', handleHover);
    }, [screenReaderEnabled, simulator]);

    const handleToggleSimulation = (simId) => {
        setActiveSimulation(simId === activeSimulation ? null : simId);
    };

    // History
    const [scanHistory, setScanHistory] = useState([]);

    useEffect(() => {
        getScanHistory().then(setScanHistory);
    }, []);

    const toggleCategory = (categoryId) => {
        setExpandedCategories(prev => ({
            ...prev,
            [categoryId]: !prev[categoryId]
        }));
    };

    const handleResize = (width, height) => {
        try {
            if (chrome.runtime?.id) {
                chrome.runtime.sendMessage({
                    action: 'resize_window',
                    width,
                    height
                });
            }
        } catch (e) {
            // Extension context invalidated - ignore
            console.debug('Extension context invalidated during resize');
        }
    };

    const handleScan = async () => {
        setLoading(true);
        clearHighlights();

        // Pass WCAG configuration to scanner
        const scanResult = await runScan({
            levels: wcagLevels,
            version: wcagVersion,
            includeBestPractices
        });

        const violations = scanResult.issues || [];
        setIssues(violations);
        setMetrics(scanResult.metrics);
        saveScanToHistory(violations).then(setScanHistory);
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
                pageContext,
                keyboardResults // Pass existing keyboard results if any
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
        chrome.storage.local.get(['wcagPreferences', 'fabPosition'], (result) => {
            if (result.wcagPreferences) {
                setWcagLevels(result.wcagPreferences.levels || ['wcag-aa']);
                setWcagVersion(result.wcagPreferences.version || '2.1');
                setIncludeBestPractices(result.wcagPreferences.bestPractices ?? true);
                setShowEducation(result.wcagPreferences.showEducation !== false);
            }
            if (result.fabPosition) {
                setFabPosition(result.fabPosition);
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
                // Scan will be triggered by the isVisible useEffect below
                sendResponse({ success: true });
                return true;
            } else if (request.action === 'run_scan') {
                // Run scan and return results without showing UI
                runScan({ levels: wcagLevels, version: wcagVersion, includeBestPractices }).then(async (scanResult) => {
                    const violations = scanResult.issues || [];
                    const metrics = scanResult.metrics;
                    const environment = scanResult.environment;

                    // If screenshots are requested, capture them for each issue's first node
                    if (request.includeScreenshots) {
                        const violationsWithScreenshots = await Promise.all(violations.map(async (issue) => {
                            if (issue.nodes && issue.nodes.length > 0) {
                                try {
                                    const screenshot = await captureNodeScreenshot(issue.nodes[0].target[0]);
                                    if (screenshot) {
                                        issue.nodes[0].screenshot = screenshot;
                                    }
                                } catch (e) { }
                            }
                            return issue;
                        }));
                        sendResponse({
                            issues: violationsWithScreenshots,
                            metrics,
                            environment
                        });
                    } else {
                        sendResponse({
                            issues: violations,
                            metrics,
                            environment
                        });
                    }
                });
                return true;
            } else if (request.action === 'run_keyboard_test') {
                // Run keyboard test and return results
                runKeyboardTest().then(results => {
                    sendResponse({ results });
                }).catch(err => {
                    sendResponse({ error: err.message });
                });
                return true;
            } else if (request.action === 'run_ai_analysis') {
                // Run AI analysis for current page and return results
                // We need to pass the issues from the caller or run a scan first
                const scanTask = request.issues ? Promise.resolve({ issues: request.issues }) :
                    runScan({ levels: wcagLevels, version: wcagVersion, includeBestPractices });

                scanTask.then(scanResult => {
                    const violations = scanResult.issues || [];
                    chrome.runtime.sendMessage({
                        action: 'analyze_page',
                        violations,
                        keyboardResults: request.keyboardResults, // Pass keyboard metadata to AI
                        pageContext: {
                            url: window.location.href,
                            title: document.title,
                            metrics: scanResult.metrics || metrics
                        }
                    }, (response) => {
                        sendResponse({ insights: response });
                    });
                });
                return true;
            }
            return false;
        };
        chrome.runtime.onMessage.addListener(messageListener);
        console.log('Sidebar message listener registered');
        return () => chrome.runtime.onMessage.removeListener(messageListener);
    }, [wcagLevels, wcagVersion, includeBestPractices]);

    useEffect(() => {
        if (isVisible) {
            handleScan();
        }
    }, [isVisible]);

    const handleBatchFix = async (category) => {
        const issuesToFix = category.issues;
        setBatchStatus({ name: category.name, current: 0, total: issuesToFix.length });
        setBatchResults([]);

        const results = [];
        for (let i = 0; i < issuesToFix.length; i++) {
            const issue = issuesToFix[i];
            setBatchStatus(prev => ({ ...prev, current: i + 1 }));

            try {
                // Get HTML context
                const node = issue.nodes[0];
                const element = document.querySelector(node.target[0]);
                const html = element ? element.outerHTML : '<!-- Element not found -->';

                const response = await new Promise((resolve) => {
                    chrome.runtime.sendMessage({
                        action: 'analyze_issue',
                        issue,
                        html
                    }, resolve);
                });

                results.push({ issue, response, success: !!(response && !response.error) });
            } catch (error) {
                results.push({ issue, error: error.message, success: false });
            }
        }

        setBatchResults(results);
        setBatchStatus(null);
        setIsBatchModalOpen(true);
    };

    const handleExplain = async (issue) => {
        setSelectedIssue(issue);
        setAiLoading(true);
        setAiResponse(null);

        try {
            // Get HTML context
            const node = issue.nodes[0];
            const element = document.querySelector(node.target[0]);
            const html = element ? element.outerHTML : '<!-- Element not found -->';

            chrome.runtime.sendMessage({
                action: 'analyze_issue',
                issue,
                html
            }, (response) => {
                // Check for Chrome runtime errors
                if (chrome.runtime.lastError) {
                    console.error('Chrome runtime error:', chrome.runtime.lastError);
                    setAiResponse({ error: 'Connection to AI service failed. Please check your API keys in the extension popup.' });
                    setAiLoading(false);
                    return;
                }

                // Handle undefined or null response
                if (!response) {
                    setAiResponse({ error: 'No response from AI service. Please check your API keys and try again.' });
                    setAiLoading(false);
                    return;
                }

                setAiResponse(response);
                setAiLoading(false);
            });
        } catch (error) {
            console.error('Explanation failed:', error);
            setAiLoading(false);
            setAiResponse({ error: 'Failed to connect to AI service. Please check your internet connection and API key.' });
        }
    };

    const handleHearElement = (issue) => {
        const element = document.querySelector(issue.nodes[0].target[0]);
        if (element) {
            setIsSpeaking(true);
            simulator.speakElement(element);
            setTimeout(() => setIsSpeaking(false), 2000);
        }
    };

    const handleGenerateAltText = async (issue) => {
        setSelectedIssue(issue);
        setAiLoading(true);
        setAiResponse(null);

        const node = issue.nodes[0];
        const element = document.querySelector(node.target[0]);

        if (element && element.tagName === 'IMG') {
            try {
                // Try direct fetch first (works for same-origin images)
                const response = await fetch(element.src);
                const blob = await response.blob();
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64data = reader.result;
                    chrome.runtime.sendMessage({
                        action: 'generate_alt_text',
                        imageBase64: base64data
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            console.error('Chrome runtime error:', chrome.runtime.lastError);
                            setAiResponse({ error: 'Connection to AI service failed. Please check your API keys.' });
                            setAiLoading(false);
                            return;
                        }
                        if (!response) {
                            setAiResponse({ error: 'No response from AI service. Please check your API keys.' });
                            setAiLoading(false);
                            return;
                        }
                        setAiResponse(response);
                        setAiLoading(false);
                    });
                };
                reader.readAsDataURL(blob);
            } catch (e) {
                // CORS FALLBACK: Use chrome.tabs.captureVisibleTab to screenshot the image
                console.log('Direct fetch failed (likely CORS), trying screenshot fallback...');
                try {
                    const rect = element.getBoundingClientRect();

                    // Capture the visible tab
                    chrome.runtime.sendMessage({
                        action: 'capture_screenshot',
                        rect: {
                            x: rect.x,
                            y: rect.y,
                            width: rect.width,
                            height: rect.height
                        }
                    }, (response) => {
                        if (response && response.imageBase64) {
                            // Send the captured image for alt-text generation
                            chrome.runtime.sendMessage({
                                action: 'generate_alt_text',
                                imageBase64: response.imageBase64
                            }, (altResponse) => {
                                if (altResponse) {
                                    setAiResponse({
                                        ...altResponse,
                                        note: 'Generated from screenshot (CORS fallback)'
                                    });
                                } else {
                                    setAiResponse({ error: 'Failed to generate alt text from screenshot.' });
                                }
                                setAiLoading(false);
                            });
                        } else {
                            setAiResponse({
                                error: 'Could not access image data (CORS restriction). Screenshot fallback also failed.'
                            });
                            setAiLoading(false);
                        }
                    });
                } catch (screenshotError) {
                    console.error('Screenshot fallback failed:', screenshotError);
                    setAiResponse({
                        error: 'Could not access image data (CORS restriction). Try a local image or one on the same domain.'
                    });
                    setAiLoading(false);
                }
            }
        } else {
            setAiResponse({ error: 'Target is not an image.' });
            setAiLoading(false);
        }
    };

    const handleCaptureScreenshot = async (issue) => {
        if (!issue || !issue.nodes || issue.nodes.length === 0) return;

        const node = issue.nodes[0];
        // Use the first target selector
        const selector = node.target[0];

        try {
            const screenshotUrl = await captureNodeScreenshot(selector);
            if (screenshotUrl) {
                setIssueScreenshots(prev => ({
                    ...prev,
                    [issue.id]: screenshotUrl
                }));
            }
        } catch (error) {
            console.error('Failed to capture screenshot:', error);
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

            // Trigger a rescan to update counts unless skipped
            if (!remediation.skipRescan) {
                setTimeout(() => {
                    handleScan();
                }, 500);
            }

            return true;

        } catch (error) {
            console.error('Failed to apply remediation:', error);
            alert('Failed to apply fix automatically. Please try manually.');
            return false;
        }
    };

    const handleApplyAllBatch = async () => {
        const readyResults = batchResults.filter(r => r.success && r.response.remediation);
        if (readyResults.length === 0) return;

        for (const result of readyResults) {
            applyRemediation({ ...result.response.remediation, skipRescan: true }, result.issue);
            // Small delay between programmatic changes to avoid race conditions
            await new Promise(r => setTimeout(r, 100));
        }

        // Close modal and show final rescan is happening
        setIsBatchModalOpen(false);
        handleScan();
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

    const handleDevHandoff = async (issue, platform) => {
        const node = issue.nodes[0];
        const element = document.querySelector(node.target[0]);
        const html = element ? element.outerHTML : '<!-- Element not found -->';

        const prompt = `Fix this WCAG 2.1 accessibility issue:
[Issue]
${issue.help} (${issue.id})
Impact: ${issue.impact}

[Description]
${issue.description}

[HTML]
${html}

[Target Elements]
${issue.nodes.length} occurrences. Primary: ${node.target.join(' > ')}

[Task]
Provide a production-ready fix for this specific violation.
${platform === 'Claude' ? 'Explain the reasoning briefly.' : ''}
${platform === 'Codex' ? 'Provide only the code snippet.' : ''}
${platform === 'Gemini' ? 'Format for CLI input.' : ''}`;

        try {
            await navigator.clipboard.writeText(prompt);
            console.log(`Prompt for ${platform} copied to clipboard!`);
            // Optional: Show toast or feedback
            const btn = document.activeElement;
            if (btn) {
                const originalTitle = btn.getAttribute('title');
                btn.setAttribute('title', 'Copied!');
                setTimeout(() => btn.setAttribute('title', originalTitle), 2000);
            }
        } catch (err) {
            console.error('Failed to copy: ', err);
        }
    };

    // Always show FAB when extension is active
    const renderFAB = () => {
        if (isOpen) return null;

        const handleMouseDown = (e) => {
            if (e.button !== 0) return; // Only left click
            setIsDragging(true);

            const handleMouseMove = (mmE) => {
                const newTop = Math.max(10, Math.min(window.innerHeight - 80, mmE.clientY - 30));
                const newRight = Math.max(10, Math.min(window.innerWidth - 80, window.innerWidth - mmE.clientX - 30));
                setFabPosition({ top: newTop, right: newRight });
            };

            const handleMouseUp = () => {
                setIsDragging(false);
                window.removeEventListener('mousemove', handleMouseMove);
                window.removeEventListener('mouseup', handleMouseUp);
                // Persist position
                setFabPosition(prev => {
                    chrome.storage.local.set({ fabPosition: prev });
                    return prev;
                });
            };

            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        };

        return (
            <div
                className="fixed z-[100000] flex items-center gap-3 group pointer-events-auto select-none"
                onMouseDown={handleMouseDown}
                style={{
                    position: 'fixed',
                    top: `${fabPosition.top}px`,
                    right: `${fabPosition.right}px`,
                    zIndex: 2147483647,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: isDragging ? 'grabbing' : 'grab'
                }}
            >
                <span className="bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                    {isDragging ? 'Dragging...' : 'Open AccessiSense'}
                </span>
                <button
                    onClick={(e) => {
                        if (isDragging) return;
                        setIsOpen(true);
                    }}
                    className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 rounded-full shadow-2xl hover:shadow-blue-500/50 hover:scale-110 transition-all duration-300 relative"
                    aria-label="Open AccessiSense"
                    style={{
                        background: 'linear-gradient(to right, #2563eb, #4f46e5)',
                        color: 'white',
                        padding: '16px',
                        borderRadius: '9999px',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                        border: 'none',
                        cursor: isDragging ? 'grabbing' : 'pointer',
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
    };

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
                            aria-label="Close Sidebar"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* View Mode Toggle */}
                    <div className="px-3 py-2 bg-white border-b border-slate-100 grid grid-cols-4 gap-1">
                        <button
                            onClick={() => setViewMode('issues')}
                            aria-label="Issues View"
                            aria-pressed={viewMode === 'issues'}
                            className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${viewMode === 'issues'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 hover:bg-slate-50 border border-transparent'
                                }`}
                        >
                            <List size={14} />
                            Issues
                        </button>
                        <button
                            onClick={() => setViewMode('responsiveness')}
                            aria-label="Responsiveness testing view"
                            aria-pressed={viewMode === 'responsiveness'}
                            className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${viewMode === 'responsiveness'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 hover:bg-slate-50 border border-transparent'
                                }`}
                        >
                            <Layout size={14} />
                            Responsive
                        </button>
                        <button
                            onClick={() => setViewMode('history')}
                            aria-label="Scan history view"
                            aria-pressed={viewMode === 'history'}
                            className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${viewMode === 'history'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 hover:bg-slate-50 border border-transparent'
                                }`}
                        >
                            <Clock size={14} />
                            History
                        </button>
                        <button
                            onClick={() => setViewMode('simulation')}
                            aria-label="Vision simulation view"
                            aria-pressed={viewMode === 'simulation'}
                            className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${viewMode === 'simulation'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 hover:bg-slate-50 border border-transparent'
                                }`}
                        >
                            <Eye size={14} />
                            Simulate
                        </button>
                    </div>

                    {viewMode === 'simulation' ? (
                        <SimulationPanel
                            activeSimulation={activeSimulation}
                            onToggleSimulation={handleToggleSimulation}
                        />
                    ) : viewMode === 'history' ? (
                        <div className="p-5 space-y-4">
                            <div className="flex justify-between items-center mb-2">
                                <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                    <Clock size={16} className="text-slate-500" />
                                    Scan History
                                </h3>
                                <button
                                    onClick={() => clearScanHistory().then(setScanHistory)}
                                    className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
                                    aria-label="Clear scan history"
                                    disabled={scanHistory.length === 0}
                                >
                                    <Trash2 size={12} />
                                    Clear
                                </button>
                            </div>

                            {scanHistory.length === 0 ? (
                                <div className="text-center py-8 text-slate-400">
                                    <Clock size={32} className="mx-auto mb-2 opacity-50" />
                                    <p className="text-xs">No scan history yet.</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {scanHistory.map(entry => (
                                        <div key={entry.id} className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                                            <div className="flex justify-between items-start mb-2">
                                                <span className="text-[10px] text-slate-400 font-mono">
                                                    {new Date(entry.date).toLocaleString()}
                                                </span>
                                                <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                                                    {entry.issueCount} Issues
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600 truncate mb-2" title={entry.url}>
                                                {entry.url}
                                            </p>
                                            <div className="flex gap-2">
                                                {entry.criticalCount > 0 && (
                                                    <span className="text-[10px] text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-100">
                                                        {entry.criticalCount} Critical
                                                    </span>
                                                )}
                                                {entry.seriousCount > 0 && (
                                                    <span className="text-[10px] text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-100">
                                                        {entry.seriousCount} Serious
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : viewMode === 'responsiveness' ? (
                        <ResponsivenessTester onResize={handleResize} />
                    ) : (
                        <>

                            {/* WCAG Level Selection */}
                            <div className="px-5 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">WCAG Conformance</h3>
                                    <button
                                        onClick={() => setShowEducation(!showEducation)}
                                        className="p-1 rounded-full hover:bg-white/50 text-blue-600 transition-colors"
                                        aria-label="Show WCAG compliance information"
                                        aria-expanded={showEducation}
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
                                                    } `}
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
                                        aria-pressed={includeBestPractices}
                                        aria-label="Include Best Practices toggle"
                                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all border-2 flex items-center justify-center gap-2 ${includeBestPractices
                                            ? 'bg-white shadow-md border-emerald-500 text-emerald-700'
                                            : 'bg-white/50 border-slate-200 text-slate-500 hover:border-slate-300'
                                            } `}
                                    >
                                        <div className={`w-3 h-3 rounded-full border ${includeBestPractices ? 'bg-emerald-500 border-emerald-500' : 'bg-transparent border-slate-400'} `}>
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
                                            <div key={key} className="p-3 rounded-lg border-l-4" style={{ borderColor: info.color, backgroundColor: `${info.color} 10` }}>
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
                                    aria-label={highlightsVisible ? 'Hide highlights' : 'Show highlights'}
                                    className={`flex-1 p-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${highlightsVisible
                                        ? 'bg-yellow-500 text-white shadow-md shadow-yellow-500/30 hover:bg-yellow-600'
                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                                        } `}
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

                            {/* Screen Reader Simulation Toggle */}
                            <div className="px-5 py-3 bg-white border-b border-slate-100">
                                <button
                                    onClick={() => setScreenReaderEnabled(!screenReaderEnabled)}
                                    aria-pressed={screenReaderEnabled}
                                    className={`w-full p-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${screenReaderEnabled
                                        ? 'bg-purple-600 text-white shadow-md shadow-purple-500/30'
                                        : 'bg-white text-slate-600 border border-slate-200'
                                        } `}
                                >
                                    {screenReaderEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                                    {screenReaderEnabled ? 'Screen Reader: ON (Hover mode)' : 'Simulate Screen Reader'}
                                </button>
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
                                            aria-label="Toggle AI insights panel"
                                            aria-expanded={showAiInsights}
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
                                        <span className={`text - xs font - bold px - 2 py - 0.5 rounded ${keyboardResults.overallScore >= 80 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'} `}>
                                            Score: {keyboardResults.overallScore}%
                                        </span>
                                    )}
                                </div>

                                {!showKeyboardResults ? (
                                    <button
                                        onClick={handleKeyboardTest}
                                        disabled={keyboardLoading}
                                        aria-label="Run keyboard navigation tests"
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
                                                    <div className={`p - 2 rounded border ${keyboardResults.tests.tabOrder.passed ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'} `}>
                                                        <div className="text-[10px] font-bold uppercase mb-1">Tab Order</div>
                                                        <div className={`text - xs font - bold ${keyboardResults.tests.tabOrder.passed ? 'text-green-700' : 'text-red-700'} `}>
                                                            {keyboardResults.tests.tabOrder.passed ? 'Passed' : `${keyboardResults.tests.tabOrder.issues.length} Issues`}
                                                        </div>
                                                    </div>
                                                    <div className={`p - 2 rounded border ${keyboardResults.tests.focusIndicators.passed ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'} `}>
                                                        <div className="text-[10px] font-bold uppercase mb-1">Focus Visible</div>
                                                        <div className={`text - xs font - bold ${keyboardResults.tests.focusIndicators.passed ? 'text-green-700' : 'text-red-700'} `}>
                                                            {keyboardResults.tests.focusIndicators.passRate}%
                                                        </div>
                                                    </div>
                                                    <div className={`p - 2 rounded border ${keyboardResults.tests.keyboardTraps.passed ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'} `}>
                                                        <div className="text-[10px] font-bold uppercase mb-1">Traps</div>
                                                        <div className={`text - xs font - bold ${keyboardResults.tests.keyboardTraps.passed ? 'text-green-700' : 'text-red-700'} `}>
                                                            {keyboardResults.tests.keyboardTraps.passed ? 'None' : 'Detected'}
                                                        </div>
                                                    </div>
                                                    <div className={`p - 2 rounded border ${keyboardResults.tests.skipLinks.passed ? 'bg-green-50 border-green-100' : 'bg-amber-50 border-amber-100'} `}>
                                                        <div className="text-[10px] font-bold uppercase mb-1">Skip Links</div>
                                                        <div className={`text - xs font - bold ${keyboardResults.tests.skipLinks.hasSkipLinks ? 'text-green-700' : 'text-amber-700'} `}>
                                                            {keyboardResults.tests.skipLinks.hasSkipLinks ? 'Present' : 'Missing'}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex gap-2 mt-3">
                                                    <button
                                                        onClick={handleKeyboardTest}
                                                        disabled={keyboardLoading}
                                                        aria-label="Re-run keyboard test"
                                                        className="flex-1 bg-blue-50 text-blue-600 border border-blue-100 py-1.5 px-3 rounded-lg text-xs font-bold hover:bg-blue-100 transition-all flex items-center justify-center gap-1.5"
                                                    >
                                                        <RefreshCw size={12} className={keyboardLoading ? "animate-spin" : ""} />
                                                        Re-run Test
                                                    </button>
                                                    <button
                                                        onClick={() => setShowKeyboardResults(false)}
                                                        aria-label="Close keyboard results"
                                                        className="flex-1 bg-white border border-slate-200 text-slate-500 py-1.5 px-3 rounded-lg text-xs font-bold hover:bg-slate-50 hover:text-slate-700 transition-all"
                                                    >
                                                        Close
                                                    </button>
                                                </div>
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
                                            onClick={() => {
                                                // Merge screenshots into issues for the report
                                                const issuesWithScreenshots = issues.map(issue => ({
                                                    ...issue,
                                                    nodes: issue.nodes.map((node, idx) => ({
                                                        ...node,
                                                        // If this is the first node and we have a screenshot for the issue, attach it
                                                        // A more advanced implementation would capture screenshots for ALL nodes
                                                        screenshot: idx === 0 ? issueScreenshots[issue.id] : null
                                                    }))
                                                }));
                                                generateReport(issuesWithScreenshots, keyboardResults, aiInsights, metrics);
                                            }}
                                            aria-label="Export HTML Report"
                                            title="Export HTML Report"
                                            disabled={issues.length === 0 && !keyboardResults && !aiInsights}
                                            className="p-2.5 bg-white text-slate-600 rounded-lg shadow-sm border border-slate-100 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <FileText size={18} />
                                        </button>
                                        <button
                                            onClick={() => exportJson(issues, keyboardResults, aiInsights, metrics)}
                                            aria-label="Export JSON Data"
                                            title="Export JSON Data"
                                            disabled={issues.length === 0 && !keyboardResults && !aiInsights}
                                            className="p-2.5 bg-white text-slate-600 rounded-lg shadow-sm border border-slate-100 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <Download size={18} />
                                        </button>
                                        <button
                                            onClick={() => exportCSV(issues)}
                                            aria-label="Export CSV Data"
                                            title="Export CSV Data"
                                            disabled={issues.length === 0}
                                            className="p-2.5 bg-white text-slate-600 rounded-lg shadow-sm border border-slate-100 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <List size={18} />
                                        </button>
                                        <button
                                            onClick={handleScan}
                                            disabled={loading}
                                            aria-label="Rescan Page"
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
                                        <div className={`${issues.length === 0 ? 'bg-green-50' : 'bg-slate-50'} p - 4 rounded - full mb - 4`}>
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
                                        {groupIssuesByCategory(filteredIssues).map((category) => (
                                            <div key={category.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                                                <button
                                                    onClick={() => toggleCategory(category.id)}
                                                    aria-expanded={expandedCategories[category.id]}
                                                    aria-label={`Toggle ${category.name} issues category`}
                                                    className="w-full flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 transition-colors"
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-bold text-slate-700">{category.name}</span>
                                                        <span className="text-xs bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-bold">
                                                            {category.issues.length}
                                                        </span>
                                                        {category.issues.length > 1 && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleBatchFix(category);
                                                                }}
                                                                disabled={batchStatus !== null}
                                                                className="ml-2 text-[10px] bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700 font-bold transition-all flex items-center gap-1 shadow-sm"
                                                                aria-label={`AI Fix all ${category.issues.length} ${category.name} issues`}
                                                            >
                                                                {batchStatus?.name === category.name ? (
                                                                    <>
                                                                        <RefreshCw size={10} className="animate-spin" />
                                                                        {batchStatus.current}/{batchStatus.total}
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Sparkles size={10} />
                                                                        Fix All
                                                                    </>
                                                                )}
                                                            </button>
                                                        )}
                                                    </div>
                                                    <ChevronDown
                                                        size={16}
                                                        className={`text-slate-400 transition-transform duration-300 ${expandedCategories[category.id] ? 'rotate-180' : ''}`}
                                                    />
                                                </button>

                                                {expandedCategories[category.id] && (
                                                    <div className="p-3 space-y-3 bg-white">
                                                        {category.issues.map((issue, idx) => (
                                                            <div
                                                                key={`${issue.id} -${idx} `}
                                                                className="group p-3 border border-slate-100 rounded-lg hover:shadow-md hover:border-blue-200 transition-all duration-300 cursor-default"
                                                            >
                                                                <div className="flex justify-between items-start mb-2">
                                                                    <div className="flex gap-2 flex-wrap">
                                                                        <span className={`text - [10px] font - bold px - 2 py - 0.5 rounded - full tracking - wide uppercase ${issue.impact === 'critical' ? 'bg-red-50 text-red-600 border border-red-100' :
                                                                            issue.impact === 'serious' ? 'bg-orange-50 text-orange-600 border border-orange-100' :
                                                                                'bg-yellow-50 text-yellow-600 border border-yellow-100'
                                                                            } `}>
                                                                            {issue.impact === 'critical' ? '🔴' : issue.impact === 'serious' ? '🟠' : '🟡'} {issue.impact}
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[10px] font-mono text-slate-400">{issue.id}</span>
                                                                </div>
                                                                <p className="text-xs font-semibold text-slate-800 mb-2 leading-relaxed">{issue.help}</p>
                                                                {issueScreenshots[issue.id] && (
                                                                    <div className="mb-2 rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                                                                        <img src={issueScreenshots[issue.id]} alt="Issue screenshot" className="w-full h-auto object-cover max-h-32" />
                                                                    </div>
                                                                )}
                                                                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-50">
                                                                    <span className="text-[10px] text-slate-400 font-medium">
                                                                        {issue.nodes.length} occurrences
                                                                    </span>
                                                                    <div className="flex gap-2">
                                                                        <button
                                                                            onClick={() => handleCaptureScreenshot(issue)}
                                                                            className="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded hover:bg-slate-200 font-bold transition-colors flex items-center gap-1"
                                                                            aria-label={`Capture screenshot for ${issue.id}`}
                                                                            title="Capture screenshot of issue"
                                                                        >
                                                                            <Camera size={10} />
                                                                            Snap
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleHearElement(issue)}
                                                                            aria-label={`Hear how element for ${issue.id} is announced`}
                                                                            className="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded hover:bg-slate-200 font-bold transition-colors flex items-center gap-1"
                                                                        >
                                                                            <Volume2 size={10} className={isSpeaking ? 'animate-pulse' : ''} />
                                                                            Hear
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleExplain(issue)}
                                                                            aria-label={`Get AI explanation and fix for ${issue.id}`}
                                                                            className="text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded hover:bg-blue-100 font-bold transition-colors flex items-center gap-1"
                                                                        >
                                                                            <Sparkles size={10} />
                                                                            Fix with AI
                                                                        </button>
                                                                        {issue.id === 'image-alt' && (
                                                                            <button
                                                                                onClick={() => handleGenerateAltText(issue)}
                                                                                aria-label="Generate AI alt text suggestions"
                                                                                className="text-[10px] bg-purple-50 text-purple-600 px-2 py-1 rounded hover:bg-purple-100 font-bold transition-colors flex items-center gap-1"
                                                                            >
                                                                                <Wand2 size={10} />
                                                                                Gen Alt
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="mt-2 pt-2 border-t border-slate-50 flex items-center gap-2">
                                                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Dev Handoff:</span>
                                                                    <div className="flex gap-1">
                                                                        <button
                                                                            onClick={() => handleDevHandoff(issue, 'Claude')}
                                                                            className="p-1.5 rounded bg-slate-50 text-slate-600 hover:bg-orange-50 hover:text-orange-600 transition-colors border border-slate-100 hover:border-orange-200"
                                                                            title="Copy prompt for Claude"
                                                                        >
                                                                            <MessageSquare size={10} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleDevHandoff(issue, 'Codex')}
                                                                            className="p-1.5 rounded bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors border border-slate-100 hover:border-blue-200"
                                                                            title="Copy prompt for Codex/Copilot"
                                                                        >
                                                                            <Code size={10} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleDevHandoff(issue, 'Gemini')}
                                                                            className="p-1.5 rounded bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-colors border border-slate-100 hover:border-indigo-200"
                                                                            title="Copy prompt for Gemini CLI"
                                                                        >
                                                                            <Terminal size={10} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    )}


                </div >
            )}

            {/* AI Modal - Positioned outside sidebar for proper viewport centering */}
            {
                selectedIssue && (
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 2147483647,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '16px',
                            backgroundColor: 'rgba(15, 23, 42, 0.6)',
                            backdropFilter: 'blur(8px)',
                            animation: 'fadeIn 0.2s ease-out',
                            pointerEvents: 'auto'
                        }}
                        onClick={(e) => e.target === e.currentTarget && setSelectedIssue(null)}
                    >
                        <div
                            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-hidden relative animate-slideUp"
                            style={{
                                maxWidth: '32rem',
                                maxHeight: '85vh',
                                width: '100%',
                                backgroundColor: 'white',
                                borderRadius: '16px',
                                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
                                overflow: 'hidden',
                                animation: 'slideUp 0.3s ease-out',
                                pointerEvents: 'auto',
                                display: 'flex',
                                flexDirection: 'column'
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div
                                className="sticky top-0 bg-gradient-to-r from-blue-600 to-indigo-600 p-4 flex justify-between items-center"
                                style={{
                                    background: 'linear-gradient(to right, #2563eb, #4f46e5)',
                                    padding: '16px 20px',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}
                            >
                                <h3
                                    className="text-lg font-bold text-white flex items-center gap-2"
                                    style={{ color: 'white', fontWeight: 700, fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: '8px' }}
                                >
                                    <span
                                        style={{
                                            backgroundColor: 'rgba(255,255,255,0.2)',
                                            padding: '6px',
                                            borderRadius: '8px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        <Sparkles size={18} />
                                    </span>
                                    AI Analysis
                                </h3>
                                <button
                                    onClick={() => setSelectedIssue(null)}
                                    aria-label="Close modal"
                                    style={{
                                        padding: '8px',
                                        borderRadius: '50%',
                                        backgroundColor: 'rgba(255,255,255,0.1)',
                                        color: 'white',
                                        border: 'none',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'background-color 0.2s'
                                    }}
                                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.2)'}
                                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Issue Context */}
                            <div
                                style={{
                                    padding: '12px 20px',
                                    backgroundColor: '#f8fafc',
                                    borderBottom: '1px solid #e2e8f0'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span
                                        style={{
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            padding: '4px 8px',
                                            borderRadius: '4px',
                                            backgroundColor: selectedIssue.impact === 'critical' ? '#fef2f2' :
                                                selectedIssue.impact === 'serious' ? '#fff7ed' : '#fefce8',
                                            color: selectedIssue.impact === 'critical' ? '#dc2626' :
                                                selectedIssue.impact === 'serious' ? '#ea580c' : '#ca8a04',
                                            border: `1px solid ${selectedIssue.impact === 'critical' ? '#fecaca' :
                                                selectedIssue.impact === 'serious' ? '#fed7aa' : '#fef08a'
                                                } `
                                        }}
                                    >
                                        {selectedIssue.impact}
                                    </span>
                                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>
                                        {selectedIssue.id}
                                    </span>
                                </div>
                                <p style={{ fontSize: '0.875rem', color: '#334155', marginTop: '8px', fontWeight: 500 }}>
                                    {selectedIssue.help}
                                </p>
                            </div>

                            {/* Modal Content - Scrollable Area */}
                            <div style={{
                                flex: 1,
                                padding: '20px',
                                overflowY: 'auto',
                                overflowX: 'hidden',
                                WebkitOverflowScrolling: 'touch'
                            }}>
                                {aiLoading ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 0', gap: '16px' }}>
                                        <div style={{ position: 'relative' }}>
                                            <div style={{
                                                width: '48px',
                                                height: '48px',
                                                borderRadius: '50%',
                                                border: '4px solid #e0e7ff',
                                                borderTopColor: '#4f46e5',
                                                animation: 'spin 1s linear infinite'
                                            }}></div>
                                        </div>
                                        <span style={{ color: '#64748b', fontWeight: 500, animation: 'pulse 2s ease-in-out infinite' }}>
                                            Analyzing with AI...
                                        </span>
                                    </div>
                                ) : aiResponse ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                        {aiResponse.explanation && (
                                            <div style={{
                                                backgroundColor: '#f0f9ff',
                                                padding: '16px',
                                                borderRadius: '12px',
                                                border: '1px solid #bae6fd'
                                            }}>
                                                <h4 style={{
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                    color: '#0369a1',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em',
                                                    marginBottom: '8px'
                                                }}>
                                                    💡 Explanation
                                                </h4>
                                                <p style={{ fontSize: '0.875rem', color: '#0c4a6e', lineHeight: 1.6 }}>
                                                    {aiResponse.explanation}
                                                </p>
                                            </div>
                                        )}
                                        {aiResponse.fix && (
                                            <div>
                                                <h4 style={{
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                    color: '#047857',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em',
                                                    marginBottom: '8px'
                                                }}>
                                                    🔧 Suggested Fix
                                                </h4>
                                                <div style={{ position: 'relative' }}>
                                                    <pre style={{
                                                        backgroundColor: '#1e293b',
                                                        color: '#e2e8f0',
                                                        padding: '16px',
                                                        borderRadius: '12px',
                                                        fontSize: '0.8rem',
                                                        fontFamily: 'Consolas, Monaco, monospace',
                                                        overflowX: 'auto',
                                                        border: '1px solid #334155',
                                                        whiteSpace: 'pre-wrap',
                                                        wordBreak: 'break-word'
                                                    }}>
                                                        {aiResponse.fix}
                                                    </pre>
                                                    <button
                                                        onClick={() => navigator.clipboard.writeText(aiResponse.fix)}
                                                        aria-label="Copy code to clipboard"
                                                        style={{
                                                            position: 'absolute',
                                                            top: '8px',
                                                            right: '8px',
                                                            padding: '6px',
                                                            backgroundColor: 'rgba(255,255,255,0.1)',
                                                            color: '#94a3b8',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            cursor: 'pointer'
                                                        }}
                                                        title="Copy Code"
                                                    >
                                                        <FileText size={14} />
                                                    </button>
                                                </div>
                                                {aiResponse.remediation && (
                                                    <button
                                                        onClick={() => applyRemediation(aiResponse.remediation, selectedIssue)}
                                                        aria-label="Apply programmatic fix to page"
                                                        style={{
                                                            marginTop: '12px',
                                                            width: '100%',
                                                            padding: '12px',
                                                            background: 'linear-gradient(to right, #059669, #10b981)',
                                                            color: 'white',
                                                            border: 'none',
                                                            borderRadius: '10px',
                                                            fontWeight: 700,
                                                            fontSize: '0.875rem',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '8px',
                                                            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
                                                        }}
                                                    >
                                                        <Wand2 size={16} />
                                                        Apply Auto-Fix
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                        {aiResponse.options && (
                                            <div>
                                                <h4 style={{
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                    color: '#7c3aed',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em',
                                                    marginBottom: '8px'
                                                }}>
                                                    🖼️ Suggested Alt Text Options
                                                </h4>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    {aiResponse.options.map((opt, i) => (
                                                        <div
                                                            key={i}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'stretch',
                                                                gap: '8px'
                                                            }}
                                                        >
                                                            <button
                                                                onClick={() => navigator.clipboard.writeText(opt)}
                                                                aria-label={`Copy suggested alt text: ${opt}`}
                                                                style={{
                                                                    flex: 1,
                                                                    display: 'flex',
                                                                    alignItems: 'flex-start',
                                                                    gap: '12px',
                                                                    padding: '12px',
                                                                    backgroundColor: '#faf5ff',
                                                                    border: '1px solid #e9d5ff',
                                                                    borderRadius: '10px',
                                                                    cursor: 'pointer',
                                                                    textAlign: 'left',
                                                                    transition: 'all 0.2s',
                                                                    borderStyle: 'solid'
                                                                }}
                                                            >
                                                                <span style={{
                                                                    backgroundColor: '#c4b5fd',
                                                                    color: '#5b21b6',
                                                                    width: '24px',
                                                                    height: '24px',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    borderRadius: '50%',
                                                                    fontSize: '0.75rem',
                                                                    fontWeight: 700,
                                                                    flexShrink: 0
                                                                }}>
                                                                    {i + 1}
                                                                </span>
                                                                <p style={{ fontSize: '0.875rem', color: '#581c87', lineHeight: 1.5 }}>{opt}</p>
                                                            </button>
                                                            <button
                                                                onClick={() => applyAltText(opt, selectedIssue)}
                                                                aria-label={`Apply alt text: ${opt}`}
                                                                style={{
                                                                    padding: '12px',
                                                                    backgroundColor: '#7c3aed',
                                                                    color: 'white',
                                                                    border: 'none',
                                                                    borderRadius: '10px',
                                                                    cursor: 'pointer',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center'
                                                                }}
                                                                title="Apply this Alt Text"
                                                            >
                                                                <Wand2 size={16} />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                                <p style={{ fontSize: '0.75rem', textAlign: 'center', color: '#94a3b8', marginTop: '8px' }}>
                                                    Click an option to copy, or use the wand button to apply
                                                </p>
                                            </div>
                                        )}
                                        {aiResponse.error && (
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                gap: '12px',
                                                padding: '16px',
                                                backgroundColor: '#fef2f2',
                                                border: '1px solid #fecaca',
                                                borderRadius: '12px',
                                                color: '#dc2626'
                                            }}>
                                                <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                                                <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>{aiResponse.error}</p>
                                            </div>
                                        )}
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                )
            }
            {/* Batch Results Modal */}
            {
                isBatchModalOpen && (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4"
                        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 2147483647, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(12px)', pointerEvents: 'auto' }}
                    >
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-slideUp" style={{ maxWidth: '42rem', width: '100%', height: 'auto', maxHeight: '90vh', backgroundColor: 'white', borderRadius: '20px', display: 'flex', flexDirection: 'column' }}>
                            <div className="p-6 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex justify-between items-center" style={{ padding: '24px', background: 'linear-gradient(to right, #4f46e5, #9333ea)', color: 'white' }}>
                                <div>
                                    <h2 className="text-xl font-extrabold flex items-center gap-2">
                                        <Sparkles size={24} />
                                        Batch AI Fix Results
                                    </h2>
                                    <p className="text-indigo-100 text-xs mt-1 font-medium">Successfully analyzed {batchResults.filter(r => r.success).length} out of {batchResults.length} issues</p>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsBatchModalOpen(false);
                                    }}
                                    className="p-2 hover:bg-white/20 rounded-full transition-colors"
                                    aria-label="Close batch results"
                                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50" style={{ flex: 1, overflowY: 'auto', padding: '24px', backgroundColor: '#f8fafc' }}>
                                {batchResults.map((result, idx) => (
                                    <div key={idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm" style={{ backgroundColor: 'white', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="space-y-1">
                                                <span className="text-[10px] font-mono text-slate-400">{result.issue.id}</span>
                                                <h4 className="text-sm font-bold text-slate-800">{result.issue.help}</h4>
                                            </div>
                                            {result.success ? (
                                                <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">READY</span>
                                            ) : (
                                                <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">FAILED</span>
                                            )}
                                        </div>

                                        {result.success ? (
                                            <div className="space-y-3">
                                                <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-100">
                                                    <p className="text-xs text-indigo-900 border-l-2 border-indigo-300 pl-3">{result.response.explanation}</p>
                                                </div>
                                                {result.response.remediation && (
                                                    <button
                                                        onClick={() => applyRemediation(result.response.remediation, result.issue)}
                                                        className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition-all shadow-md active:scale-95"
                                                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyCenter: 'center', gap: '8px', padding: '8px', backgroundColor: '#4f46e5', color: 'white', borderRadius: '8px', border: 'none', fontWeight: 700, cursor: 'pointer' }}
                                                    >
                                                        <Wand2 size={14} />
                                                        Apply Automated Fix
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="bg-red-50 p-3 rounded-lg border border-red-100">
                                                <p className="text-xs text-red-600">Failed to analyze: {result.error || result.response?.error || 'Unknown error'}</p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="p-4 bg-white border-t border-slate-100 flex justify-end gap-3" style={{ padding: '16px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: '12px', justifyContent: 'end' }}>
                                <button
                                    onClick={() => setIsBatchModalOpen(false)}
                                    className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-200 transition-all"
                                    style={{ padding: '8px 16px', backgroundColor: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                                >
                                    Cancel
                                </button>
                                {batchResults.some(r => r.success && r.response.remediation) && (
                                    <button
                                        onClick={handleApplyAllBatch}
                                        className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg active:scale-95 flex items-center gap-2"
                                        style={{ padding: '8px 24px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                                    >
                                        <Sparkles size={16} />
                                        Apply All Ready Fixes
                                    </button>
                                )}
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsBatchModalOpen(false);
                                    }}
                                    className="px-6 py-2 bg-slate-900 text-white rounded-lg text-sm font-bold hover:bg-slate-800 transition-all active:scale-95 shadow-lg"
                                    style={{ padding: '8px 24px', backgroundColor: '#0f172a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                                >
                                    Done
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </>
    );
};


export default Sidebar;
