import { getMediaCredits } from '../lib/mediaMetadata';
import { API_BASE_URL } from '../lib/config';

const TMDB_API_URL = 'https://api.themoviedb.org/3';
const DISCOVERY_API_URL = `${API_BASE_URL}/discovery`;
const CACHE_PREFIX = 'moodflix_tmdb_detail_v1_';
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
const TMDB_API_KEY = import.meta.env?.VITE_TMDB_API_KEY?.trim();
const detailsCache = new Map();
const MINIMUM_LEAD_CAST = 5;

function getCacheKey(type, id) {
  return `${CACHE_PREFIX}${type}_${id}`;
}

function getMediaType(item, fallback = 'movie') {
  const type = String(item?.media_type || item?.type || '').toLowerCase();
  if (['tv', 'series', 'show'].includes(type)) return 'tv';
  if (['movie', 'film'].includes(type)) return 'movie';
  return item?.name && !item?.title ? 'tv' : fallback;
}

function getTmdbId(item) {
  for (const candidate of [item?.tmdbId, item?.tmdb_id, item?.id]) {
    const id = Number(candidate);
    if (Number.isInteger(id) && id > 0) return id;
  }
  return 0;
}

function getTypeOrder(type) {
  return type === 'movie' ? ['movie', 'tv'] : ['tv', 'movie'];
}

function normalizeTitle(value) {
  return String(value || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function getTitleCandidates(item) {
  return [...new Set([
    item?.title,
    item?.original_title,
    item?.name,
    item?.original_name,
    item?.english_title,
    item?.international_title,
    item?.romanized_title,
  ].filter((title) => typeof title === 'string' && title.trim()))];
}

function getReleaseYear(item) {
  const date =
    item?.release_date ||
    item?.first_air_date ||
    item?.release_year ||
    item?.year ||
    '';
  const year = String(date).match(/\b\d{4}\b/)?.[0] || '';
  return year;
}

function getResultTitles(result) {
  return [
    result?.title,
    result?.original_title,
    result?.name,
    result?.original_name,
  ].map(normalizeTitle).filter(Boolean);
}

function getResultYear(result) {
  return getReleaseYear(result);
}

function matchesItemTitle(result, item) {
  const expected = getTitleCandidates(item).map(normalizeTitle).filter(Boolean);
  const actual = getResultTitles(result);
  if (!expected.length || !actual.length) return true;
  return actual.some((title) =>
    expected.some(
      (candidate) =>
        title === candidate ||
        (candidate.length >= 5 && (title.includes(candidate) || candidate.includes(title)))
    )
  );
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
    append_to_response: 'credits,aggregate_credits,videos',
  });
  const response = await fetch(`${TMDB_API_URL}/${type}/${id}?${query}`);
  return readJson(response, 'TMDb');
}

async function fetchTmdbCredits(id, type, language) {
  const query = new URLSearchParams({ api_key: TMDB_API_KEY, language });
  const response = await fetch(`${TMDB_API_URL}/${type}/${id}/credits?${query}`);
  return readJson(response, 'TMDb kredileri');
}

async function searchTmdbTitle(title, type, language, item) {
  const query = new URLSearchParams({
    api_key: TMDB_API_KEY,
    language,
    query: title,
    include_adult: 'false',
    page: '1',
  });
  const year = getReleaseYear(item);
  if (year && type === 'movie') query.set('year', year);
  if (year && type === 'tv') query.set('first_air_date_year', year);

  const response = await fetch(`${TMDB_API_URL}/search/${type}?${query}`);
  return readJson(response, 'TMDb araması');
}

