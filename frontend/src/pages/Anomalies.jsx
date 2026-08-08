import React from 'react';
import { useAnomalies } from '../hooks/useAnomalies';
import { AlertTriangle, CheckCircle, ShieldAlert, Trash2 } from 'lucide-react';

export default function Anomalies() {
  const { anomalies, dismissAnomaly } = useAnomalies();

  const handleDismiss = (id, name, type) => {
    if (window.confirm(`Are you sure you want to dismiss the ${type.replace('_', ' ')} warning for ${name}?`)) {
      dismissAnomaly(id);
    }
  };

  const getSeverityBadge = (sev) => {
    if (sev === 'critical') {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-950/60 border border-red-900/50 text-red-400">
          <ShieldAlert className="w-3 h-3" />
          Critical
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-950/60 border border-amber-900/50 text-amber-400">
        <AlertTriangle className="w-3 h-3" />
        Warning
      </span>
    );
  };

  const getStatusBadge = (resolved, dismissed) => {
    if (resolved) {
      return (
        <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-slate-900 border border-slate-800 text-slate-400">
          <CheckCircle className="w-3 h-3 text-slate-500" />
          Resolved
        </span>
      );
    }
    if (dismissed) {
      return (
        <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-slate-950 border border-slate-900 text-slate-500">
          Dismissed
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-rose-950/30 border border-rose-900/40 text-red-500 pulsing-dot-red">
        Active
      </span>
    );
  };

  const formatAnomalyType = (type) => {
    return type
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <div className="bg-card border border-slate-800 rounded-lg p-6 shadow-lg">
      <div className="border-b border-slate-800 pb-4 mb-6">
        <h2 className="text-lg font-bold text-primaryText">Anomaly Operations Console</h2>
        <p className="text-xs text-slate-400 mt-1">
          Monitor operational abnormalities across WTF Gym locations. Resolved alerts are automatically archived after 24 hours.
        </p>
      </div>

      <div className="overflow-x-auto">
        {anomalies && anomalies.length > 0 ? (
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase font-semibold text-secondaryText">
                <th className="pb-3 font-semibold">Gym Location</th>
                <th className="pb-3 font-semibold">Anomaly Type</th>
                <th className="pb-3 font-semibold">Details</th>
                <th className="pb-3 font-semibold">Severity</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 font-semibold">Time Logged</th>
                <th className="pb-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850/50 text-xs">
              {anomalies.map((anom) => (
                <tr 
                  key={anom.id} 
                  className={`hover:bg-slate-900/30 transition-colors ${
                    anom.resolved ? 'opacity-65' : ''
                  }`}
                >
                  <td className="py-4 font-semibold text-primaryText">{anom.gym_name}</td>
                  <td className="py-4 font-mono font-medium text-slate-300">
                    {formatAnomalyType(anom.type)}
                  </td>
                  <td className="py-4 text-slate-400 max-w-[250px] truncate" title={anom.message}>
                    {anom.message}
                  </td>
                  <td className="py-4">{getSeverityBadge(anom.severity)}</td>
                  <td className="py-4">{getStatusBadge(anom.resolved, anom.dismissed)}</td>
                  <td className="py-4 text-secondaryText font-mono">
                    {new Date(anom.detected_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })}
                  </td>
                  <td className="py-4 text-right">
                    {anom.severity === 'warning' && !anom.resolved && !anom.dismissed ? (
                      <button
                        onClick={() => handleDismiss(anom.id, anom.gym_name, anom.type)}
                        className="px-2.5 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-850 text-slate-300 hover:text-white rounded text-[11px] font-medium transition-all"
                      >
                        Dismiss
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-600">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="text-center py-16 flex flex-col items-center justify-center text-secondaryText">
            <CheckCircle className="w-12 h-12 text-emerald-500/80 mb-3" />
            <p className="font-semibold text-sm">System Healthy</p>
            <p className="text-xs text-slate-500 mt-1">No anomalies detected across the network.</p>
          </div>
        )}
      </div>
    </div>
  );
}
