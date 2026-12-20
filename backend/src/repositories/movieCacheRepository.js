const { matchesSearchText } = require('../utils/searchText');

// Şimdilik Supabase bağlı olmadığı için verileri geçici hafızada tutuyoruz
const memoryCache = new Map();

function getMediaKey(tmdbId, type) {
  const mediaType = type === 'tv' || type === 'dizi' ? 'tv' : 'movie';
  return `${mediaType}:${Number(tmdbId)}`;
}

function getCacheMode() {
  return 'memory';
}

async function findByTmdbId(tmdbId, type = 'movie') {
  return memoryCache.get(getMediaKey(tmdbId, type)) || null;
}

async function searchByTitle(query) {
  return [...memoryCache.values()].filter((movie) =>
    matchesSearchText(movie.title, query)
  );
}

// Filmi geçici hafızaya kaydeder veya günceller
async function upsertMovie(movie) {
  const record = {
    tmdb_id: Number(movie.tmdb_id),
    title: movie.title,
    type: movie.type === 'tv' || movie.type === 'dizi' ? 'tv' : 'movie',
    runtime: movie.runtime ?? null,
    director: movie.director ?? null,
    genres: movie.genres || [],
    poster_path: movie.poster_path ?? null,
    release_year: movie.release_year ?? null,
  };

  memoryCache.set(getMediaKey(record.tmdb_id, record.type), record);
  return record;
}

module.exports = {
  getCacheMode,
  findByTmdbId,
  searchByTitle,
  upsertMovie,
};