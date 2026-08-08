const express = require('express');
const router = express.Router();
const simulatorService = require('../services/simulatorService');

// POST /api/simulator/start - Start simulator at specified speed
router.post('/start', (req, res) => {
  const speed = parseInt(req.body.speed, 10) || 1;
  
  if (![1, 5, 10].includes(speed)) {
    return res.status(400).json({ error: 'Speed must be 1, 5, or 10' });
  }

  simulatorService.startSimulator(speed);
  res.json({ status: 'running', speed });
});

// POST /api/simulator/stop - Stop simulator
router.post('/stop', (req, res) => {
  simulatorService.stopSimulator();
  res.json({ status: 'paused' });
});

// POST /api/simulator/reset - Reset simulator and clear open check-ins
router.post('/reset', async (req, res, next) => {
  try {
    await simulatorService.resetSimulator();
    res.json({ status: 'reset' });
  } catch (error) {
    next(error);
  }
});

// GET /api/simulator/status - Get simulator current status
router.get('/status', (req, res) => {
  res.json(simulatorService.getSimulatorStatus());
});

module.exports = router;
