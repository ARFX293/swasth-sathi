const router = require('express').Router();
const { pool } = require('../config/db');
const { asyncHandler: h } = require('../middleware/errorHandler');

router.get('/tests', h(async (_, res) => {
  const { rows } = await pool.query('SELECT id,name,price,details FROM tests WHERE active=TRUE ORDER BY price');
  res.json(rows);
}));

module.exports = router;
