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
    overview: row.overview ?? null,
    backdrop_path: row.backdrop_path ?? null,
    trailer_url: row.trailer_url ?? null,
    vote_average: row.vote_average == null ? null : Number(row.vote_average),
    is_custom: Boolean(row.is_custom),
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
        `SELECT tmdb_id, title, type, runtime, director, genres, poster_path, release_year,
                overview, backdrop_path, trailer_url, vote_average, is_custom
         FROM movies_cache
         WHERE tmdb_id = $1`,
        [id]
      );
      // Aynı kimlikle hem film hem dizi satırı olabilir; istenen türdekini seç
      const row = result.rows.find((candidate) => normalizeType(candidate.type) === mediaType);
      if (row) return toRecord(row);
      if (result.rows.length) return null;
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
      `SELECT tmdb_id, title, type, runtime, director, genres, poster_path, release_year,
                overview, backdrop_path, trailer_url, vote_average, is_custom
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
      const values = [
        record.tmdb_id,
        record.title,
        record.type,
        record.runtime,
        record.director,
        JSON.stringify(record.genres),
        record.poster_path,
        record.release_year,
      ];
      // Anahtar bazı kurulumlarda tmdb_id, bazılarında (tmdb_id, type) olduğu için önce
      // aynı türdeki satır güncellenir, yoksa eklenir. Farklı türdeki kayıt ve admin'in
      // eklediği yapımlar ezilmez.
      const updated = await pool.query(
        `UPDATE movies_cache SET
           title = $2, runtime = $4, director = $5, genres = $6::jsonb,
           poster_path = $7, release_year = $8, updated_at = CURRENT_TIMESTAMP
         WHERE tmdb_id = $1
           AND (type IN ('tv', 'dizi')) = ($3 = 'tv')
           AND NOT COALESCE(is_custom, false)`,
        values
      );
      if (!updated.rowCount) {
        await pool.query(
          `INSERT INTO movies_cache
             (tmdb_id, title, type, runtime, director, genres, poster_path, release_year, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, CURRENT_TIMESTAMP)
           ON CONFLICT DO NOTHING`,
          values
        );
      }
    } catch (error) {
      logDatabaseFallback('yazma', error);
    }
  }

  return record;
}

// Admin'in eklediği yapımlar (en yeniler önce)
async function listCustom(limit = 200) {
  if (!pool.databaseConfigured) return [];
  try {
    const result = await pool.query(
      `SELECT tmdb_id, title, type, runtime, director, genres, poster_path, release_year,
              overview, backdrop_path, trailer_url, vote_average, is_custom
       FROM movies_cache
       WHERE is_custom = true
       ORDER BY created_at DESC NULLS LAST, tmdb_id DESC
       LIMIT $1`,
      [limit]
    );
    return result.rows.map(toRecord);
  } catch (error) {
    logDatabaseFallback('ozel yapim okuma', error);
    return [];
  }
}

module.exports = {
  getCacheMode,
  listCustom,
  findByTmdbId,
  searchByTitle,
  upsertMovie,
};
