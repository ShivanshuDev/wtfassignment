const pool = require('../db/pool');
const { broadcast } = require('../websocket');

// Fetch all active anomalies (resolved = false)
async function getActiveAnomalies(gymId = null, severity = null) {
  let query = `
    SELECT a.*, g.name as gym_name
    FROM anomalies a
    JOIN gyms g ON a.gym_id = g.id
    WHERE a.resolved = FALSE OR (a.resolved = TRUE AND a.resolved_at >= NOW() - INTERVAL '24 hours')
  `;
  const params = [];
  
  if (gymId) {
    params.push(gymId);
    query += ` AND a.gym_id = $${params.length}`;
  }
  
  if (severity) {
    params.push(severity);
    query += ` AND a.severity = $${params.length}`;
  }
  
  query += ' ORDER BY a.detected_at DESC';
  
  const res = await pool.query(query, params);
  return res.rows;
}

// Dismiss warning-level anomaly manually
async function dismissAnomaly(id) {
  // First, check the anomaly
  const checkQuery = 'SELECT * FROM anomalies WHERE id = $1';
  const checkRes = await pool.query(checkQuery, [id]);
  
  if (checkRes.rows.length === 0) {
    const err = new Error('Anomaly not found');
    err.status = 404;
    throw err;
  }
  
  const anomaly = checkRes.rows[0];
  if (anomaly.severity === 'critical') {
    const err = new Error('Critical anomalies cannot be dismissed');
    err.status = 403;
    throw err;
  }
  
  const updateQuery = `
    UPDATE anomalies 
    SET dismissed = TRUE 
    WHERE id = $1 
    RETURNING *;
  `;
  const updateRes = await pool.query(updateQuery, [id]);
  return updateRes.rows[0];
}

// Create a new anomaly record and broadcast it
async function triggerAnomaly(gymId, type, severity, message) {
  // Check if an active anomaly of this type already exists for the gym
  const existing = await pool.query(
    'SELECT * FROM anomalies WHERE gym_id = $1 AND type = $2 AND resolved = FALSE',
    [gymId, type]
  );
  
  if (existing.rows.length > 0) {
    return existing.rows[0];
  }
  
  const insertQuery = `
    INSERT INTO anomalies (gym_id, type, severity, message, resolved, dismissed, detected_at)
    VALUES ($1, $2, $3, $4, FALSE, FALSE, NOW())
    RETURNING *;
  `;
  const res = await pool.query(insertQuery, [gymId, type, severity, message]);
  const newAnomaly = res.rows[0];
  
  // Get gym name to broadcast
  const gymRes = await pool.query('SELECT name FROM gyms WHERE id = $1', [gymId]);
  const gymName = gymRes.rows[0]?.name || 'Unknown Gym';
  
  // Broadcast WebSocket event
  broadcast({
    type: 'ANOMALY_DETECTED',
    anomaly_id: newAnomaly.id,
    gym_id: gymId,
    gym_name: gymName,
    anomaly_type: type,
    severity: severity,
    message: message
  });
  
  return newAnomaly;
}

// Resolve an active anomaly and broadcast it
async function resolveAnomaly(gymId, type) {
  const existing = await pool.query(
    'SELECT * FROM anomalies WHERE gym_id = $1 AND type = $2 AND resolved = FALSE',
    [gymId, type]
  );
  
  if (existing.rows.length === 0) {
    return null;
  }
  
  const anomaly = existing.rows[0];
  const updateQuery = `
    UPDATE anomalies 
    SET resolved = TRUE, resolved_at = NOW() 
    WHERE id = $1 
    RETURNING *;
  `;
  const res = await pool.query(updateQuery, [anomaly.id]);
  const resolvedAnomaly = res.rows[0];
  
  // Broadcast WebSocket event
  broadcast({
    type: 'ANOMALY_RESOLVED',
    anomaly_id: resolvedAnomaly.id,
    gym_id: gymId,
    resolved_at: resolvedAnomaly.resolved_at
  });
  
  return resolvedAnomaly;
}

