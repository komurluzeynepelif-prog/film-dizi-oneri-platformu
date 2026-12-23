const { Pool } = require('pg');
require('./env');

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

let connectionLogged = false;
pool.on('connect', () => {
  if (connectionLogged) return;
  connectionLogged = true;
  console.log('PostgreSQL baglantisi kuruldu.');
});

// Boşta bekleyen bir bağlantı koptuğunda (ör. Supabase bağlantıyı kapattığında)
// sunucunun tamamen kapanmaması için hata yalnızca loglanır; havuz bir sonraki
// sorguda yeni bağlantı açar.
pool.on('error', (err) => {
  console.error('Beklenmeyen PostgreSQL hatasi:', err.code || '', err.message);
});

async function ensureListItemsSchema() {
  if (!pool.databaseConfigured) return;

  await pool.query(`
    ALTER TABLE list_items
      ADD COLUMN IF NOT EXISTS media_type VARCHAR(20);

    UPDATE list_items li
    SET media_type = CASE
      WHEN lower(coalesce(m.type, '')) IN ('tv', 'dizi') THEN 'tv'
      ELSE 'movie'
    END
    FROM movies_cache m
    WHERE li.media_type IS NULL
      AND m.tmdb_id = li.tmdb_id;

    UPDATE list_items
    SET media_type = 'movie'
    WHERE media_type IS NULL;

    ALTER TABLE list_items
      ALTER COLUMN media_type SET NOT NULL;

    ALTER TABLE list_items
      DROP CONSTRAINT IF EXISTS list_items_user_id_tmdb_id_list_type_key;

    ALTER TABLE list_items
      DROP CONSTRAINT IF EXISTS list_items_media_type_check;

    ALTER TABLE list_items
      ADD CONSTRAINT list_items_media_type_check
      CHECK (media_type IN ('movie', 'tv'));

    ALTER TABLE list_items
      DROP CONSTRAINT IF EXISTS list_items_user_id_tmdb_id_list_type_media_type_key;

    DELETE FROM list_items duplicate
    USING list_items kept
    WHERE duplicate.id > kept.id
      AND duplicate.user_id = kept.user_id
      AND duplicate.tmdb_id = kept.tmdb_id
      AND duplicate.list_type = kept.list_type
      AND duplicate.media_type = kept.media_type;

    ALTER TABLE list_items
      ADD CONSTRAINT list_items_user_id_tmdb_id_list_type_media_type_key
      UNIQUE (user_id, tmdb_id, list_type, media_type);

    DROP INDEX IF EXISTS list_items_user_tmdb_list_media_uq;
    CREATE UNIQUE INDEX list_items_user_tmdb_list_media_uq
      ON list_items (user_id, tmdb_id, list_type, media_type);

      ALTER TABLE ratings
        ADD COLUMN IF NOT EXISTS media_type VARCHAR(20);

      UPDATE ratings
      SET media_type = 'movie'
      WHERE media_type IS NULL;

      ALTER TABLE ratings
        ALTER COLUMN media_type SET NOT NULL;

      ALTER TABLE ratings
        DROP CONSTRAINT IF EXISTS ratings_media_type_check;

      ALTER TABLE ratings
        ADD CONSTRAINT ratings_media_type_check
        CHECK (media_type IN ('movie', 'tv'));

      ALTER TABLE ratings
        DROP CONSTRAINT IF EXISTS ratings_user_id_tmdb_id_key;

      ALTER TABLE ratings
        DROP CONSTRAINT IF EXISTS ratings_user_id_tmdb_id_media_type_key;

      ALTER TABLE ratings
        ADD CONSTRAINT ratings_user_id_tmdb_id_media_type_key
        UNIQUE (user_id, tmdb_id, media_type);

      ALTER TABLE comments
        ADD COLUMN IF NOT EXISTS media_type VARCHAR(20);

      UPDATE comments
      SET media_type = 'movie'
      WHERE media_type IS NULL;

      ALTER TABLE comments
        ALTER COLUMN media_type SET NOT NULL;

      ALTER TABLE comments
        DROP CONSTRAINT IF EXISTS comments_media_type_check;

      ALTER TABLE comments
        ADD CONSTRAINT comments_media_type_check
        CHECK (media_type IN ('movie', 'tv'));
  `);
}

// Admin paneli için gereken sütunlar ve dizi (sequence). Tekrar çalıştırılabilir.
async function ensureAdminSchema() {
  if (!pool.databaseConfigured) return;

  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT false;

    ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS overview TEXT;
    ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS backdrop_path TEXT;
    ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS trailer_url TEXT;
    ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS vote_average NUMERIC(3,1);
    ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS is_custom BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

    -- Admin'in eklediği yapımlar TMDB kimlikleriyle çakışmasın diye 2 milyardan başlar
    CREATE SEQUENCE IF NOT EXISTS custom_media_id_seq START WITH 2000000001;

    ALTER TABLE mood_map ADD COLUMN IF NOT EXISTS mood_id VARCHAR(30);
  `);
}

module.exports = pool;
module.exports.ensureListItemsSchema = ensureListItemsSchema;
module.exports.ensureAdminSchema = ensureAdminSchema;