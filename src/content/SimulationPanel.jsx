import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

const SimulationPanel = ({ activeSimulation, onToggleSimulation }) => {
    const simulations = [
        { id: 'protanopia', name: 'Protanopia', description: 'Red-blindness (no red cones)', type: 'color-blindness' },
        { id: 'deuteranopia', name: 'Deuteranopia', description: 'Green-blindness (no green cones)', type: 'color-blindness' },
        { id: 'tritanopia', name: 'Tritanopia', description: 'Blue-blindness (no blue cones)', type: 'color-blindness' },
        { id: 'achromatopsia', name: 'Achromatopsia', description: 'Total color blindness (monochromacy)', type: 'color-blindness' },
        { id: 'blur', name: 'Blurred Vision', description: 'Simulates low visual acuity', type: 'vision-loss' },
    ];

    return (
        <div className="p-5 space-y-6">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <Eye size={16} className="text-slate-500" />
                    Vision Simulator
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                    Simulate how users with different visual impairments see your site.
                </p>

                <div className="space-y-2">
                    {simulations.map((sim) => (
                        <button
                            key={sim.id}
                            onClick={() => onToggleSimulation(sim.id)}
                            className={`w-full flex items-center justify-between p-3 rounded-lg border transition-all ${activeSimulation === sim.id
                                    ? 'bg-blue-50 border-blue-300 shadow-sm'
                                    : 'bg-white border-slate-200 hover:border-blue-200 hover:bg-slate-50'
                                }`}
                        >
                            <div className="flex flex-col items-start">
                                <span className={`text-sm font-bold ${activeSimulation === sim.id ? 'text-blue-700' : 'text-slate-700'}`}>
                                    {sim.name}
                                </span>
                                <span className="text-[10px] text-slate-500">{sim.description}</span>
                            </div>
                            {activeSimulation === sim.id && (
                                <Eye size={18} className="text-blue-600" />
                            )}
                        </button>
                    ))}

                    {activeSimulation && (
                        <button
                            onClick={() => onToggleSimulation(null)}
                            className="w-full mt-4 p-2 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-300 transition-colors flex items-center justify-center gap-2"
                        >
                            <EyeOff size={14} />
                            Reset View
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SimulationPanel;
