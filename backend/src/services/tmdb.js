const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const { getFallbackCatalogPage, searchFallbackCatalog } = require('../data/fallbackCatalog');
const movieCacheRepo = require('../repositories/movieCacheRepository');
const { getSearchQueryVariants } = require('../utils/searchText');

const SEARCH_PAGE_SIZE = 20;
const TMDB_TIMEOUT_MS = 8000;

function normalizePage(page) {
  const parsedPage = Number.parseInt(page, 10);
  return Math.min(500, Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage));
}

// Admin'in eklediği yapımları listenin başına ekler (yalnızca ilk sayfada)
async function withCustomItems(result, page = 1) {
  if (page !== 1) return result;
  const custom = (await movieCacheRepo.listCustom()).map(toCachedSearchItem);
  if (!custom.length) return result;
  return { ...result, items: [...custom, ...(result.items || [])] };
}

// .env dosyasındaki TMDB_API_KEY anahtarını alır
function getApiKey() {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error('TMDB_API_KEY .env dosyasinda tanimli degil.');
  }
  return apiKey;
}

// TMDB'ye genel istek atan yardımcı fonksiyon
async function fetchFromTmdb(endpoint, params = {}) {
  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  url.searchParams.set('api_key', getApiKey().trim());
  url.searchParams.set('language', 'tr-TR');

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  // TMDB yanıt vermezse istek sonsuza kadar beklemesin; yedek katalog devreye girsin
  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(TMDB_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`TMDB hatasi (${response.status}): ${endpoint}`);
  }
  return response.json();
}

// Haftanın trend filmlerini/dizilerini getirir
async function getTrending() {
  try {
    const data = await fetchFromTmdb('/trending/all/week');
    return withCustomItems({ items: data.results || [], source: 'tmdb' });
  } catch {
    return withCustomItems({ ...getFallbackCatalogPage(), source: 'fallback' });
  }
}

// Popüler filmleri getirir; TMDB'ye ulaşılamazsa örnek katalogdaki filmler döner
async function getPopular(page = 1) {
  try {
    const data = await fetchFromTmdb('/movie/popular', { page: normalizePage(page) });
    return (data.results || []).map((item) => ({ ...item, media_type: 'movie' }));
  } catch {
    return getFallbackCatalogPage().items.filter((item) => item.media_type === 'movie');
  }
}

// Film ve dizi keşif listelerini birleştirerek katalog sayfası oluşturur
async function getCatalogPage(page = 1) {
  const currentPage = normalizePage(page);
  const feeds = [
    { type: 'movie', endpoint: '/discover/movie' },
    { type: 'tv', endpoint: '/discover/tv' },
  ];

  try {
    const responses = await Promise.allSettled(
      feeds.map(({ endpoint }) =>
        fetchFromTmdb(endpoint, {
          page: currentPage,
          sort_by: 'popularity.desc',
          include_adult: false,
        })
      )
    );
    const succeeded = responses.flatMap((response, index) =>
      response.status === 'fulfilled'
        ? [{ ...response.value, type: feeds[index].type }]
        : []
    );
    if (!succeeded.length) {
      const failure = responses.find((response) => response.status === 'rejected');
      throw failure?.reason || new Error('TMDB katalog verisi alınamadı.');
    }

    const items = succeeded.flatMap(({ results, type }) =>
      (Array.isArray(results) ? results : []).map((item) => ({
        ...item,
        media_type: type,
      }))
    ).sort((first, second) => (Number(second.popularity) || 0) - (Number(first.popularity) || 0));
    const totalPages = Math.max(...succeeded.map((data) => Number(data.total_pages) || 1));
    return withCustomItems({
      items,
      page: currentPage,
      totalPages,
      hasMore: currentPage < totalPages,
      source: succeeded.length === feeds.length ? 'tmdb' : 'partial',
    }, currentPage);
  } catch {
    return withCustomItems(getFallbackCatalogPage(currentPage), currentPage);
  }
}

function toCachedSearchItem(movie) {
  const mediaType = movie.type === 'tv' ? 'tv' : 'movie';
  const year = Number(movie.release_year);
  const genreIds = Array.isArray(movie.genres)
    ? movie.genres
        .map((genre) => Number(typeof genre === 'object' ? genre?.id : genre))
        .filter(Number.isInteger)
    : [];
  const item = {
    id: movie.tmdb_id,
    media_type: mediaType,
    genre_ids: genreIds,
    poster_path: movie.poster_path,
    overview: movie.overview || '',
  };
  if (movie.is_custom) {
    item.is_custom = true;
    item.backdrop_path = movie.backdrop_path || null;
    item.trailer_url = movie.trailer_url || null;
    item.runtime = movie.runtime ?? null;
    item.director = movie.director ?? null;
    if (movie.vote_average != null) item.vote_average = Number(movie.vote_average);
  }

  if (mediaType === 'tv') item.name = movie.title;
  else item.title = movie.title;
  if (Number.isInteger(year) && year > 0) {
    item[mediaType === 'tv' ? 'first_air_date' : 'release_date'] = `${year}-01-01`;
  }
  return item;
}

function uniqueSearchResults(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = `${item.media_type || 'media'}-${item.id ?? item.title ?? item.name}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function getCachedSearchItems(query) {
  const cachedMovies = await movieCacheRepo.searchByTitle(query);
  return cachedMovies.map(toCachedSearchItem);
}

async function searchMulti(query, page = 1) {
  const currentPage = normalizePage(page);
  try {
    const queries = getSearchQueryVariants(query);
    const responses = await Promise.allSettled(
      queries.map((searchQuery) =>
        fetchFromTmdb('/search/multi', {
          query: searchQuery,
          page: currentPage,
          include_adult: false,
        })
      )
    );
    const succeeded = responses.filter((response) => response.status === 'fulfilled');
    if (!succeeded.length) {
      const failure = responses.find((response) => response.status === 'rejected');
      throw failure?.reason || new Error('TMDb arama verisi alınamadı.');
    }

    const cachedItems =
      currentPage === 1 ? await getCachedSearchItems(query) : [];
    const results = uniqueSearchResults([
      ...succeeded.flatMap((response) =>
        Array.isArray(response.value.results) ? response.value.results : []
      ),
      ...cachedItems,
    ]);
    const totalPages = Math.max(
      1,
      ...succeeded.map((response) => Number(response.value.total_pages) || 1)
    );
    return {
      results,
      page: currentPage,
      totalPages,
      hasMore: currentPage < totalPages,
      source: succeeded.length === queries.length ? 'tmdb' : 'partial',
    };
  } catch {
    const cachedItems = await getCachedSearchItems(query);
    return searchFallbackCatalog(query, currentPage, SEARCH_PAGE_SIZE, cachedItems);
  }
}

module.exports = {
  getTrending,
  getPopular,
  getCatalogPage,
  searchMulti,
};