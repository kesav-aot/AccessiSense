import React from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';

const ResponsivenessTester = ({ onResize }) => {
    return (
        <div className="p-5 space-y-6">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <Monitor size={16} className="text-slate-500" />
                    Viewport Tester
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                    Resize the window to test responsiveness on different devices.
                </p>
                <div className="grid grid-cols-1 gap-3">
                    <button
                        onClick={() => onResize(375, 667)}
                        className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all group"
                    >
                        <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-blue-50 text-slate-500 group-hover:text-blue-600 transition-colors">
                            <Smartphone size={20} />
                        </div>
                        <div className="text-left">
                            <div className="text-xs font-bold text-slate-700">Mobile (iPhone SE)</div>
                            <div className="text-[10px] text-slate-400">375 x 667</div>
                        </div>
                    </button>
                    <button
                        onClick={() => onResize(390, 844)}
                        className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all group"
                    >
                        <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-blue-50 text-slate-500 group-hover:text-blue-600 transition-colors">
                            <Smartphone size={20} />
                        </div>
                        <div className="text-left">
                            <div className="text-xs font-bold text-slate-700">Mobile (iPhone 12/13)</div>
                            <div className="text-[10px] text-slate-400">390 x 844</div>
                        </div>
                    </button>
                    <button
                        onClick={() => onResize(768, 1024)}
                        className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all group"
                    >
                        <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-blue-50 text-slate-500 group-hover:text-blue-600 transition-colors">
                            <Tablet size={20} />
                        </div>
                        <div className="text-left">
                            <div className="text-xs font-bold text-slate-700">Tablet (iPad Mini)</div>
                            <div className="text-[10px] text-slate-400">768 x 1024</div>
                        </div>
                    </button>
                    <button
                        onClick={() => onResize(1024, 1366)}
                        className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all group"
                    >
                        <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-blue-50 text-slate-500 group-hover:text-blue-600 transition-colors">
                            <Tablet size={20} />
                        </div>
                        <div className="text-left">
                            <div className="text-xs font-bold text-slate-700">Tablet (iPad Pro)</div>
                            <div className="text-[10px] text-slate-400">1024 x 1366</div>
                        </div>
                    </button>
                    <button
                        onClick={() => onResize(1440, 900)}
                        className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all group"
                    >
                        <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-blue-50 text-slate-500 group-hover:text-blue-600 transition-colors">
                            <Monitor size={20} />
                        </div>
                        <div className="text-left">
                            <div className="text-xs font-bold text-slate-700">Desktop</div>
                            <div className="text-[10px] text-slate-400">1440 x 900</div>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ResponsivenessTester;