function selectTitleMatch(results, item) {
  if (!Array.isArray(results) || !results.length) return null;
  const titles = new Set(getTitleCandidates(item).map(normalizeTitle).filter(Boolean));
  const expectedYear = getReleaseYear(item);

  const ranked = results
    .map((result, index) => {
      const resultTitles = getResultTitles(result);
      const exact = resultTitles.some((title) => titles.has(title));
      const partial = resultTitles.some((resultTitle) =>
        [...titles].some(
          (title) =>
            title.length >= 5 &&
            (resultTitle.includes(title) || title.includes(resultTitle))
        )
      );
      if (!exact && !partial) return null;

      const year = getResultYear(result);
      const score =
        (exact ? 100 : 50) +
        (expectedYear && year === expectedYear ? 25 : expectedYear && year ? -20 : 0) -
        index / 100;
      return { result, score };
    })
    .filter(Boolean)
    .sort((first, second) => second.score - first.score);

  return ranked[0]?.result || null;
}

async function findTmdbMatchByTitle(item, preferredType, errors) {
  const titles = getTitleCandidates(item);
  const types = getTypeOrder(preferredType);
  for (const title of titles) {
    const languageOrder = /\p{Script=Latin}/u.test(title)
      ? ['en-US', 'tr-TR']
      : ['tr-TR', 'en-US'];
    for (const type of types) {
      for (const language of languageOrder) {
        try {
          const result = await searchTmdbTitle(title, type, language, item);
          const match = selectTitleMatch(result.results, item);
          if (match?.id) return { ...match, media_type: type };
        } catch (error) {
          errors.push(error);
        }
      }
    }
  }
  return null;
}

async function fetchBackendDetail(id, type) {
  const response = await fetch(
    `${DISCOVERY_API_URL}/movies/${encodeURIComponent(id)}?type=${encodeURIComponent(type)}`
  );
  const data = await readJson(response, 'MOODFLIX API');
  if (!data.movie || typeof data.movie !== 'object') {
    throw new Error('MOODFLIX API geçerli bir yapım detayı döndürmedi.');
  }
  const movie = data.movie;
  const cast = mergeCastRecords(
    movie.credits?.cast,
    movie.credits?.actors,
    movie.credits?.topCast,
    movie.credits?.top_cast,
    data.credits?.cast,
    data.credits?.actors,
    data.credits?.topCast,
    data.credits?.top_cast,
    movie.aggregate_credits?.cast,
    data.aggregate_credits?.cast,
    movie.cast,
    data.cast,
    movie.actors,
    data.actors,
    movie.topCast,
    data.topCast,
    movie.top_cast,
    data.top_cast
  );
  const credits = {
    ...data.credits,
    ...movie.credits,
    cast,
  };
  const tmdbId = getTmdbId(movie) || getTmdbId(data) || id;
  return {
    ...movie,
    id: movie.id ?? tmdbId,
    tmdb_id: movie.tmdb_id ?? movie.tmdbId ?? tmdbId,
    media_type: getMediaType(movie, type),
    credits,
    cast,
    actors: cast,
    topCast: cast,
  };
}

function mergeRecords(...sources) {
  const seen = new Set();
  return sources.flatMap((source) => (Array.isArray(source) ? source : []))
    .filter((record) => {
      const name =
        typeof record === 'string'
          ? record.trim()
          : record?.name || record?.original_name || '';
      const identity =
        record?.id ??
        record?.tmdbId ??
        (name ? `${name.toLocaleLowerCase('en-US')}:${record?.job || ''}` : '');
      if (!identity || seen.has(String(identity))) return false;
      seen.add(String(identity));
      return true;
    });
}

function mergeCastRecords(...sources) {
  const cast = [];
  const identities = new Map();
  sources.flatMap((source) => flattenCastRecords(source)).forEach((record) => {
    const person = record?.person && typeof record.person === 'object'
      ? record.person
      : record;
    const name =
      typeof record === 'string'
        ? record.trim()
        : person?.name || person?.original_name || person?.full_name || person?.actorName || '';
    if (!name) return;

    const nameIdentity = normalizeTitle(name);
    const idIdentity =
      person?.id != null || record?.id != null || record?.tmdbId != null
        ? `id:${person.id ?? record.id ?? record.tmdbId}`
        : '';
    const existingIndex =
      identities.get(idIdentity) ?? identities.get(`name:${nameIdentity}`);
    const characters = [
      record?.character,
      record?.role,
      ...(Array.isArray(record?.roles) ? record.roles.map((role) => role?.character) : []),
    ].filter((character) => typeof character === 'string' && character.trim());
    const character = [...new Set(characters.map((value) => value.trim()))].join(' / ');
    if (existingIndex === undefined) {
      const index = cast.push({
        ...(typeof record === 'object' && record ? record : {}),
        id: person?.id ?? record?.id ?? record?.tmdbId,
        name,
        character,
        profile_path: person?.profile_path || record?.profile_path || '',
      }) - 1;
      identities.set(`name:${nameIdentity}`, index);
      if (idIdentity) identities.set(idIdentity, index);
      return;
    }

    const existing = cast[existingIndex];
    if (!existing.character && character) existing.character = character;
    const profilePath = person?.profile_path || record?.profile_path;
    if (!existing.profile_path && profilePath) {
      existing.profile_path = profilePath;
    }
    if (idIdentity) identities.set(idIdentity, existingIndex);
  });
  return cast;
}

