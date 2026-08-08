const pool = require('../pool');

const FIRST_NAMES = [
  'Rahul', 'Priya', 'Ankit', 'Neha', 'Arjun', 'Deepika', 'Aarav', 'Ananya', 'Rohan', 'Aditi',
  'Kabir', 'Priyanka', 'Ishaan', 'Pooja', 'Siddharth', 'Sneha', 'Aditya', 'Riya', 'Vikram', 'Tanvi',
  'Amit', 'Kriti', 'Varun', 'Shreya', 'Pranav', 'Kavya', 'Manish', 'Anjali', 'Karan', 'Divya'
];

const LAST_NAMES = [
  'Sharma', 'Mehta', 'Verma', 'Gupta', 'Patel', 'Rao', 'Reddy', 'Singh', 'Joshi', 'Nair',
  'Kumar', 'Iyer', 'Das', 'Sen', 'Gokhale', 'Bhat', 'Kulkarni', 'Deshmukh', 'Pillai', 'Hegde',
  'Chawla', 'Kapoor', 'Malhotra', 'Bansal', 'Choudhury', 'Roy', 'Dubey', 'Trivedi', 'Pandey', 'Saxena'
];

function getRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate weighted check-in hour based on the Section 4.1 Hourly Distribution Pattern
function generateWeightedHour() {
  const weights = [
    { window: [5, 6], weight: 0.60, minMin: 30, maxMin: 59 }, // 05:30 - 06:59
    { window: [7, 9], weight: 1.00, minMin: 0, maxMin: 59 },  // 07:00 - 09:59 (PEAK)
    { window: [10, 11], weight: 0.40, minMin: 0, maxMin: 59 }, // 10:00 - 11:59
    { window: [12, 13], weight: 0.30, minMin: 0, maxMin: 59 }, // 12:00 - 13:59
    { window: [14, 16], weight: 0.20, minMin: 0, maxMin: 59 }, // 14:00 - 16:59
    { window: [17, 20], weight: 0.90, minMin: 0, maxMin: 59 }, // 17:00 - 20:59 (PEAK)
    { window: [21, 22], weight: 0.35, minMin: 0, maxMin: 30 }  // 21:00 - 22:30
  ];

  const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);
  let rand = Math.random() * totalWeight;

  for (const w of weights) {
    if (rand < w.weight) {
      const hour = getRandomInt(w.window[0], w.window[1]);
      const minute = getRandomInt(w.minMin, w.maxMin);
      return { hour, minute };
    }
    rand -= w.weight;
  }

  return { hour: 8, minute: 30 }; // Fallback
}

