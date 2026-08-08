import React, { useEffect, useRef } from 'react';
import { useGymData } from '../hooks/useGymData';
import { useWebSocket } from '../hooks/useWebSocket';
import { Users, CreditCard, Activity, ArrowRight, ArrowLeft, DollarSign } from 'lucide-react';

// Custom lightweight hook/component for count-up animation
function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 0 }) {
  const [displayValue, setDisplayValue] = React.useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    const start = prevValueRef.current;
    const end = value;
    if (start === end) return;

    const duration = 400; // ms
    const startTime = performance.now();

    function run(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const current = start + (end - start) * progress;
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(run);
      } else {
        setDisplayValue(end);
        prevValueRef.current = end;
      }
    }

    requestAnimationFrame(run);
  }, [value]);

  const formatted = decimals > 0 
    ? displayValue.toFixed(decimals) 
    : Math.round(displayValue).toLocaleString();

  return <span>{prefix}{formatted}{suffix}</span>;
}

export default function Dashboard() {
  const { selectedGym, liveData, isLoading } = useGymData();
  const { recentEvents } = useWebSocket();

  // Color threshold coding
  const getCapacityColor = (pct) => {
    if (pct < 60) return 'text-emerald-400 border-emerald-950 bg-emerald-950/20';
    if (pct <= 85) return 'text-yellow-400 border-yellow-950 bg-yellow-950/20';
    return 'text-red-500 border-red-950 bg-red-950/20';
  };

  const getCapacityBarColor = (pct) => {
    if (pct < 60) return 'bg-emerald-500';
    if (pct <= 85) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  if (isLoading || !selectedGym) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="skeleton h-48 rounded-lg"></div>
          <div className="skeleton h-48 rounded-lg"></div>
        </div>
        <div className="skeleton h-[500px] rounded-lg"></div>
      </div>
    );
  }

  // Fallback to gyms array variables if live WS data isn't initialized yet
  const occupancy = liveData?.occupancy ?? selectedGym.current_occupancy ?? 0;
  const capacity = selectedGym.capacity || 100;
  const capacityPct = Math.min(Math.round((occupancy / capacity) * 100), 100);
  const revenueToday = parseFloat(liveData?.revenueToday ?? selectedGym.today_revenue ?? 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Live Widgets */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* KPI: Live Occupancy Counter */}
        <div className={`border rounded-lg p-6 shadow-lg transition-all duration-500 ${getCapacityColor(capacityPct)}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-secondaryText font-semibold tracking-wider text-xs uppercase">Selected Gym</h4>
              <h2 className="text-sm font-bold text-primaryText mt-0.5">{selectedGym.name}</h2>
            </div>
            <div className="p-2 border border-slate-800 bg-slate-900/60 rounded text-slate-400">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="flex items-baseline gap-4 mt-2">
            <h1 className="text-5xl lg:text-6xl font-extrabold font-mono tracking-tight">
              <AnimatedNumber value={occupancy} />
            </h1>
            <div className="text-left">
              <span className="text-sm text-secondaryText block">/ {capacity} capacity</span>
              <span className="text-xl font-bold font-mono block">
                <AnimatedNumber value={capacityPct} suffix="%" />
              </span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-900 border border-slate-800/80 rounded-full h-3 mt-6 overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${getCapacityBarColor(capacityPct)}`}
              style={{ width: `${capacityPct}%` }}
            ></div>
          </div>
        </div>

        {/* KPI: Today's Revenue */}
        <div className="bg-card border border-slate-800 rounded-lg p-6 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-secondaryText font-semibold tracking-wider text-xs uppercase">Today's Revenue</h4>
              <p className="text-xs text-slate-400 mt-0.5">Real-time payments received today</p>
            </div>
            <div className="p-2 border border-slate-800 bg-slate-900/60 rounded text-accent">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-4">
            <h1 className="text-4xl lg:text-5xl font-extrabold font-mono text-accent">
              <AnimatedNumber value={revenueToday} prefix="₹" decimals={2} />
            </h1>
            <p className="text-xs text-slate-500 mt-2">
              Includes auto-renewals, upfront plans, and daily entries.
            </p>
          </div>
        </div>

        {/* Recent Gym-Specific Events Log */}
        <div className="bg-card border border-slate-800 rounded-lg p-6 shadow-lg">
          <h4 className="text-sm font-semibold tracking-wider uppercase text-secondaryText mb-4">Gym Activity Logs ({selectedGym.name})</h4>
          <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
            {liveData?.recentEvents && liveData.recentEvents.length > 0 ? (
              liveData.recentEvents.map((evt, idx) => (
                <div key={idx} className="flex items-center justify-between p-2.5 bg-slate-900/50 border border-slate-850 rounded text-xs">
                  <div className="flex items-center gap-3">
                    <span className={`p-1.5 rounded ${
                      evt.event_type === 'check-in' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/50' :
                      evt.event_type === 'check-out' ? 'bg-amber-950/40 text-amber-400 border border-amber-900/50' :
                      'bg-cyan-950/40 text-accent border border-cyan-900/50'
                    }`}>
                      {evt.event_type === 'check-in' && <ArrowRight className="w-3.5 h-3.5" />}
                      {evt.event_type === 'check-out' && <ArrowLeft className="w-3.5 h-3.5" />}
                      {evt.event_type === 'payment' && <CreditCard className="w-3.5 h-3.5" />}
                    </span>
                    <div>
                      <span className="font-semibold text-primaryText block">{evt.member_name}</span>
                      <span className="text-[10px] text-secondaryText uppercase font-semibold">{evt.event_type}</span>
                    </div>
                  </div>
                  <span className="text-secondaryText font-mono">
                    {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-center text-secondaryText py-6 text-xs">No recent events recorded for this gym.</p>
            )}
          </div>
        </div>
      </div>

      {/* Global Activity Feed (last 20 events) */}
      <div className="bg-card border border-slate-800 rounded-lg p-6 shadow-lg flex flex-col h-[580px]">
        <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3">
          <Activity className="w-4 h-4 text-accent pulsing-dot-green" />
          <h4 className="text-sm font-semibold tracking-wider uppercase text-primaryText">Global Network Feed</h4>
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {recentEvents && recentEvents.length > 0 ? (
            recentEvents.map((evt, idx) => (
              <div key={idx} className="p-3 bg-slate-900/40 hover:bg-slate-900/80 border border-slate-850 rounded transition-all duration-200">
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${
                    evt.type === 'CHECKIN_EVENT' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' :
                    evt.type === 'CHECKOUT_EVENT' ? 'bg-amber-950 text-amber-400 border border-amber-900' :
                    'bg-cyan-950 text-accent border border-cyan-900'
                  }`}>
                    {evt.type === 'CHECKIN_EVENT' && 'IN'}
                    {evt.type === 'CHECKOUT_EVENT' && 'OUT'}
                    {evt.type === 'PAYMENT_EVENT' && 'PAY'}
                  </span>
                  <span className="text-[10px] text-secondaryText font-mono">
                    {new Date(evt.timestamp || new Date()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
                
                <p className="text-xs text-primaryText font-medium">{evt.member_name}</p>
                
                <div className="flex items-center justify-between mt-2 text-[10px] text-slate-500 font-medium">
                  <span>
                    {evt.type === 'PAYMENT_EVENT' 
                      ? `Paid ₹${evt.amount} (${evt.plan_type})` 
                      : `Occupancy: ${evt.current_occupancy} (${evt.capacity_pct}%)`}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center text-secondaryText py-12">
              <Activity className="w-8 h-8 text-slate-700 mb-2" />
              <p className="text-xs">Listening for network transactions...</p>
              <p className="text-[10px] text-slate-600 mt-1">Start simulation to stream events.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