function flattenCastRecords(value, visited = new Set()) {
  if (typeof value === 'string') {
    return value.split(/[,;|]/).map((name) => name.trim()).filter(Boolean);
  }
  if (!value || typeof value !== 'object' || visited.has(value)) return [];
  visited.add(value);
  if (Array.isArray(value)) {
    return value.flatMap((record) => flattenCastRecords(record, visited));
  }

  const person = value.person && typeof value.person === 'object' ? value.person : value;
  if (person.name || person.original_name || person.full_name || person.actorName) {
    return [value];
  }
  return [
    'cast',
    'actors',
    'topCast',
    'top_cast',
    'cast_members',
    'lead_cast',
    'starring',
    'results',
    'items',
    'data',
    'people',
  ].flatMap((key) => flattenCastRecords(value[key], visited));
}

function mergeDetails(item, localized, english) {
  const castRecords = mergeCastRecords(
    item.credits?.cast,
    localized?.credits?.cast,
    english?.credits?.cast,
    item.credits?.topCast,
    localized?.credits?.topCast,
    english?.credits?.topCast,
    item.credits?.top_cast,
    localized?.credits?.top_cast,
    english?.credits?.top_cast,
    item.credits?.actors,
    localized?.credits?.actors,
    english?.credits?.actors,
    item.credits?.cast_members,
    localized?.credits?.cast_members,
    english?.credits?.cast_members,
    item.credits?.lead_cast,
    localized?.credits?.lead_cast,
    english?.credits?.lead_cast,
    item.credits?.starring,
    localized?.credits?.starring,
    english?.credits?.starring,
    item.credits?.aggregate_credits?.cast,
    localized?.credits?.aggregate_credits?.cast,
    english?.credits?.aggregate_credits?.cast,
    item.aggregate_credits?.cast,
    localized?.aggregate_credits?.cast,
    english?.aggregate_credits?.cast,
    item.cast,
    localized?.cast,
    english?.cast,
    item.actors,
    localized?.actors,
    english?.actors,
    item.topCast,
    localized?.topCast,
    english?.topCast,
    item.top_cast,
    localized?.top_cast,
    english?.top_cast
  );
  const credits = {
    ...english?.credits,
    ...localized?.credits,
    ...item.credits,
    cast: castRecords,
    crew: mergeRecords(item.credits?.crew, localized?.credits?.crew, english?.credits?.crew),
  };
  const aggregateCredits = {
    ...english?.aggregate_credits,
    ...localized?.aggregate_credits,
    ...item.aggregate_credits,
    cast: castRecords,
    crew: mergeRecords(
      item.aggregate_credits?.crew,
      localized?.aggregate_credits?.crew,
      english?.aggregate_credits?.crew
    ),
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
    id: getTmdbId(item) || getTmdbId(localized) || getTmdbId(english) || undefined,
    tmdb_id:
      item.tmdb_id ||
      item.tmdbId ||
      localized?.tmdb_id ||
      localized?.tmdbId ||
      english?.tmdb_id ||
      english?.tmdbId ||
      getTmdbId(item) ||
      getTmdbId(localized) ||
      getTmdbId(english) ||
      undefined,
    media_type: getMediaType(item, getMediaType(localized, getMediaType(english))),
    cast: castRecords,
    actors: castRecords,
    topCast: castRecords,
    created_by: mergeRecords(item.created_by, localized?.created_by, english?.created_by),
    english_title: englishTitle,
    overview: overview || '',
    credits,
    aggregate_credits: aggregateCredits,
    videos,
    detailWarning: item.detailWarning || localized?.detailWarning || english?.detailWarning || '',
  };
}

