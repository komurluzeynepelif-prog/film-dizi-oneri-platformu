const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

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
  url.searchParams.set('api_key', getApiKey());
  url.searchParams.set('language', 'tr-TR');

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`TMDB hatasi (${response.status}): ${endpoint}`);
  }
  return response.json();
}

// Haftanın trend filmlerini/dizilerini getirir
async function getTrending() {
  const data = await fetchFromTmdb('/trending/all/week');
  return data.results || [];
}

// Popüler filmleri getirir
async function getPopular(page = 1) {
  const data = await fetchFromTmdb('/movie/popular', { page });
  return data.results || [];
}

// Arama kutusuna yazılan kelimeye göre film/dizi arar
async function searchMulti(query, page = 1) {
  const data = await fetchFromTmdb('/search/multi', {
    query,
    page,
    include_adult: false,
  });
  return data.results || [];
}

module.exports = {
  getTrending,
  getPopular,
  searchMulti,
};