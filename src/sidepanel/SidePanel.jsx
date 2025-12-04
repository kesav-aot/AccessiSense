import React from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';

const SidePanel = () => {
    return (
        <div className="p-4">
            <h1 className="text-xl font-bold mb-4">AccessiSense Issues</h1>
            <div id="issue-list">
                <p className="text-gray-500">No issues detected yet.</p>
            </div>
        </div>
    );
};

const root = createRoot(document.getElementById('root'));
root.render(<SidePanel />);
