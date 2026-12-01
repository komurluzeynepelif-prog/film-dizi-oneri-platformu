const { Pool } = require('pg');
require('dotenv').config();

const isLocal =
  process.env.DATABASE_URL &&
  (process.env.DATABASE_URL.includes('localhost') ||
    process.env.DATABASE_URL.includes('127.0.0.1'));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

pool.on('connect', () => {
  console.log('PostgreSQL baglantisi kuruldu.');
});

pool.on('error', (err) => {
  console.error('Beklenmeyen PostgreSQL hatasi:', err);
  process.exit(-1);
});

module.exports = pool;