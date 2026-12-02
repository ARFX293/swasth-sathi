const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: 10,
});

pool.on('error', (e) => console.error('DB error:', e.message));

// Server start hote hi tables bana deta hai (schema.sql dobara chalane se koi nuksan nahi)
async function initDb() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Database ready');
}

module.exports = { pool, initDb };
