const pool = require('../db/pool');
const { broadcast } = require('../websocket');

let simulatorInterval = null;
let isRunning = false;
let currentSpeed = 1;

// Helper to get check-in probability based on current hour
function getCheckinProbability() {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 9) {
    return 0.80; // Morning peak
  } else if (hour >= 17 && hour < 20) {
    return 0.80; // Evening peak
  } else if (hour >= 9 && hour < 17) {
    return 0.30; // Midday
  } else if (hour >= 20 && hour < 22) {
    return 0.20; // Night
  } else {
    return 0.05; // Overnight
  }
}

// Generate a simulation tick
async function simulateTick() {
  try {
    // 1. Get all gyms to pick a random one
    const gymsRes = await pool.query('SELECT id, name, capacity FROM gyms WHERE status = \'active\'');
    if (gymsRes.rows.length === 0) return;
    
    const gym = gymsRes.rows[Math.floor(Math.random() * gymsRes.rows.length)];
    
    // 2. Decide event type
    const roll = Math.random();
    const checkinProb = getCheckinProbability();
    
    if (roll < checkinProb) {
      // TRIGGER A CHECK-IN
      // Find a member of this gym who is currently NOT checked in
      const memberRes = await pool.query(`
        SELECT m.id, m.name, m.plan_type
        FROM members m
        WHERE m.gym_id = $1 
          AND m.status = 'active'
          AND NOT EXISTS (
            SELECT 1 FROM checkins c 
            WHERE c.member_id = m.id AND c.checked_out IS NULL
          )
        ORDER BY RANDOM()
        LIMIT 1
      `, [gym.id]);
      
      if (memberRes.rows.length > 0) {
        const member = memberRes.rows[0];
        
        // Insert check-in
        await pool.query(
          'INSERT INTO checkins (member_id, gym_id, checked_in) VALUES ($1, $2, NOW())',
          [member.id, gym.id]
        );
        
        // Update last checkin
        await pool.query(
          'UPDATE members SET last_checkin_at = NOW() WHERE id = $1',
          [member.id]
        );
        
        // Fetch current occupancy and capacity percentage
        const occRes = await pool.query(
          'SELECT COUNT(*)::integer as occ FROM checkins WHERE gym_id = $1 AND checked_out IS NULL',
          [gym.id]
        );
        const occupancy = occRes.rows[0].occ;
        const capacityPct = Math.round((occupancy / gym.capacity) * 100);
        
        broadcast({
          type: 'CHECKIN_EVENT',
          gym_id: gym.id,
          member_name: member.name,
          timestamp: new Date().toISOString(),
          current_occupancy: occupancy,
          capacity_pct: capacityPct
        });
      }
    } else if (roll < checkinProb + 0.35) {
      // TRIGGER A CHECK-OUT
      // Find a member of this gym who IS currently checked in
      const checkedInRes = await pool.query(`
        SELECT c.id as checkin_id, m.name as member_name
        FROM checkins c
        JOIN members m ON c.member_id = m.id
        WHERE c.gym_id = $1 AND c.checked_out IS NULL
        ORDER BY RANDOM()
        LIMIT 1
      `, [gym.id]);
      
      if (checkedInRes.rows.length > 0) {
        const checkin = checkedInRes.rows[0];
        
        // Update checkin
        await pool.query(
          'UPDATE checkins SET checked_out = NOW() WHERE id = $1',
          [checkin.checkin_id]
        );
        
        // Fetch occupancy details
        const occRes = await pool.query(
          'SELECT COUNT(*)::integer as occ FROM checkins WHERE gym_id = $1 AND checked_out IS NULL',
          [gym.id]
        );
        const occupancy = occRes.rows[0].occ;
        const capacityPct = Math.round((occupancy / gym.capacity) * 100);
        
        broadcast({
          type: 'CHECKOUT_EVENT',
          gym_id: gym.id,
          member_name: checkin.member_name,
          timestamp: new Date().toISOString(),
          current_occupancy: occupancy,
          capacity_pct: capacityPct
        });
      }
    } else {
      // TRIGGER A PAYMENT
      const memberRes = await pool.query(`
        SELECT id, name, plan_type
        FROM members
        WHERE gym_id = $1
        ORDER BY RANDOM()
        LIMIT 1
      `, [gym.id]);
      
      if (memberRes.rows.length > 0) {
        const member = memberRes.rows[0];
        const prices = { 'monthly': 1499, 'quarterly': 3999, 'annual': 11999 };
        const amount = prices[member.plan_type] || 1499;
        
        // Insert payment
        await pool.query(
          `INSERT INTO payments (member_id, gym_id, amount, plan_type, payment_type, paid_at, notes)
           VALUES ($1, $2, $3, $4, 'renewal', NOW(), 'Simulated active renewal')`,
          [member.id, gym.id, amount, member.plan_type]
        );
        
        // Fetch today's revenue total
        const revRes = await pool.query(
          'SELECT COALESCE(SUM(amount), 0.00)::numeric as total FROM payments WHERE gym_id = $1 AND paid_at >= CURRENT_DATE',
          [gym.id]
        );
        const todayTotal = revRes.rows[0].total;
        
        broadcast({
          type: 'PAYMENT_EVENT',
          gym_id: gym.id,
          amount: amount,
          plan_type: member.plan_type,
          member_name: member.name,
          today_total: todayTotal
        });
      }
    }
  } catch (error) {
    console.error('Error in simulator tick:', error);
  }
}

function startSimulator(speed = 1) {
  if (isRunning) {
    stopSimulator();
  }
  
  isRunning = true;
  currentSpeed = speed;
  const intervalMs = 2000 / speed;
  
  simulatorInterval = setInterval(simulateTick, intervalMs);
  console.log(`Simulator started at ${speed}x speed (tick interval ${intervalMs}ms)`);
}

function stopSimulator() {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;
  }
  isRunning = false;
  console.log('Simulator paused');
}

async function resetSimulator() {
  stopSimulator();
  
  // Clear all open check-ins (set checked_out to checked_in + 1 hour)
  await pool.query(`
    UPDATE checkins 
    SET checked_out = checked_in + INTERVAL '1 hour' 
    WHERE checked_out IS NULL
  `);
  
  // Resolve all active anomalies
  await pool.query(`
    UPDATE anomalies 
    SET resolved = TRUE, resolved_at = NOW() 
    WHERE resolved = FALSE
  `);
  
  console.log('Simulator reset baseline applied (all open check-ins closed and anomalies resolved)');
}

function getSimulatorStatus() {
  return {
    status: isRunning ? 'running' : 'paused',
    speed: currentSpeed
  };
}

module.exports = {
  startSimulator,
  stopSimulator,
  resetSimulator,
  getSimulatorStatus
};
