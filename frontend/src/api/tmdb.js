const TMDB_API_URL = 'https://api.themoviedb.org/3';
const DISCOVERY_API_URL = 'http://localhost:5000/api/discovery';
const CACHE_PREFIX = 'moodflix_tmdb_detail_v1_';
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
const TMDB_API_KEY = import.meta.env?.VITE_TMDB_API_KEY?.trim();
const detailsCache = new Map();

function getCacheKey(type, id) {
  return `${CACHE_PREFIX}${type}_${id}`;
}

function readCache(key) {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;

    const entry = JSON.parse(raw);
    if (!Number.isFinite(entry?.cachedAt) || Date.now() - entry.cachedAt > CACHE_MAX_AGE) {
      window.localStorage.removeItem(key);
      return null;
    }
    return entry.value || null;
  } catch (error) {
    console.warn('TMDb detay önbelleği okunamadı.', error);
    return null;
  }
}

function writeCache(key, value) {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ cachedAt: Date.now(), value })
    );
  } catch (error) {
    console.warn('TMDb detay önbelleğine yazılamadı.', error);
  }
}

async function readJson(response, sourceName) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`${sourceName} geçerli bir yanıt döndürmedi.`);
  }

  if (!response.ok) {
    throw new Error(data?.status_message || data?.message || `${sourceName} isteği başarısız oldu (${response.status}).`);
  }
  return data;
}

async function fetchTmdbDetail(id, type, language) {
  const query = new URLSearchParams({
    api_key: TMDB_API_KEY,
    language,
    append_to_response: 'credits,videos',
  });
  const response = await fetch(`${TMDB_API_URL}/${type}/${id}?${query}`);
  return readJson(response, 'TMDb');
}

async function fetchBackendDetail(id, type) {
  const response = await fetch(
    `${DISCOVERY_API_URL}/movies/${encodeURIComponent(id)}?type=${encodeURIComponent(type)}`
  );
  const data = await readJson(response, 'MOODFLIX API');
  if (!data.movie || typeof data.movie !== 'object') {
    throw new Error('MOODFLIX API geçerli bir yapım detayı döndürmedi.');
  }
  return {
    ...data.movie,
    media_type: data.movie.media_type || data.movie.type || type,
  };
}

function mergeRecords(...sources) {
  const seen = new Set();
  return sources.flatMap((source) => (Array.isArray(source) ? source : []))
    .filter((record) => {
      const name = record?.name || record?.original_name || '';
      const identity = record?.id ?? `${name}:${record?.job || ''}`;
      if (!identity || seen.has(identity)) return false;
      seen.add(identity);
      return true;
    });
}

function mergeDetails(item, localized, english) {
  const credits = {
    ...english?.credits,
    ...localized?.credits,
    ...item.credits,
    cast: mergeRecords(item.credits?.cast, localized?.credits?.cast, english?.credits?.cast),
    crew: mergeRecords(item.credits?.crew, localized?.credits?.crew, english?.credits?.crew),
  };
  const videos = {
    ...english?.videos,
    ...localized?.videos,
    ...item.videos,
    results: mergeRecords(
      item.videos?.results,
      localized?.videos?.results,
      english?.videos?.results
    ),
  };
  const englishTitle =
    item.english_title ||
    item.international_title ||
    item.romanized_title ||
    localized?.english_title ||
    english?.title ||
    english?.name ||
    localized?.title ||
    localized?.name;
  const overview = [
    item.overview,
    localized?.overview,
    english?.overview,
  ].find((value) => typeof value === 'string' && value.trim());

  return {
    ...english,
    ...localized,
    ...item,
    media_type: item.media_type || localized?.media_type || localized?.type,
    english_title: englishTitle,
    overview: overview || '',
    credits,
    videos,
    detailWarning: item.detailWarning || localized?.detailWarning || english?.detailWarning || '',
  };
}

async function fetchFreshDetails(item, type, id) {
  if (!TMDB_API_KEY) {
    return fetchBackendDetail(id, type);
  }

  const localized = await fetchTmdbDetail(id, type, 'tr-TR');
  const hasTrailer = localized.videos?.results?.some(
    (video) => video?.site === 'YouTube' && video.type === 'Trailer' && video.key
  );
  const needsEnglish =
    !localized.overview?.trim() ||
    !localized.credits?.cast?.length ||
    !localized.credits?.crew?.length ||
    !hasTrailer;
  if (!needsEnglish) return mergeDetails(item, localized, null);

  try {
    const english = await fetchTmdbDetail(id, type, 'en-US');
    return mergeDetails(item, localized, english);
  } catch (error) {
    return {
      ...mergeDetails(item, localized, null),
      detailWarning: error.message,
    };
  }
}

export async function fetchMediaDetails(item) {
  const id = Number(item?.id);
  const type = item?.media_type === 'tv' ? 'tv' : 'movie';
  if (!Number.isInteger(id) || id <= 0) return null;

  const key = getCacheKey(type, id);
  if (detailsCache.has(key)) return mergeDetails(item, detailsCache.get(key), null);

  const cached = readCache(key);
  if (cached) {
    detailsCache.set(key, cached);
    return mergeDetails(item, cached, null);
  }

  const details = await fetchFreshDetails(item, type, id);
  detailsCache.set(key, details);
  writeCache(key, details);
  return mergeDetails(item, details, null);
}
