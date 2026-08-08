import React, { useState } from 'react';
import { AppContextProvider, useAppContext } from './store/AppContext';
import SummaryBar from './components/SummaryBar';
import SimulatorControls from './components/SimulatorControls';
import Dashboard from './pages/Dashboard';
import Analytics from './pages/Analytics';
import Anomalies from './pages/Anomalies';
import { Activity, Bell, LayoutDashboard, BarChart2, ShieldAlert, X } from 'lucide-react';

function AppContent() {
  const { 
    gyms, 
    activeGymId, 
    setActiveGymId, 
    anomalies, 
    wsConnected, 
    toasts, 
    removeToast 
  } = useAppContext();

  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'analytics', 'anomalies'

  // Count active unresolved anomalies for the red badge
  const activeAnomalyCount = anomalies.filter(a => !a.resolved).length;

  return (
    <div className="min-h-screen bg-background text-primaryText pb-12 font-sans select-none">
      
      {/* Toast Notification Layer */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto p-4 rounded-lg shadow-xl border flex items-start justify-between gap-3 text-xs font-semibold animate-slide-in ${
              t.type === 'error' 
                ? 'bg-red-950/90 border-red-900 text-red-300' 
                : t.type === 'success' 
                  ? 'bg-emerald-950/90 border-emerald-900 text-emerald-300' 
                  : 'bg-slate-900/90 border-slate-800 text-cyan-300'
            }`}
          >
            <div className="flex-1 flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t.message}</span>
            </div>
            <button 
              onClick={() => removeToast(t.id)} 
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Main Top Navigation Header */}
      <header className="bg-card border-b border-slate-850 px-6 py-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 sticky top-0 z-40 shadow-md">
        
        {/* Logo and Live Connection Indicator */}
        <div className="flex items-center gap-3">
          <div className="bg-indigo-650 p-2 rounded-lg text-white">
            <Activity className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-wider uppercase text-primaryText font-sora">WTF LivePulse</h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-500 pulsing-dot-green' : 'bg-red-500 pulsing-dot-red'}`}></span>
              <span className="text-[10px] uppercase font-mono text-secondaryText font-bold tracking-wider">
                {wsConnected ? 'WS CONNECTED' : 'WS DISCONNECTED'}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider transition-all ${
              activeTab === 'dashboard'
                ? 'bg-card text-accent shadow-sm'
                : 'text-secondaryText hover:text-primaryText'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider transition-all ${
              activeTab === 'analytics'
                ? 'bg-card text-accent shadow-sm'
                : 'text-secondaryText hover:text-primaryText'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            Analytics
          </button>
          <button
            onClick={() => setActiveTab('anomalies')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider relative transition-all ${
              activeTab === 'anomalies'
                ? 'bg-card text-accent shadow-sm'
                : 'text-secondaryText hover:text-primaryText'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            Anomalies
            {activeAnomalyCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 border border-card text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {activeAnomalyCount}
              </span>
            )}
          </button>
        </nav>

        {/* Gym Selection Dropdown */}
        <div className="flex items-center gap-3">
          <label className="text-xs uppercase font-bold text-secondaryText tracking-wider hidden md:inline">Select Gym:</label>
          <select
            value={activeGymId || ''}
            onChange={(e) => setActiveGymId(e.target.value)}
            className="bg-slate-900 border border-slate-800 text-xs font-semibold rounded px-3 py-2 text-primaryText hover:border-slate-700 focus:outline-none focus:border-accent transition-all cursor-pointer max-w-[200px]"
          >
            <option value="" disabled>Loading Gyms...</option>
            {gyms.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.city})
              </option>
            ))}
          </select>
        </div>

      </header>

      {/* Main Body Layout */}
      <main className="max-w-[1400px] mx-auto px-6 mt-6">
        
        {/* Core Stats Overview */}
        <SummaryBar />

        {/* Live Simulator Panel */}
        <SimulatorControls />

        {/* Page Switcher */}
        <div className="transition-all duration-300">
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'analytics' && <Analytics />}
          {activeTab === 'anomalies' && <Anomalies />}
        </div>

      </main>

    </div>
  );
}

export default function App() {
  return (
    <AppContextProvider>
      <AppContent />
    </AppContextProvider>
  );
}
