import React from 'react';
import { useAppContext } from '../store/AppContext';
import { Users, DollarSign, AlertTriangle } from 'lucide-react';

export default function SummaryBar() {
  const { gyms, anomalies } = useAppContext();

  // Aggregate stats across all gyms
  const totalCheckedIn = gyms.reduce((sum, g) => sum + (g.current_occupancy || 0), 0);
  const totalRevenue = gyms.reduce((sum, g) => sum + parseFloat(g.today_revenue || 0), 0);
  const activeAnomaliesCount = anomalies.filter(a => !a.resolved).length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      {/* Total Checked In */}
      <div className="bg-card border border-slate-800 rounded-lg p-4 flex items-center justify-between shadow-lg">
        <div>
          <p className="text-secondaryText text-xs font-semibold uppercase tracking-wider">Total Active</p>
          <h3 className="text-3xl font-bold font-mono text-primaryText mt-1 transition-all duration-300">
            {totalCheckedIn.toLocaleString()}
          </h3>
        </div>
        <div className="p-3 bg-emerald-950/40 border border-emerald-900/50 rounded-lg text-emerald-400">
          <Users className="w-6 h-6" />
        </div>
      </div>

      {/* Total Today Revenue */}
      <div className="bg-card border border-slate-800 rounded-lg p-4 flex items-center justify-between shadow-lg">
        <div>
          <p className="text-secondaryText text-xs font-semibold uppercase tracking-wider">Total Revenue (Today)</p>
          <h3 className="text-3xl font-bold font-mono text-accent mt-1 transition-all duration-300">
            ₹{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
        </div>
        <div className="p-3 bg-cyan-950/40 border border-cyan-900/50 rounded-lg text-accent">
          <DollarSign className="w-6 h-6" />
        </div>
      </div>

      {/* Active Anomalies */}
      <div className="bg-card border border-slate-800 rounded-lg p-4 flex items-center justify-between shadow-lg">
        <div>
          <p className="text-secondaryText text-xs font-semibold uppercase tracking-wider">Active Anomalies</p>
          <h3 className={`text-3xl font-bold font-mono mt-1 transition-all duration-300 ${activeAnomaliesCount > 0 ? 'text-red-500' : 'text-slate-400'}`}>
            {activeAnomaliesCount}
          </h3>
        </div>
        <div className={`p-3 border rounded-lg ${activeAnomaliesCount > 0 ? 'bg-red-950/40 border-red-900/50 text-red-500' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
          <AlertTriangle className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
