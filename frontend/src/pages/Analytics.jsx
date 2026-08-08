import React, { useEffect, useState } from 'react';
import { useGymData } from '../hooks/useGymData';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';
import { AlertCircle, Calendar, Users, DollarSign, PieChart as PieIcon, BarChart2 } from 'lucide-react';

export default function Analytics() {
  const { selectedGym, analyticsData, isLoadingAnalytics, dateRange, setDateRange } = useGymData();
  const [crossGymRevenue, setCrossGymRevenue] = useState([]);
  const [isLoadingCrossGym, setIsLoadingCrossGym] = useState(false);

  // Fetch cross-gym revenue comparison
  useEffect(() => {
    const fetchCrossGym = async () => {
      setIsLoadingCrossGym(true);
      try {
        const res = await fetch('/api/analytics/cross-gym');
        const data = await res.json();
        setCrossGymRevenue(data);
      } catch (err) {
        console.error('Error fetching cross gym revenue:', err);
      } finally {
        setIsLoadingCrossGym(false);
      }
    };
    fetchCrossGym();
  }, []);

  if (isLoadingAnalytics || !selectedGym || !analyticsData) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-12 rounded-lg"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="skeleton h-80 rounded-lg"></div>
          <div className="skeleton h-80 rounded-lg"></div>
        </div>
        <div className="skeleton h-96 rounded-lg"></div>
      </div>
    );
  }

  const { heatmap, revenueByPlan, churnRiskMembers, newVsRenewal } = analyticsData;

  // 1. Process Heatmap Data (7 Days x 24 Hours)
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const hours = Array.from({ length: 17 }, (_, i) => i + 6); // Show operating hours: 6 AM to 10 PM (17 hours)

  // Map database heatmap records into a 2D map
  const heatmapGrid = Array.from({ length: 7 }, () => Array(24).fill(0));
  let maxCount = 0;
  heatmap.forEach((item) => {
    const dow = item.day_of_week;
    const hour = item.hour_of_day;
    const count = parseInt(item.checkin_count, 10);
    if (dow >= 0 && dow < 7 && hour >= 0 && hour < 24) {
      heatmapGrid[dow][hour] = count;
      if (count > maxCount) maxCount = count;
    }
  });

  // Heatmap block shading color helper
  const getShadeClass = (count) => {
    if (count === 0) return 'bg-slate-900 text-slate-700';
    if (!maxCount) return 'bg-slate-900';
    const intensity = count / maxCount;
    if (intensity < 0.2) return 'bg-cyan-950 text-cyan-400 border border-cyan-900/30';
    if (intensity < 0.5) return 'bg-cyan-900 text-cyan-300 border border-cyan-850';
    if (intensity < 0.8) return 'bg-cyan-700 text-slate-900 font-bold';
    return 'bg-accent text-slate-900 font-extrabold'; // Peak accent color
  };

  // 2. Process Revenue Breakdown Data for Chart
  const planChartData = ['monthly', 'quarterly', 'annual'].map((plan) => {
    const record = revenueByPlan.find((r) => r.plan_type === plan);
    return {
      name: plan.toUpperCase(),
      revenue: record ? parseFloat(record.revenue) : 0
    };
  });

  // 3. Process New vs Renewal Ratio
  const ratioColors = ['#00F2FE', '#818CF8']; // Accent and light indigo
  const ratioData = ['new', 'renewal'].map((type) => {
    const record = newVsRenewal.find((r) => r.payment_type === type);
    return {
      name: type.toUpperCase(),
      value: record ? parseInt(record.count, 10) : 0
    };
  });
  const totalSubscribers = ratioData.reduce((sum, d) => sum + d.value, 0);

  // 4. Cross Gym Chart data
  const crossGymChartData = crossGymRevenue.map((item) => ({
    name: item.gym_name.replace('WTF Gym ', ''),
    revenue: parseFloat(item.total_revenue)
  }));

  return (
    <div className="space-y-6">
      {/* Filtering Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-slate-800 p-4 rounded-lg shadow-lg">
        <div>
          <h2 className="text-lg font-bold text-primaryText">Operations Analytics</h2>
          <p className="text-xs text-slate-400">Viewing statistics for {selectedGym.name}</p>
        </div>
        
        {/* Date Filter selector */}
        <div className="flex items-center gap-1.5 self-start">
          {['7d', '30d', '90d'].map((range) => (
            <button
              key={range}
              onClick={() => setDateRange(range)}
              className={`px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-wider border transition-all ${
                dateRange === range
                  ? 'bg-accent border-accent text-slate-950 font-bold shadow-md'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Revenue by Plan Type (Bar Chart) */}
        <div className="bg-card border border-slate-800 rounded-lg p-5 shadow-lg flex flex-col h-80">
          <div className="flex items-center gap-2 mb-4">
            <BarChart2 className="w-4 h-4 text-accent" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-secondaryText">Revenue by Plan Type</h4>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planChartData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} />
                <YAxis 
                  stroke="#64748B" 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => `₹${(val / 1000)}k`} 
                />
                <Tooltip 
                  cursor={{ fill: '#1A1A2E' }}
                  contentStyle={{ backgroundColor: '#0D0D1A', borderColor: '#1E293B', borderRadius: '6px' }}
                  labelStyle={{ color: '#E2E8F0', fontWeight: 'bold' }}
                  formatter={(val) => [`₹${val.toLocaleString()}`, 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#00F2FE" radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* New Joiners vs Renewals (Donut Chart) */}
        <div className="bg-card border border-slate-800 rounded-lg p-5 shadow-lg flex flex-col h-80">
          <div className="flex items-center gap-2 mb-4">
            <PieIcon className="w-4 h-4 text-indigo-400" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-secondaryText">Sales Distribution Ratio</h4>
          </div>
          <div className="flex-1 flex items-center justify-between min-h-0">
            <div className="w-[50%] h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ratioData.filter(d => d.value > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {ratioData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={ratioColors[index % ratioColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0D0D1A', borderColor: '#1E293B', borderRadius: '6px' }}
                    itemStyle={{ color: '#E2E8F0' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="w-[45%] space-y-3 pr-4">
              <div className="border-b border-slate-850 pb-2 mb-2">
                <span className="text-[10px] text-slate-500 block">Total Signups</span>
                <span className="text-xl font-bold font-mono">{totalSubscribers}</span>
              </div>
              {ratioData.map((d, idx) => {
                const pct = totalSubscribers > 0 ? Math.round((d.value / totalSubscribers) * 100) : 0;
                return (
                  <div key={d.name} className="flex items-start gap-2">
                    <div 
                      className="w-3 h-3 rounded mt-0.5 shrink-0" 
                      style={{ backgroundColor: ratioColors[idx] }}
                    ></div>
                    <div>
                      <span className="text-xs font-semibold block text-primaryText">{d.name}</span>
                      <span className="text-[10px] text-secondaryText font-mono">{d.value} members ({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Heatmap Section */}
      <div className="bg-card border border-slate-800 rounded-lg p-5 shadow-lg">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-accent" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-secondaryText">7-Day Peak Hours Heatmap (Last 7 Days)</h4>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-semibold text-secondaryText">
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 bg-slate-900 border border-slate-800 rounded-sm"></div>
              <span>Low</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 bg-cyan-900 border border-cyan-850 rounded-sm"></div>
              <span>Mid</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 bg-accent rounded-sm"></div>
              <span>Peak</span>
            </div>
          </div>
        </div>

        {/* Heatmap Grid */}
        <div className="overflow-x-auto">
          <div className="min-w-[800px] select-none pb-2">
            {/* Hour Labels */}
            <div className="grid grid-cols-[80px_repeat(17,_1fr)] gap-1 text-center mb-1.5">
              <div></div>
              {hours.map((hr) => (
                <div key={hr} className="text-[10px] font-mono text-secondaryText font-semibold">
                  {hr > 12 ? `${hr - 12} PM` : hr === 12 ? '12 PM' : `${hr} AM`}
                </div>
              ))}
            </div>

            {/* Days Grid Rows */}
            <div className="space-y-1">
              {daysOfWeek.map((day, dIdx) => (
                <div key={day} className="grid grid-cols-[80px_repeat(17,_1fr)] gap-1 items-center">
                  <div className="text-xs font-semibold text-primaryText pr-2 text-right">
                    {day}
                  </div>
                  {hours.map((hr) => {
                    const count = heatmapGrid[dIdx][hr];
                    return (
                      <div
                        key={hr}
                        title={`${day} at ${hr > 12 ? hr - 12 + ' PM' : hr + ' AM'}: ${count} check-ins`}
                        className={`h-7 rounded flex items-center justify-center text-[10px] font-mono transition-all duration-200 ${getShadeClass(count)}`}
                      >
                        {count > 0 ? count : ''}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Churn Risk and Cross Gym Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Churn Risk Panel */}
        <div className="bg-card border border-slate-800 rounded-lg p-5 shadow-lg flex flex-col h-96">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-850 pb-3">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-secondaryText">Member Churn Risks</h4>
              <p className="text-[10px] text-slate-500 font-medium">Active members inactive for 45+ days</p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto pr-1">
            {churnRiskMembers && churnRiskMembers.length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase font-semibold text-secondaryText">
                    <th className="pb-2 font-semibold">Member</th>
                    <th className="pb-2 font-semibold">Last Visited</th>
                    <th className="pb-2 font-semibold text-right">Risk Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850/50 text-xs">
                  {churnRiskMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-900/40">
                      <td className="py-2 text-primaryText font-medium">{member.name}</td>
                      <td className="py-2 text-slate-400 font-mono">
                        {member.last_checkin_at 
                          ? new Date(member.last_checkin_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                          : 'Never'}
                      </td>
                      <td className="py-2 text-right">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                          member.risk_level === 'Critical' 
                            ? 'bg-red-950/40 border-red-900/50 text-red-400' 
                            : 'bg-yellow-950/40 border-yellow-900/50 text-yellow-400'
                        }`}>
                          {member.risk_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center text-slate-500">
                <Users className="w-8 h-8 text-slate-700 mb-2" />
                <p className="text-xs">No active churn risks found!</p>
                <p className="text-[10px] text-slate-600 mt-0.5">All active members visited in the last 45 days.</p>
              </div>
            )}
          </div>
        </div>

        {/* Cross Gym Revenue Comparison */}
        <div className="bg-card border border-slate-800 rounded-lg p-5 shadow-lg flex flex-col h-96">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-850 pb-3">
            <DollarSign className="w-4 h-4 text-green-400" />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-secondaryText">Cross-Gym Comparisons</h4>
              <p className="text-[10px] text-slate-500 font-medium">Rankings by total revenue in last 30 days</p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto pr-1">
            {isLoadingCrossGym ? (
              <div className="skeleton h-full w-full rounded"></div>
            ) : crossGymRevenue && crossGymRevenue.length > 0 ? (
              <div className="space-y-3">
                {crossGymRevenue.map((gym, idx) => {
                  const maxRevenue = parseFloat(crossGymRevenue[0]?.total_revenue || 1);
                  const revenueVal = parseFloat(gym.total_revenue);
                  const widthPct = maxRevenue > 0 ? (revenueVal / maxRevenue) * 100 : 0;
                  
                  return (
                    <div key={gym.gym_id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-primaryText">
                          {gym.rank}. {gym.gym_name}
                        </span>
                        <span className="font-mono text-accent">
                          ₹{revenueVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div className="w-full bg-slate-900 border border-slate-800/80 rounded-full h-2 overflow-hidden">
                        <div 
                          className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-center text-secondaryText py-12">No comparisons available.</p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
