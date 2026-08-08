const express = require('express');
const router = express.Router();
const anomalyService = require('../services/anomalyService');

// GET /api/anomalies - List all active (unresolved) anomalies
router.get('/', async (req, res, next) => {
  try {
    const gymId = req.query.gym_id || null;
    const severity = req.query.severity || null;
    
    const activeAnomalies = await anomalyService.getActiveAnomalies(gymId, severity);
    res.json(activeAnomalies);
  } catch (error) {
    next(error);
  }
});

// PATCH /api/anomalies/:id/dismiss - Dismiss a warning-level anomaly
router.patch('/:id/dismiss', async (req, res, next) => {
  try {
    const anomalyId = req.params.id;
    const updated = await anomalyService.dismissAnomaly(anomalyId);
    res.json(updated);
  } catch (error) {
    if (error.status) {
      res.status(error.status).json({ error: error.message });
    } else {
      next(error);
    }
  }
});

module.exports = router;
