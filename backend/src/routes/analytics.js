const express = require('express');
const router = express.Router();
const statsService = require('../services/statsService');

// GET /api/analytics/cross-gym - Cross-gym revenue comparison for last 30 days
router.get('/cross-gym', async (req, res, next) => {
  try {
    const comparison = await statsService.getCrossGymRevenue();
    res.json(comparison);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