async function seed() {
  const client = await pool.connect();
  try {
    // 1. Check if already seeded
    const gymCheck = await client.query('SELECT COUNT(*) FROM gyms');
    if (parseInt(gymCheck.rows[0].count, 10) > 0) {
      console.log('Database already has gyms. Skipping seed.');
      return;
    }

    console.log('Starting database seeding...');
    await client.query('BEGIN');

    // 2. Gym Locations - Exact Specification (Section 2)
    const gyms = [
      { name: 'WTF Gyms — Lajpat Nagar', city: 'New Delhi', capacity: 220, opens_at: '05:30', closes_at: '22:30' },
      { name: 'WTF Gyms — Connaught Place', city: 'New Delhi', capacity: 180, opens_at: '06:00', closes_at: '22:00' },
      { name: 'WTF Gyms — Bandra West', city: 'Mumbai', capacity: 300, opens_at: '05:00', closes_at: '23:00' },
      { name: 'WTF Gyms — Powai', city: 'Mumbai', capacity: 250, opens_at: '05:30', closes_at: '22:30' },
      { name: 'WTF Gyms — Indiranagar', city: 'Bengaluru', capacity: 200, opens_at: '05:30', closes_at: '22:00' },
      { name: 'WTF Gyms — Koramangala', city: 'Bengaluru', capacity: 180, opens_at: '06:00', closes_at: '22:00' },
      { name: 'WTF Gyms — Banjara Hills', city: 'Hyderabad', capacity: 160, opens_at: '06:00', closes_at: '22:00' },
      { name: 'WTF Gyms — Sector 18 Noida', city: 'Noida', capacity: 140, opens_at: '06:00', closes_at: '21:30' },
      { name: 'WTF Gyms — Salt Lake', city: 'Kolkata', capacity: 120, opens_at: '06:00', closes_at: '21:00' },
      { name: 'WTF Gyms — Velachery', city: 'Chennai', capacity: 110, opens_at: '06:00', closes_at: '21:00' }
    ];

    const gymIds = [];
    const gymCapacityMap = {};
    const gymNameMap = {};

    for (const g of gyms) {
      const res = await client.query(
        `INSERT INTO gyms (name, city, capacity, opens_at, closes_at, status)
         VALUES ($1, $2, $3, $4, $5, 'active')
         RETURNING id`,
        [g.name, g.city, g.capacity, g.opens_at, g.closes_at]
      );
      const insertedId = res.rows[0].id;
      gymIds.push(insertedId);
      gymCapacityMap[insertedId] = g.capacity;
      gymNameMap[insertedId] = g.name;
    }
    console.log('Seeding gyms... done');

    // 3. Member Volume & Distribution Specifications (Section 3)
    const gymDistributions = {
      'WTF Gyms — Lajpat Nagar': { count: 650, activePct: 0.88, monthly: 325, quarterly: 195, annual: 130 },
      'WTF Gyms — Connaught Place': { count: 550, activePct: 0.85, monthly: 220, quarterly: 220, annual: 110 },
      'WTF Gyms — Bandra West': { count: 750, activePct: 0.90, monthly: 300, quarterly: 300, annual: 150 },
      'WTF Gyms — Powai': { count: 600, activePct: 0.87, monthly: 240, quarterly: 240, annual: 120 },
      'WTF Gyms — Indiranagar': { count: 550, activePct: 0.89, monthly: 220, quarterly: 220, annual: 110 },
      'WTF Gyms — Koramangala': { count: 500, activePct: 0.86, monthly: 200, quarterly: 200, annual: 100 },
      'WTF Gyms — Banjara Hills': { count: 450, activePct: 0.84, monthly: 225, quarterly: 135, annual: 90 },
      'WTF Gyms — Sector 18 Noida': { count: 400, activePct: 0.82, monthly: 240, quarterly: 100, annual: 60 },
      'WTF Gyms — Salt Lake': { count: 300, activePct: 0.80, monthly: 180, quarterly: 90, annual: 30 },
      'WTF Gyms — Velachery': { count: 250, activePct: 0.78, monthly: 150, quarterly: 75, annual: 25 }
    };

    const planPrices = { 'monthly': 1499, 'quarterly': 3999, 'annual': 11999 };
    const planDurations = { 'monthly': 30, 'quarterly': 90, 'annual': 365 };

    const members = [];
    const now = new Date();

    console.log('Generating 5000 members with plan distributions...');
    
    // We pre-assign churn groups to ensure minimum high-risk and critical-risk counts
    // Target: min 150 High risk (45-60 days inactive), min 80 Critical risk (>60 days inactive)
    let assignedHighRisk = 0;
    let assignedCriticalRisk = 0;

    for (const gymId of gymIds) {
      const gName = gymNameMap[gymId];
      const dist = gymDistributions[gName];
      
      const gymTotal = dist.count;
      const activeCount = Math.round(gymTotal * dist.activePct);
      const remainder = gymTotal - activeCount;
      const inactiveCount = Math.round(remainder * (8/12));
      const frozenCount = remainder - inactiveCount;

      // Allocate plans
      const plansPool = [];
      for (let i = 0; i < dist.monthly; i++) plansPool.push('monthly');
      for (let i = 0; i < dist.quarterly; i++) plansPool.push('quarterly');
      for (let i = 0; i < dist.annual; i++) plansPool.push('annual');

      // Helper to generate member details
      let activeCounter = 0;
      let inactiveCounter = 0;
      let frozenCounter = 0;

      for (let i = 0; i < gymTotal; i++) {
        const firstName = getRandomItem(FIRST_NAMES);
        const lastName = getRandomItem(LAST_NAMES);
        const name = `${firstName} ${lastName}`;
        const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${gymId.substr(0,4)}${i}@gmail.com`;
        const phone = `${getRandomItem(['9', '8', '7'])}${getRandomInt(100000000, 999999999)}`;
        const planType = plansPool[i] || 'monthly';
        const memberType = Math.random() < 0.20 ? 'renewal' : 'new'; // 80% new, 20% renewal (Section 3.2)

        let status = 'active';
        if (activeCounter < activeCount) {
          status = 'active';
          activeCounter++;
        } else if (inactiveCounter < inactiveCount) {
          status = 'inactive';
          inactiveCounter++;
        } else {
          status = 'frozen';
          frozenCounter++;
        }

        // Set joined_at
        let joinedAt;
        if (status === 'active') {
          // Active members joined in last 90 days
          joinedAt = new Date();
          joinedAt.setDate(joinedAt.getDate() - getRandomInt(1, 90));
        } else {
          // Inactive/frozen members joined 91-180 days ago
          joinedAt = new Date();
          joinedAt.setDate(joinedAt.getDate() - getRandomInt(91, 180));
        }
        joinedAt.setHours(getRandomInt(6, 21), getRandomInt(0, 59), getRandomInt(0, 59));

        // Plan expires
        const planDays = planDurations[planType];
        const planExpiresAt = new Date(joinedAt);
        planExpiresAt.setDate(planExpiresAt.getDate() + planDays);

        // Assign Churn Risk categories to active members
        let churnGroup = 'healthy';
        if (status === 'active') {
          if (assignedHighRisk < 170) {
            churnGroup = 'high';
            assignedHighRisk++;
          } else if (assignedCriticalRisk < 90) {
            churnGroup = 'critical';
            assignedCriticalRisk++;
          }
        }

        members.push({
          gym_id: gymId,
          name,
          email,
          phone,
          plan_type: planType,
          member_type: memberType,
          status,
          joined_at: joinedAt,
          plan_expires_at: planExpiresAt,
          churnGroup
        });
      }
    }

    // Insert members in batches
    const insertedMembers = [];
    const memberBatchSize = 1000;
    for (let i = 0; i < members.length; i += memberBatchSize) {
      const batch = members.slice(i, i + memberBatchSize);
      let queryText = 'INSERT INTO members (gym_id, name, email, phone, plan_type, member_type, status, joined_at, plan_expires_at) VALUES ';
      const values = [];
      let valCount = 1;
      
      for (const m of batch) {
        queryText += `($${valCount}, $${valCount+1}, $${valCount+2}, $${valCount+3}, $${valCount+4}, $${valCount+5}, $${valCount+6}, $${valCount+7}, $${valCount+8}),`;
        values.push(
          m.gym_id, m.name, m.email, m.phone, m.plan_type,
          m.member_type, m.status, m.joined_at, m.plan_expires_at
        );
        valCount += 9;
      }
      queryText = queryText.slice(0, -1) + ' RETURNING id, gym_id, plan_type, joined_at, plan_expires_at, status';
      
      const res = await client.query(queryText, values);
      
      // Merge original churnGroup metadata
      res.rows.forEach((row, idx) => {
        insertedMembers.push({
          ...row,
          churnGroup: batch[idx].churnGroup
        });
      });
    }
    console.log('Seeding 5000 members... done');

    // 4. Generate Payments (Section 5)
    // Every member has 1 payment. Renewal members joined > 90 days ago have 2 payments.
    // Plus we enforce revenue range limits per gym (Section 5.3)
    const payments = [];
    const gymRevenueMap = {};
    gymIds.forEach(id => { gymRevenueMap[id] = 0; });
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    console.log('Generating payment history...');
    for (const m of insertedMembers) {
      const price = planPrices[m.plan_type];
      const duration = planDurations[m.plan_type];
      const gName = gymNameMap[m.gym_id];
      const targetDist = gymDistributions[gName];

      // Initial Payment
      const p1Date = new Date(m.joined_at);
      
      // Determine if this payment falls in the last 30 days
      const isP1Recent = p1Date >= thirtyDaysAgo;

      // Special Scenario C: Salt Lake Gym Today's and Last Week's revenue constraints
      const isSaltLake = gName === 'WTF Gyms — Salt Lake';
      
      payments.push({
        member_id: m.id,
        gym_id: m.gym_id,
        amount: price,
        plan_type: m.plan_type,
        payment_type: 'new',
        paid_at: p1Date,
        notes: 'Initial plan purchase'
      });

      if (isP1Recent) {
        gymRevenueMap[m.gym_id] += price;
      }

      // Check renewal payment
      const isRenewal = m.status === 'active' && m.joined_at < new Date(now.getTime() - duration * 24 * 60 * 60 * 1000);
      if (isRenewal) {
        const p2Date = new Date(m.joined_at);
        p2Date.setDate(p2Date.getDate() + duration);

        if (p2Date <= now) {
          const isP2Recent = p2Date >= thirtyDaysAgo;
          
          payments.push({
            member_id: m.id,
            gym_id: m.gym_id,
            amount: price,
            plan_type: m.plan_type,
            payment_type: 'renewal',
            paid_at: p2Date,
            notes: 'Plan renewal'
          });

          if (isP2Recent) {
            gymRevenueMap[m.gym_id] += price;
          }
        }
      }
    }

    // Special Adjustment for Scenario C (Salt Lake Gym)
    // - Same day last week revenue: >= 15,000 (8-10 payments 7 days ago)
    // - Today's revenue: <= 3,000 (0-2 payments today)
    // We wipe out any payments made today or 7 days ago on Salt Lake, and manually inject them
    const saltLakeId = gymIds.find(id => gymNameMap[id] === 'WTF Gyms — Salt Lake');
    const filteredPayments = payments.filter(p => {
      if (p.gym_id !== saltLakeId) return true;
      const pDate = new Date(p.paid_at);
      
      const todayStart = new Date(now);
      todayStart.setHours(0,0,0,0);
      
      const sevenDaysAgoStart = new Date(now);
      sevenDaysAgoStart.setDate(sevenDaysAgoStart.getDate() - 7);
      sevenDaysAgoStart.setHours(0,0,0,0);
      
      const sevenDaysAgoEnd = new Date(sevenDaysAgoStart);
      sevenDaysAgoEnd.setHours(23,59,59,999);

      if (pDate >= todayStart) return false; // Filter out today's payments
      if (pDate >= sevenDaysAgoStart && pDate <= sevenDaysAgoEnd) return false; // Filter out 7 days ago payments
      return true;
    });

    // Inject today's payment (exactly 1 of Monthly plan = 1,499)
    const saltLakeMembers = insertedMembers.filter(m => m.gym_id === saltLakeId);
    if (saltLakeMembers.length > 0) {
      const todayDate = new Date(now);
      todayDate.setHours(10, 0, 0, 0);

      filteredPayments.push({
        member_id: saltLakeMembers[0].id,
        gym_id: saltLakeId,
        amount: 1499.00,
        plan_type: 'monthly',
        payment_type: 'new',
        paid_at: todayDate,
        notes: 'Scenario C Pre-built Today Payment'
      });

      // Inject 9 payments 7 days ago (totaling 1,499 * 8 + 3,999 = 15,991 >= 15,000)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      for (let k = 1; k <= 9; k++) {
        if (saltLakeMembers[k]) {
          const payDate = new Date(sevenDaysAgo);
          payDate.setHours(9 + k, 15, 0, 0);
          
          filteredPayments.push({
            member_id: saltLakeMembers[k].id,
            gym_id: saltLakeId,
            amount: k === 1 ? 3999.00 : 1499.00,
            plan_type: k === 1 ? 'quarterly' : 'monthly',
            payment_type: 'new',
            paid_at: payDate,
            notes: 'Scenario C Pre-built Historical Payment'
          });
        }
      }
    }

    // Insert payments in batches
    const paymentBatchSize = 1000;
    for (let i = 0; i < filteredPayments.length; i += paymentBatchSize) {
      const batch = filteredPayments.slice(i, i + paymentBatchSize);
      let queryText = 'INSERT INTO payments (member_id, gym_id, amount, plan_type, payment_type, paid_at, notes) VALUES ';
      const values = [];
      let valCount = 1;

      for (const p of batch) {
        queryText += `($${valCount}, $${valCount+1}, $${valCount+2}, $${valCount+3}, $${valCount+4}, $${valCount+5}, $${valCount+6}),`;
        values.push(p.member_id, p.gym_id, p.amount, p.plan_type, p.payment_type, p.paid_at, p.notes);
        valCount += 7;
      }
      queryText = queryText.slice(0, -1);
      await client.query(queryText, values);
    }
    console.log('Seeding 90 days of payments... done');

    // 5. Generate Check-in History (Section 4)
    // Target volume: ~270,000 check-ins (V4 validation target 250k - 300k)
    // Follows hourly distribution (Section 4.1) and day-of-week distribution (Section 4.2)
    const checkins = [];
    const dayMultipliers = [0.45, 1.00, 0.95, 0.90, 0.95, 0.85, 0.70]; // Sunday=0, Monday=1...

    console.log('Generating 90 days of check-ins...');

    // Distribute check-ins top-down daily to meet volume targets exactly
    const totalDays = 90;
    const startDate = new Date();
    startDate.setDate(now.getDate() - totalDays);

    // Build map of members eligible by gym and by day
    // To speed up selection, we pre-compile lists of active/inactive members per gym
    const membersByGym = {};
    gymIds.forEach(id => { membersByGym[id] = []; });
    for (const m of insertedMembers) {
      membersByGym[m.gym_id].push(m);
    }

    // Generate check-ins day-by-day
    for (let d = 0; d < totalDays; d++) {
      const currentDay = new Date(startDate);
      currentDay.setDate(currentDay.getDate() + d);
      const dayOfWeek = currentDay.getDay();
      const dowMult = dayMultipliers[dayOfWeek];

      // Target checkins for today across all gyms: ~3000 * (dowMult / 0.828)
      const targetDailyCheckins = Math.round(3000 * (dowMult / 0.828));

      // Distribute daily count to gyms based on member distribution percentage
      for (const gymId of gymIds) {
        const gName = gymNameMap[gymId];
        const dist = gymDistributions[gName];
        
        // Target for this gym today
        const gymDailyTarget = Math.round(targetDailyCheckins * (dist.count / 5000));

        // Get members eligible today for this gym
        const eligibleMembers = membersByGym[gymId].filter(m => {
          const joinDate = new Date(m.joined_at);
          if (joinDate > currentDay) return false; // Not joined yet

          if (m.status === 'inactive' || m.status === 'frozen') {
            // Checked in only during their first 30 active days
            const limitDate = new Date(joinDate);
            limitDate.setDate(limitDate.getDate() + 30);
            return currentDay <= limitDate;
          }

          // Active member churn check
          if (m.churnGroup === 'high') {
            // Inactive for the last 45-60 days
            const cutoffDate = new Date(now);
            cutoffDate.setDate(cutoffDate.getDate() - 48); // last check-in around 48 days ago
            return currentDay <= cutoffDate;
          }

          if (m.churnGroup === 'critical') {
            // Inactive for the last 60+ days
            const cutoffDate = new Date(now);
            cutoffDate.setDate(cutoffDate.getDate() - 65); // last check-in around 65 days ago
            return currentDay <= cutoffDate;
          }

          return true; // Healthy active member can check-in anytime
        });

        if (eligibleMembers.length === 0) continue;

        for (let k = 0; k < gymDailyTarget; k++) {
          const member = getRandomItem(eligibleMembers);
          
          // Generate weighted check-in time on currentDay
          const { hour, minute } = generateWeightedHour();
          const checkinTime = new Date(currentDay);
          checkinTime.setHours(hour, minute, getRandomInt(0, 59), 0);

          // Gym workout duration: random between 45 and 90 minutes
          const duration = getRandomInt(45, 90);
          const checkoutTime = new Date(checkinTime);
          checkoutTime.setMinutes(checkoutTime.getMinutes() + duration);

          // Must be in the past
          if (checkoutTime < now) {
            checkins.push({
              member_id: member.id,
              gym_id: gymId,
              checked_in: checkinTime,
              checked_out: checkoutTime
            });
          }
        }
      }
    }

    // Force exact Churn Risk mandatory populations by injecting their absolute last check-ins (Section 3.3)
    console.log('Injecting mandatory churn risk check-ins...');
    const highRiskActiveMembers = insertedMembers.filter(m => m.churnGroup === 'high');
    const criticalRiskActiveMembers = insertedMembers.filter(m => m.churnGroup === 'critical');

    // 170 High Risk members: last checkin exactly 50 days ago
    const highRiskTime = new Date(now);
    highRiskTime.setDate(highRiskTime.getDate() - 50);
    highRiskTime.setHours(9, 15, 0, 0);

    for (const m of highRiskActiveMembers) {
      checkins.push({
        member_id: m.id,
        gym_id: m.gym_id,
        checked_in: highRiskTime,
        checked_out: new Date(highRiskTime.getTime() + 60 * 60 * 1000) // 1 hour session
      });
    }

    // 90 Critical Risk members: last checkin exactly 65 days ago
    const criticalRiskTime = new Date(now);
    criticalRiskTime.setDate(criticalRiskTime.getDate() - 65);
    criticalRiskTime.setHours(18, 30, 0, 0);

    for (const m of criticalRiskActiveMembers) {
      checkins.push({
        member_id: m.id,
        gym_id: m.gym_id,
        checked_in: criticalRiskTime,
        checked_out: new Date(criticalRiskTime.getTime() + 75 * 60 * 1000)
      });
    }

    // 6. Pre-populate open checkins for today ('Currently In Gym' Population - Section 4.4)
    // Large: Bandra West (300) = 280 (Scenario B), Powai (250) = 30
    // Medium: Lajpat Nagar, CP, Indiranagar, Koramangala, Banjara Hills = 15-25 open (let's use exactly 20)
    // Small: Noida, Salt Lake = 8-15 open (let's use exactly 10)
    // Velachery = 0 (Scenario A)
    console.log('Injecting pre-seeded open check-ins...');

    const healthyMembers = insertedMembers.filter(m => m.status === 'active' && m.churnGroup === 'healthy');
    const membersByGymHealthy = {};
    gymIds.forEach(id => { membersByGymHealthy[id] = []; });
    for (const m of healthyMembers) {
      membersByGymHealthy[m.gym_id].push(m);
    }

    for (const gymId of gymIds) {
      const gName = gymNameMap[gymId];
      let openCount = 5; // Default

      if (gName === 'WTF Gyms — Bandra West') {
        openCount = 280; // Scenario B: Breach threshold 90%+
      } else if (gName === 'WTF Gyms — Velachery') {
        openCount = 0; // Scenario A: Zero Check-in setup
      } else if (gName === 'WTF Gyms — Powai') {
        openCount = 30; // Large
      } else if (['WTF Gyms — Lajpat Nagar', 'WTF Gyms — Connaught Place', 'WTF Gyms — Indiranagar', 'WTF Gyms — Koramangala', 'WTF Gyms — Banjara Hills'].includes(gName)) {
        openCount = 20; // Medium
      } else if (['WTF Gyms — Sector 18 Noida', 'WTF Gyms — Salt Lake'].includes(gName)) {
        openCount = 10; // Small
      }

      if (openCount > 0) {
        const candidates = membersByGymHealthy[gymId].slice(0, openCount);
        for (const m of candidates) {
          const openCheckinTime = new Date(now);
          openCheckinTime.setMinutes(openCheckinTime.getMinutes() - getRandomInt(10, 80)); // entered inside last 90 minutes
          
          checkins.push({
            member_id: m.id,
            gym_id: gymId,
            checked_in: openCheckinTime,
            checked_out: null
          });
        }
      }
    }

    // Special check for Velachery (Scenario A): ensure no check-ins today inside the last 2 hours.
    // The most recent check-in must be at least 2 hours and 10 minutes old.
    const velacheryId = gymIds.find(id => gymNameMap[id] === 'WTF Gyms — Velachery');
    const velacheryMembers = insertedMembers.filter(m => m.gym_id === velacheryId);
    if (velacheryMembers.length > 0) {
      const lastCheckinVel = new Date(now);
      lastCheckinVel.setMinutes(lastCheckinVel.getMinutes() - 135); // 2 hours and 15 mins ago
      
      checkins.push({
        member_id: velacheryMembers[0].id,
        gym_id: velacheryId,
        checked_in: lastCheckinVel,
        checked_out: new Date(lastCheckinVel.getTime() + 60 * 60 * 1000)
      });
    }

    // Insert checkins in batches of 2000
    const checkinBatchSize = 2000;
    for (let i = 0; i < checkins.length; i += checkinBatchSize) {
      const batch = checkins.slice(i, i + checkinBatchSize);
      let queryText = 'INSERT INTO checkins (member_id, gym_id, checked_in, checked_out) VALUES ';
      const values = [];
      let valCount = 1;

      for (const c of batch) {
        queryText += `($${valCount}, $${valCount+1}, $${valCount+2}, $${valCount+3}),`;
        values.push(c.member_id, c.gym_id, c.checked_in, c.checked_out);
        valCount += 4;
      }
      queryText = queryText.slice(0, -1);
      await client.query(queryText, values);
    }
    console.log(`Seeding 90 days of check-ins... done (Total: ${checkins.length})`);

    // 7. Update members table last_checkin_at values via subquery (Technical Requirement - Section 7.3)
    console.log('Updating members last_checkin_at values...');
    await client.query(`
      WITH last_ch AS (
        SELECT member_id, MAX(checked_in) as max_ci
        FROM checkins
        GROUP BY member_id
      )
      UPDATE members m
      SET last_checkin_at = last_ch.max_ci
      FROM last_ch
      WHERE m.id = last_ch.member_id
    `);

    // 8. Refresh Materialized View
    console.log('Refreshing materialized view gym_hourly_stats...');
    await client.query('REFRESH MATERIALIZED VIEW gym_hourly_stats');

    await client.query('COMMIT');
    console.log('Database seeding completed successfully!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error seeding database:', error);
    throw error;
  } finally {
    client.release();
  }
}

module.exports = seed;
