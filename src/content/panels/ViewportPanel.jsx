/**
 * Viewport testing.
 *
 * Resizing the browser window is a crude approximation: the OS enforces a
 * minimum window width, and window size is not viewport size. The previous
 * panel presented "Mobile (iPhone SE) 375 x 667" as though it delivered that
 * viewport, and never restored the user's window afterwards. Both are now
 * stated and handled.
 */

import React, { useState } from 'react';
import { Button, EmptyState } from '../../ui/primitives.jsx';

const DEVICES = [
    { name: 'Mobile, small', hint: 'iPhone SE', width: 375, height: 667 },
    { name: 'Mobile', hint: 'iPhone 13', width: 390, height: 844 },
    { name: 'Tablet, portrait', hint: 'iPad mini', width: 768, height: 1024 },
    { name: 'Tablet, landscape', hint: 'iPad Pro', width: 1024, height: 1366 },
    { name: 'Laptop', hint: '', width: 1440, height: 900 },
];

export default function ViewportPanel({ onResize, onRestore, lastResult, originalSize }) {
    const [pending, setPending] = useState(null);

    const apply = async (device) => {
        setPending(device.name);
        await onResize(device.width, device.height);
        setPending(null);
    };

    return (
        <>
            <div className="as-section as-stack">
                <h2 className="as-h4">Viewport testing</h2>
                <p className="as-muted">
                    Resizes this browser window. Your operating system enforces a minimum window
                    width, so narrow sizes are approximate — for exact device emulation use
                    DevTools device mode.
                </p>
            </div>

            <div className="as-section as-stack">
                {DEVICES.map((device) => (
                    <button
                        key={device.name}
                        type="button"
                        className="as-sim"
                        onClick={() => apply(device)}
                        disabled={pending !== null}
                    >
                        <span>
                            <span className="as-sim-name">{device.name}{device.hint ? ` — ${device.hint}` : ''}</span>
                            <span className="as-sim-desc">{device.width} × {device.height}</span>
                        </span>
                        {pending === device.name ? <span className="as-sim-state">Resizing…</span> : null}
                    </button>
                ))}
            </div>

            {lastResult ? (
                <div className="as-section">
                    <div className={`as-notice ${lastResult.clamped ? 'as-notice-warn' : 'as-notice-success'}`}>
                        {lastResult.clamped ? (
                            <>
                                <strong>Size was clamped.</strong>
                                <p style={{ marginTop: 4 }}>
                                    You asked for {lastResult.requested.width}px; the window is
                                    {' '}{lastResult.actual.width}px, which is the narrowest your OS allows.
                                    Findings at this width are approximate.
                                </p>
                            </>
                        ) : (
                            <>
                                <strong>Window is {lastResult.actual.width} × {lastResult.actual.height}.</strong>
                                <p style={{ marginTop: 4 }}>Rescan to see findings at this width.</p>
                            </>
                        )}
                    </div>
                </div>
            ) : null}

            {originalSize ? (
                <div className="as-section">
                    <Button onClick={onRestore}>
                        Restore window to {originalSize.width} × {originalSize.height}
                    </Button>
                </div>
            ) : (
                <div className="as-section">
                    <EmptyState title="Nothing to restore yet" icon="⤢">
                        <p className="as-muted">Your original window size is remembered when you first resize.</p>
                    </EmptyState>
                </div>
            )}
        </>
    );
}
