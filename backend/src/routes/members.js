const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

// GET /api/members - List members (limit to 50 for quick display if needed)
router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT id, name, plan_type, status, joined_at FROM members ORDER BY name LIMIT 50');
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
