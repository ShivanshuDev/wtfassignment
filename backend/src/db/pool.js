const { Pool } = require('pg');

const databaseUrl = process.env.DATABASE_URL || 'postgres://wtf:wtf_secret@localhost:5432/wtf_livepulse';

const pool = new Pool({
  connectionString: databaseUrl,
});

module.exports = pool;
