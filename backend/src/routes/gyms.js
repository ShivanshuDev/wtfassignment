const express = require('express');
const router = express.Router();
const statsService = require('../services/statsService');

// GET /api/gyms - List all gyms with occupancy and today's revenue
router.get('/', async (req, res, next) => {
  try {
    const summary = await statsService.getGymsSummary();
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

// GET /api/gyms/:id/live - Live snapshot for a single gym
router.get('/:id/live', async (req, res, next) => {
  try {
    const gymId = req.params.id;
    const snapshot = await statsService.getGymLiveSnapshot(gymId);
    res.json(snapshot);
  } catch (error) {
    next(error);
  }
});

// GET /api/gyms/:id/analytics - Analytics for a single gym
router.get('/:id/analytics', async (req, res, next) => {
  try {
    const gymId = req.params.id;
    const dateRange = req.query.dateRange || '30d'; // 7d, 30d, 90d
    
    const analytics = await statsService.getGymAnalytics(gymId, dateRange);
    res.json(analytics);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
