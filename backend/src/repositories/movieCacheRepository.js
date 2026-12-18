const { matchesSearchText } = require('../utils/searchText');

// Şimdilik Supabase bağlı olmadığı için verileri geçici hafızada tutuyoruz
const memoryCache = new Map();

function getCacheMode() {
  return 'memory';
}

// ID'ye göre kayıtlı film var mı diye bakar
async function findByTmdbId(tmdbId) {
  const id = Number(tmdbId);
  return memoryCache.get(id) || null;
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
    type: movie.type || 'movie',
    runtime: movie.runtime ?? null,
    director: movie.director ?? null,
    genres: movie.genres || [],
    poster_path: movie.poster_path ?? null,
    release_year: movie.release_year ?? null,
  };

  memoryCache.set(record.tmdb_id, record);
  return record;
}

module.exports = {
  getCacheMode,
  findByTmdbId,
  searchByTitle,
  upsertMovie,
};