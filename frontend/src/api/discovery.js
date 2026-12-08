import { normalizeList } from '../lib/media';

const API_BASE_URL = 'http://localhost:5000/api/discovery';

async function request(url, fallbackMessage) {
  let response;

  try {
    response = await fetch(url);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error(
      'Sunucuya ulaşılamadı. Backend’in http://localhost:5000 adresinde çalıştığından emin olun.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.message || fallbackMessage);
  }

  return data ?? {};
}

export async function fetchCatalogPage(page = 1) {
  const data = await request(
    `${API_BASE_URL}/catalog?page=${encodeURIComponent(page)}`,
    'Katalog yüklenirken bir hata oluştu.'
  );
  return {
    items: normalizeList(data.items),
    page: Number(data.page) || page,
    totalPages: Number(data.totalPages) || 1,
    hasMore: Boolean(data.hasMore),
    source: data.source || 'tmdb',
  };
}

export async function searchMedia(query, page = 1) {
  const trimmed = query.trim();
  if (!trimmed) return { results: [], page: 1, totalPages: 1, hasMore: false };

  const data = await request(
    `${API_BASE_URL}/search?q=${encodeURIComponent(trimmed)}&page=${encodeURIComponent(page)}`,
    'Arama sırasında bir hata oluştu.'
  );
  return {
    results: normalizeList(data.results),
    page: Number(data.page) || page,
    totalPages: Number(data.totalPages) || 1,
    hasMore: Boolean(data.hasMore),
    source: data.source || 'tmdb',
  };
}