// Evaluate anomaly conditions for all active gyms
// This is runs in the background job every 30 seconds
async function runAnomalyChecks() {
  const gymsRes = await pool.query("SELECT id, name, capacity FROM gyms WHERE status = 'active'");
  const gyms = gymsRes.rows;
  
  const now = new Date();
  const currentHour = now.getHours();
  
  for (const gym of gyms) {
    // 1. Check Capacity Breach
    // Current occupancy = count of active checkins
    const occRes = await pool.query(
      'SELECT COUNT(*)::integer as occupancy FROM checkins WHERE gym_id = $1 AND checked_out IS NULL',
      [gym.id]
    );
    const occupancy = occRes.rows[0]?.occupancy || 0;
    const capacityPct = (occupancy / gym.capacity);
    
    if (capacityPct > 0.90) {
      const msg = `Capacity breach: ${occupancy} members checked in (${Math.round(capacityPct * 100)}% of capacity ${gym.capacity})`;
      await triggerAnomaly(gym.id, 'capacity_breach', 'critical', msg);
    } else if (capacityPct < 0.85) {
      await resolveAnomaly(gym.id, 'capacity_breach');
    }
    
    // 2. Check Zero Check-ins
    // Operating hours 6 AM to 10 PM
    if (currentHour >= 6 && currentHour < 22) {
      // Check last checkin time in last 2 hours
      const checkinRes = await pool.query(
        `SELECT MAX(checked_in) as last_ci 
         FROM checkins 
         WHERE gym_id = $1 AND checked_in >= NOW() - INTERVAL '2 hours'`,
        [gym.id]
      );
      
      const lastCheckin = checkinRes.rows[0]?.last_ci;
      if (!lastCheckin) {
        const msg = `Zero check-ins in the last 2 hours during operating hours.`;
        await triggerAnomaly(gym.id, 'zero_checkins', 'warning', msg);
      } else {
        await resolveAnomaly(gym.id, 'zero_checkins');
      }
    } else {
      // Outside operating hours, resolve zero_checkins anomaly if active
      await resolveAnomaly(gym.id, 'zero_checkins');
    }
    
    // 3. Check Revenue Drop
    // Today's revenue vs Last week same day revenue
    const todayRevRes = await pool.query(
      'SELECT COALESCE(SUM(amount), 0.00) as rev FROM payments WHERE gym_id = $1 AND paid_at >= CURRENT_DATE',
      [gym.id]
    );
    const todayRev = parseFloat(todayRevRes.rows[0]?.rev || 0);

    const lastWeekRevRes = await pool.query(
      `SELECT COALESCE(SUM(amount), 0.00) as rev 
       FROM payments 
       WHERE gym_id = $1 
         AND paid_at >= CURRENT_DATE - INTERVAL '7 days' 
         AND paid_at < CURRENT_DATE - INTERVAL '6 days'`,
      [gym.id]
    );
    const lastWeekRev = parseFloat(lastWeekRevRes.rows[0]?.rev || 0);

    if (lastWeekRev > 0) {
      const dropPct = (lastWeekRev - todayRev) / lastWeekRev;
      if (dropPct >= 0.30) {
        const msg = `Revenue drop: Today's revenue of ₹${todayRev.toFixed(2)} is ${Math.round(dropPct * 100)}% lower than last week's same day (₹${lastWeekRev.toFixed(2)})`;
        await triggerAnomaly(gym.id, 'revenue_drop', 'warning', msg);
      } else if (todayRev >= 0.80 * lastWeekRev) {
        // Recovered within 20% (i.e. today is at least 80% of last week)
        await resolveAnomaly(gym.id, 'revenue_drop');
      }
    }
  }
}

module.exports = {
  getActiveAnomalies,
  dismissAnomaly,
  triggerAnomaly,
  resolveAnomaly,
  runAnomalyChecks
};
