import React from 'react';
import { useAppContext } from '../store/AppContext';
import { Play, Pause, RotateCcw } from 'lucide-react';

export default function SimulatorControls() {
  const { simulatorStatus, controlSimulator } = useAppContext();

  const handleStart = (speed) => {
    controlSimulator('start', speed);
  };

  const handlePause = () => {
    controlSimulator('stop');
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset the simulation? This will clear active check-ins and resolve all anomalies.')) {
      controlSimulator('reset');
    }
  };

  const isRunning = simulatorStatus.status === 'running';

  return (
    <div className="bg-card border border-slate-800 rounded-lg p-4 shadow-lg mb-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold tracking-wider uppercase text-secondaryText">Simulation Control Engine</h4>
          <p className="text-xs text-slate-400 mt-1">
            Simulate real-time biometric and transaction streams. Status:{' '}
            <span className={`font-semibold ${isRunning ? 'text-green-400' : 'text-yellow-400'}`}>
              {simulatorStatus.status.toUpperCase()}
            </span>
            {isRunning && ` (${simulatorStatus.speed}x speed)`}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Pause Button */}
          {isRunning ? (
            <button
              onClick={handlePause}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-600 hover:bg-yellow-500 active:bg-yellow-700 text-white rounded text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause
            </button>
          ) : (
            <>
              {/* Start Multipliers */}
              <button
                onClick={() => handleStart(1)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white rounded text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Start 1x
              </button>
              <button
                onClick={() => handleStart(5)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white rounded text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Start 5x
              </button>
              <button
                onClick={() => handleStart(10)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white rounded text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Start 10x
              </button>
            </>
          )}

          {/* Reset Button */}
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/50 text-rose-400 border border-rose-900/50 rounded text-xs font-semibold uppercase tracking-wider transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>
      </div>
    </div>
  );
}
