/**
 * Vision simulation.
 *
 * The filter is applied to <body> rather than <html>, because the extension's
 * own root now sits outside <body> — previously the colour-blindness filters
 * and the blur were applied to documentElement, which contains the panel, so
 * the tool's own UI was recoloured and blurred exactly when it needed reading.
 */

import React from 'react';
import { Button } from '../../ui/primitives.jsx';

export const SIMULATIONS = [
    { id: 'protanopia', name: 'Protanopia', description: 'Red-blind — about 1% of men', group: 'Colour vision' },
    { id: 'deuteranopia', name: 'Deuteranopia', description: 'Green-blind — the most common form', group: 'Colour vision' },
    { id: 'tritanopia', name: 'Tritanopia', description: 'Blue-blind — rare', group: 'Colour vision' },
    { id: 'achromatopsia', name: 'Achromatopsia', description: 'No colour perception at all', group: 'Colour vision' },
    { id: 'blur', name: 'Low visual acuity', description: 'Approximates uncorrected blur', group: 'Acuity' },
    { id: 'cataract', name: 'Cataract', description: 'Blur with reduced contrast', group: 'Acuity' },
];

export default function SimulationPanel({ active, onToggle }) {
    const groups = [...new Set(SIMULATIONS.map((s) => s.group))];

    return (
        <>
            <div className="as-section as-stack">
                <h2 className="as-h4">Vision simulation</h2>
                <p className="as-muted">
                    Applies a filter to the page so you can see what a colour or contrast choice
                    costs. This is an approximation, not a substitute for testing with real users.
                </p>
                {active ? (
                    <div className="as-notice as-notice-warn">
                        <strong>Simulation is on.</strong>
                        <p style={{ marginTop: 4 }}>The page is filtered. This panel is not.</p>
                    </div>
                ) : null}
            </div>

            {groups.map((group) => (
                <div key={group} className="as-section as-stack">
                    <h3 className="as-h4">{group}</h3>
                    <div className="as-sim-list">
                        {SIMULATIONS.filter((s) => s.group === group).map((sim) => {
                            const on = active === sim.id;
                            return (
                                <button
                                    key={sim.id}
                                    type="button"
                                    className="as-sim"
                                    aria-pressed={on}
                                    onClick={() => onToggle(on ? null : sim.id)}
                                >
                                    <span>
                                        <span className="as-sim-name">{sim.name}</span>
                                        <span className="as-sim-desc">{sim.description}</span>
                                    </span>
                                    {on ? <span className="as-sim-state">On</span> : null}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}

            {active ? (
                <div className="as-section">
                    <Button tone="primary" onClick={() => onToggle(null)}>Turn simulation off</Button>
                </div>
            ) : null}
        </>
    );
}
