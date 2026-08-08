const pool = require('../db/pool');

async function getGymsSummary() {
  const query = `
    SELECT 
      g.id, 
      g.name, 
      g.city, 
      g.capacity, 
      g.status,
      COALESCE(c.occupancy, 0)::integer as current_occupancy,
      COALESCE(p.revenue, 0.00)::numeric as today_revenue
    FROM gyms g
    LEFT JOIN (
      SELECT gym_id, COUNT(*) as occupancy 
      FROM checkins 
      WHERE checked_out IS NULL 
      GROUP BY gym_id
    ) c ON g.id = c.gym_id
    LEFT JOIN (
      SELECT gym_id, SUM(amount) as revenue 
      FROM payments 
      WHERE paid_at >= CURRENT_DATE 
      GROUP BY gym_id
    ) p ON g.id = p.gym_id
    ORDER BY g.name ASC;
  `;
  const result = await pool.query(query);
  return result.rows;
}

async function getGymLiveSnapshot(gymId) {
  // 1. Get current occupancy count
  const occupancyQuery = `
    SELECT COUNT(*)::integer as occupancy 
    FROM checkins 
    WHERE gym_id = $1 AND checked_out IS NULL;
  `;
  const occupancyRes = await pool.query(occupancyQuery, [gymId]);
  const occupancy = occupancyRes.rows[0]?.occupancy || 0;

  // 2. Get today's revenue
  const revenueQuery = `
    SELECT COALESCE(SUM(amount), 0.00)::numeric as revenue 
    FROM payments 
    WHERE gym_id = $1 AND paid_at >= CURRENT_DATE;
  `;
  const revenueRes = await pool.query(revenueQuery, [gymId]);
  const revenueToday = revenueRes.rows[0]?.revenue || 0;

  // 3. Get recent events for this gym (check-ins, check-outs, payments)
  const eventsQuery = `
    (
      SELECT 'check-in' as event_type, m.name as member_name, c.checked_in as timestamp
      FROM checkins c
      JOIN members m ON c.member_id = m.id
      WHERE c.gym_id = $1
      ORDER BY c.checked_in DESC
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'check-out' as event_type, m.name as member_name, c.checked_out as timestamp
      FROM checkins c
      JOIN members m ON c.member_id = m.id
      WHERE c.gym_id = $1 AND c.checked_out IS NOT NULL
      ORDER BY c.checked_out DESC
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'payment' as event_type, m.name as member_name, p.paid_at as timestamp
      FROM payments p
      JOIN members m ON p.member_id = m.id
      WHERE p.gym_id = $1
      ORDER BY p.paid_at DESC
      LIMIT 10
    )
    ORDER BY timestamp DESC
    LIMIT 20;
  `;
  const eventsRes = await pool.query(eventsQuery, [gymId]);

  // 4. Get active anomalies for this gym
  const anomaliesQuery = `
    SELECT id, gym_id, type, severity, message, detected_at, resolved, dismissed
    FROM anomalies 
    WHERE gym_id = $1 AND resolved = FALSE
    ORDER BY detected_at DESC;
  `;
  const anomaliesRes = await pool.query(anomaliesQuery, [gymId]);

  return {
    occupancy,
    revenueToday,
    recentEvents: eventsRes.rows,
    activeAnomalies: anomaliesRes.rows
  };
}

async function getGymAnalytics(gymId, dateRange = '30d') {
  // Calculate cutoff date
  const now = new Date();
  let cutoffDate = new Date();
  if (dateRange === '7d') {
    cutoffDate.setDate(now.getDate() - 7);
  } else if (dateRange === '90d') {
    cutoffDate.setDate(now.getDate() - 90);
  } else {
    // 30d default
    cutoffDate.setDate(now.getDate() - 30);
  }

  // 1. Peak hours heatmap (Q4 - reads from materialized view)
  const heatmapQuery = `
    SELECT day_of_week, hour_of_day, checkin_count 
    FROM gym_hourly_stats 
    WHERE gym_id = $1;
  `;
  const heatmapRes = await pool.query(heatmapQuery, [gymId]);

  // 2. Revenue by plan type (monthly, quarterly, annual)
  const planRevQuery = `
    SELECT plan_type, SUM(amount)::numeric as revenue
    FROM payments
    WHERE gym_id = $1 AND paid_at >= $2
    GROUP BY plan_type;
  `;
  const planRevRes = await pool.query(planRevQuery, [gymId, cutoffDate]);

  // 3. Churn risk members (Q3 - uses idx_members_churn_risk)
  // Active members who haven't checked in for 45+ days
  const churnQuery = `
    SELECT 
      id, 
      name, 
      last_checkin_at,
      CASE 
        WHEN last_checkin_at < NOW() - INTERVAL '60 days' THEN 'Critical'
        ELSE 'High'
      END as risk_level
    FROM members
    WHERE gym_id = $1 
      AND status = 'active' 
      AND last_checkin_at < NOW() - INTERVAL '45 days'
    ORDER BY last_checkin_at DESC;
  `;
  const churnRes = await pool.query(churnQuery, [gymId]);

  // 4. New vs Renewal Ratio (donut chart)
  const ratioQuery = `
    SELECT payment_type, COUNT(*)::integer as count
    FROM payments
    WHERE gym_id = $1 AND paid_at >= $2
    GROUP BY payment_type;
  `;
  const ratioRes = await pool.query(ratioQuery, [gymId, cutoffDate]);

  return {
    heatmap: heatmapRes.rows,
    revenueByPlan: planRevRes.rows,
    churnRiskMembers: churnRes.rows,
    newVsRenewal: ratioRes.rows
  };
}

async function getCrossGymRevenue() {
  const query = `
    SELECT 
      g.id as gym_id, 
      g.name as gym_name, 
      COALESCE(SUM(p.amount), 0.00)::numeric as total_revenue,
      RANK() OVER (ORDER BY COALESCE(SUM(p.amount), 0.00) DESC)::integer as rank
    FROM gyms g
    LEFT JOIN payments p ON g.id = p.gym_id AND p.paid_at >= NOW() - INTERVAL '30 days'
    GROUP BY g.id, g.name
    ORDER BY total_revenue DESC;
  `;
  const result = await pool.query(query);
  return result.rows;
}

module.exports = {
  getGymsSummary,
  getGymLiveSnapshot,
  getGymAnalytics,
  getCrossGymRevenue,
};