async function fetchCastFallback(item, details, id, type, errors, allowIdCredits) {
  let enriched = details;
  const resolvedId = Number(id) || getTmdbId(details);

  if (allowIdCredits && resolvedId && getCastCreditCount(enriched) < MINIMUM_LEAD_CAST) {
    for (const candidateType of getTypeOrder(type)) {
      for (const language of ['tr-TR', 'en-US']) {
        try {
          const credits = await fetchTmdbCredits(resolvedId, candidateType, language);
          if (Array.isArray(credits.cast) && credits.cast.length) {
            enriched = mergeDetails(enriched, null, { credits });
          }
          if (getCastCreditCount(enriched) >= MINIMUM_LEAD_CAST) return enriched;
        } catch (error) {
          errors.push(error);
        }
      }
    }
  }

  if (getCastCreditCount(enriched) < MINIMUM_LEAD_CAST) {
    const match = await findTmdbMatchByTitle({ ...item, ...enriched }, type, errors);
    if (match?.id) {
      const matchId = Number(match.id);
      enriched = mergeDetails(
        { ...enriched, id: matchId, tmdb_id: matchId, media_type: match.media_type },
        match,
        null
      );
      for (const language of ['tr-TR', 'en-US']) {
        try {
          const credits = await fetchTmdbCredits(matchId, match.media_type, language);
          if (Array.isArray(credits.cast) && credits.cast.length) {
            enriched = mergeDetails(enriched, null, { credits });
          }
          if (getCastCreditCount(enriched) >= MINIMUM_LEAD_CAST) break;
        } catch (error) {
          errors.push(error);
        }
      }
    }
  }

  return enriched;
}

function addCastWarning(details, errors) {
  if (getMediaCredits(details, 15).cast.length) return details;
  const warning = !TMDB_API_KEY
    ? 'Oyuncu kadrosunu TMDb’den yüklemek için frontend ortamında VITE_TMDB_API_KEY tanımlanmalı.'
    : errors.length
      ? `TMDb oyuncu kredileri alınamadı: ${errors[errors.length - 1].message}`
      : 'TMDb bu yapım için oyuncu kredisi döndürmedi.';
  return { ...details, detailWarning: details.detailWarning || warning };
}

async function fetchFreshDetails(item, type, id) {
  const errors = [];
  let localized = null;
  let resolvedType = type;
  let resolvedId = id;
  let backendDetail = null;

  if (TMDB_API_KEY && id) {
    for (const candidateType of getTypeOrder(type)) {
      try {
        const candidate = await fetchTmdbDetail(id, candidateType, 'tr-TR');
        if (!matchesItemTitle(candidate, item)) {
          errors.push(new Error(`TMDb ${candidateType} kimliği başlıkla eşleşmedi.`));
          continue;
        }
        localized = candidate;
        resolvedType = candidateType;
        break;
      } catch (error) {
        errors.push(error);
      }
    }
  }

  if (!localized && id) {
    try {
      backendDetail = await fetchBackendDetail(id, type);
    } catch (error) {
      errors.push(error);
    }
  }

  let details = localized
    ? mergeDetails(item, localized, null)
    : backendDetail
      ? mergeDetails(item, backendDetail, null)
      : mergeDetails({ ...item, media_type: type }, null, null);

  if (localized && TMDB_API_KEY) {
    const hasTrailer = localized.videos?.results?.some(
      (video) => video?.site === 'YouTube' && video.type === 'Trailer' && video.key
    );
    const needsEnglish =
      !localized.overview?.trim() ||
      getCastCreditCount(localized) < MINIMUM_LEAD_CAST ||
      !hasDirectorCredit(localized) ||
      !hasTrailer;
    if (needsEnglish) {
      try {
        const english = await fetchTmdbDetail(resolvedId, resolvedType, 'en-US');
        details = mergeDetails(item, localized, english);
      } catch (error) {
        errors.push(error);
      }
    }
  }

  if (TMDB_API_KEY) {
    details = await fetchCastFallback(
      item,
      details,
      resolvedId,
      resolvedType,
      errors,
      Boolean(localized)
    );
  }
  return addCastWarning(details, errors);
}

