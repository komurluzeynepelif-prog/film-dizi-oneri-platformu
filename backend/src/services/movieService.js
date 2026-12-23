const movieCacheRepo = require('../repositories/movieCacheRepository');

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

// Film detayını (süre, yönetmen, tür vb.) TMDB'den çeker
async function fetchMovieDetailsFromTmdb(tmdbId, type = 'movie') {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error('TMDB_API_KEY .env dosyasinda tanimli degil.');
  }

  const mediaType = type === 'tv' ? 'tv' : 'movie';
  const url = new URL(`${TMDB_BASE_URL}/${mediaType}/${tmdbId}`);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('language', 'tr-TR');
  url.searchParams.set('append_to_response', 'credits');

  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    const error = new Error(`TMDB detay hatasi (${response.status})`);
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  const crew = data.credits?.crew || [];
  const directorObj = crew.find((person) => person.job === 'Director');
  const rawDate = data.release_date || data.first_air_date || '';

  return {
    tmdb_id: data.id,
    title: data.title || data.name || 'Isimsiz',
    type: mediaType,
    runtime:
      mediaType === 'movie'
        ? data.runtime ?? null
        : Array.isArray(data.episode_run_time) && data.episode_run_time.length > 0
          ? data.episode_run_time[0]
          : null,
    director: directorObj ? directorObj.name : null,
    genres: data.genres || [],
    poster_path: data.poster_path || null,
    release_year: /^\d{4}/.test(rawDate) ? Number(rawDate.slice(0, 4)) : null,
  };
}

// Önce önbelleğe bakar, yoksa TMDB'den çekip kaydeder
async function getOrCacheMovie(tmdbId, type = 'movie') {
  const cached = await movieCacheRepo.findByTmdbId(tmdbId, type);
  // Admin'in eklediği yapımlar TMDB'de yoktur; doğrudan veritabanından döner
  if (cached?.is_custom) {
    return { from_cache: true, movie: cached };
  }
  // Favori/izleme listesine eklenirken kaydedilen satırlarda süre ve yönetmen bulunmaz;
  // bu durumda detaylar TMDB'den tamamlanır
  const hasDetails = cached && (cached.runtime !== null || cached.director !== null);
  if (cached && hasDetails) {
    return {
      from_cache: true,
      movie: cached,
    };
  }

  let details;
  try {
    details = await fetchMovieDetailsFromTmdb(tmdbId, type);
  } catch (error) {
    if (cached) return { from_cache: true, movie: cached };
    throw error;
  }
  const saved = await movieCacheRepo.upsertMovie(details);

  return {
    from_cache: false,
    movie: saved,
  };
}

module.exports = {
  getOrCacheMovie,
};