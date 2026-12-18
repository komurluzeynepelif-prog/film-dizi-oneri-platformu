const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL?.trim();
let databaseHost = '';

if (connectionString) {
  try {
    databaseHost = new URL(connectionString).hostname;
  } catch {
    console.error('DATABASE_URL geçerli bir PostgreSQL bağlantı adresi değil.');
  }
}

const sslSetting = process.env.DATABASE_SSL?.trim().toLowerCase();
const sslDisabled = ['false', '0', 'disable', 'disabled'].includes(sslSetting);
const sslRequired = ['true', '1', 'require', 'required'].includes(sslSetting);
const isLocal = databaseHost === 'localhost' || databaseHost === '127.0.0.1';
const ssl = sslDisabled || (isLocal && !sslRequired) ? false : { rejectUnauthorized: false };

if (!connectionString) {
  console.error('DATABASE_URL yapılandırılmamış; Supabase PostgreSQL bağlantısı gerekli.');
}

const pool = new Pool({
  ...(connectionString ? { connectionString } : {}),
  ssl,
});
pool.databaseConfigured = Boolean(connectionString);

pool.on('connect', () => {
  console.log('PostgreSQL baglantisi kuruldu.');
});

pool.on('error', (err) => {
  console.error('Beklenmeyen PostgreSQL hatasi:', err);
  process.exit(-1);
});

module.exports = pool;