function customDetails(item, record) {
  const type = record.type === 'tv' ? 'tv' : getMediaType(item);
  const genreIds = Array.isArray(record.genres)
    ? record.genres.map((genre) => Number(genre?.id ?? genre)).filter(Number.isInteger)
    : item.genre_ids || [];
  const dateKey = type === 'tv' ? 'first_air_date' : 'release_date';
  const details = {
    ...item,
    id: record.tmdb_id ?? item.id,
    media_type: type,
    is_custom: true,
    overview: record.overview || item.overview || '',
    poster_path: record.poster_path || item.poster_path || null,
    backdrop_path: record.backdrop_path || item.backdrop_path || null,
    trailer_url: record.trailer_url || item.trailer_url || null,
    runtime: record.runtime ?? item.runtime ?? null,
    director: record.director || item.director || null,
    genre_ids: genreIds,
  };
  if (record.vote_average != null) details.vote_average = Number(record.vote_average);
  if (type === 'tv') details.name = record.title || item.name;
  else details.title = record.title || item.title;
  if (!details[dateKey] && record.release_year) details[dateKey] = `${record.release_year}-01-01`;
  return details;
}

export async function fetchMediaDetails(item) {
  if (!item || typeof item !== 'object') return null;

  const id = getTmdbId(item);
  // Admin'in eklediği yapımlar (2 milyar ve üstü kimlikler) TMDB'de yoktur;
  // ayrıntılar doğrudan MOODFLIX API'sinden alınır
  if (item.is_custom || Number(id) >= 2000000000) {
    try {
      return customDetails(item, await fetchBackendDetail(id, getMediaType(item)));
    } catch {
      return { ...item, is_custom: true };
    }
  }

  const type = getMediaType(item);
  const titleKey = normalizeTitle(getTitleCandidates(item)[0] || 'untitled');
  const key = getCacheKey(type, id || titleKey);

  if (detailsCache.has(key)) {
    const cachedDetails = mergeDetails(item, detailsCache.get(key), null);
    if (getCastCreditCount(cachedDetails) >= MINIMUM_LEAD_CAST) {
      return addCastWarning(cachedDetails, []);
    }
  }

  const cached = readCache(key);
  if (cached) {
    detailsCache.set(key, cached);
    const cachedDetails = mergeDetails(item, cached, null);
    if (getCastCreditCount(cachedDetails) >= MINIMUM_LEAD_CAST) {
      return addCastWarning(cachedDetails, []);
    }
  }

  const details = await fetchFreshDetails(item, type, id);
  detailsCache.set(key, details);
  writeCache(key, details);
  return details;
}

function hasDirectorCredit(item) {
  const crew = Array.isArray(item?.credits?.crew) ? item.credits.crew : [];
  const aggregateCrew = Array.isArray(item?.aggregate_credits?.crew)
    ? item.aggregate_credits.crew
    : [];
  return Boolean(item?.created_by?.length || item?.director || item?.directors) ||
    crew.some((person) => person?.job === 'Director') ||
    aggregateCrew.some((person) =>
      Array.isArray(person?.jobs) && person.jobs.some((job) => job?.job === 'Director')
    );
}

function getCastCreditCount(item) {
  return mergeCastRecords(
    item?.credits?.cast,
    item?.credits?.actors,
    item?.credits?.topCast,
    item?.credits?.top_cast,
    item?.credits?.aggregate_credits?.cast,
    item?.aggregate_credits?.cast,
    item?.cast,
    item?.actors,
    item?.topCast,
    item?.top_cast
  ).length;
}
