const pool = require('../config/db');
const { matchesSearchText } = require('../utils/searchText');

// Veritabanı (Supabase) ayarlıysa yapım detayları movies_cache tablosunda saklanır.
// DATABASE_URL yoksa veya veritabanına ulaşılamazsa geçici hafıza kullanılır.
const memoryCache = new Map();
const SEARCH_LIMIT = 20;

function memoryKey(tmdbId, type) {
  return `${type === 'tv' ? 'tv' : 'movie'}-${Number(tmdbId)}`;
}

function normalizeType(type) {
  return type === 'tv' || type === 'dizi' ? 'tv' : 'movie';
}

function toRecord(row) {
  return {
    tmdb_id: Number(row.tmdb_id),
    title: row.title,
    type: normalizeType(row.type),
    runtime: row.runtime ?? null,
    director: row.director ?? null,
    genres: Array.isArray(row.genres) ? row.genres : [],
    poster_path: row.poster_path ?? null,
    release_year: row.release_year ?? null,
  };
}

function getCacheMode() {
  return pool.databaseConfigured ? 'database' : 'memory';
}

function logDatabaseFallback(action, error) {
  console.error(`movies_cache ${action} hatasi, gecici hafiza kullaniliyor:`, error.code || '', error.message);
}

// ID ve türe göre kayıtlı yapım var mı diye bakar.
// Aynı TMDB ID'si hem bir filme hem bir diziye ait olabildiği için tür de karşılaştırılır.
async function findByTmdbId(tmdbId, type = 'movie') {
  const id = Number(tmdbId);
  const mediaType = normalizeType(type);

  if (pool.databaseConfigured) {
    try {
      const result = await pool.query(
        `SELECT tmdb_id, title, type, runtime, director, genres, poster_path, release_year
         FROM movies_cache
         WHERE tmdb_id = $1`,
        [id]
      );
      const row = result.rows[0];
      if (row && normalizeType(row.type) === mediaType) return toRecord(row);
      if (row) return null;
    } catch (error) {
      logDatabaseFallback('okuma', error);
    }
  }

  return memoryCache.get(memoryKey(id, mediaType)) || null;
}

async function searchByTitle(query) {
  const memoryMatches = [...memoryCache.values()].filter((movie) =>
    matchesSearchText(movie.title, query)
  );
  if (!pool.databaseConfigured) return memoryMatches.slice(0, SEARCH_LIMIT);

  try {
    const pattern = `%${String(query).trim().replace(/[\\%_]/g, '\\$&')}%`;
    const result = await pool.query(
      `SELECT tmdb_id, title, type, runtime, director, genres, poster_path, release_year
       FROM movies_cache
       WHERE title ILIKE $1
       ORDER BY updated_at DESC NULLS LAST
       LIMIT $2`,
      [pattern, SEARCH_LIMIT]
    );
    const records = result.rows.map(toRecord);
    const seen = new Set(records.map((record) => memoryKey(record.tmdb_id, record.type)));
    return [
      ...records,
      ...memoryMatches.filter((record) => !seen.has(memoryKey(record.tmdb_id, record.type))),
    ].slice(0, SEARCH_LIMIT);
  } catch (error) {
    logDatabaseFallback('arama', error);
    return memoryMatches.slice(0, SEARCH_LIMIT);
  }
}

// Yapımı önbelleğe kaydeder veya günceller
async function upsertMovie(movie) {
  const record = {
    tmdb_id: Number(movie.tmdb_id),
    title: String(movie.title || 'Isimsiz').slice(0, 255),
    type: normalizeType(movie.type),
    runtime: Number.isInteger(movie.runtime) ? movie.runtime : null,
    director: movie.director ? String(movie.director).slice(0, 150) : null,
    genres: Array.isArray(movie.genres) ? movie.genres : [],
    poster_path: movie.poster_path ?? null,
    release_year: Number.isInteger(movie.release_year) ? movie.release_year : null,
  };

  memoryCache.set(memoryKey(record.tmdb_id, record.type), record);

  if (pool.databaseConfigured) {
    try {
      // Aynı ID'yi farklı türde bir yapım kullanıyorsa mevcut kayıt ezilmez
      await pool.query(
        `INSERT INTO movies_cache
           (tmdb_id, title, type, runtime, director, genres, poster_path, release_year, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, CURRENT_TIMESTAMP)
         ON CONFLICT (tmdb_id) DO UPDATE SET
           title = EXCLUDED.title,
           runtime = EXCLUDED.runtime,
           director = EXCLUDED.director,
           genres = EXCLUDED.genres,
           poster_path = EXCLUDED.poster_path,
           release_year = EXCLUDED.release_year,
           updated_at = CURRENT_TIMESTAMP
         WHERE movies_cache.type IN ('tv', 'dizi') = (EXCLUDED.type IN ('tv', 'dizi'))`,
        [
          record.tmdb_id,
          record.title,
          record.type,
          record.runtime,
          record.director,
          JSON.stringify(record.genres),
          record.poster_path,
          record.release_year,
        ]
      );
    } catch (error) {
      logDatabaseFallback('yazma', error);
    }
  }

  return record;
}

module.exports = {
  getCacheMode,
  findByTmdbId,
  searchByTitle,
  upsertMovie,
};
