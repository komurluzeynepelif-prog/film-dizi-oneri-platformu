import { dedupe, normalizeList } from '../lib/media';
import { API_BASE_URL as API_ROOT } from '../lib/config';

const API_BASE_URL = `${API_ROOT}/discovery`;

async function request(url, fallbackMessage) {
  let response;

  try {
    response = await fetch(url);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error(
      `Sunucuya ulaşılamadı. Backend’in ${API_ROOT} adresinde çalıştığından emin olun.`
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

export async function fetchCatalogPages(startPage = 1, pageCount = 3) {
  const pages = [];
  let page = Math.max(1, Math.floor(Number(startPage)) || 1);
  const count = Math.max(1, Math.floor(Number(pageCount)) || 1);
  let paginationError = '';

  for (let index = 0; index < count; index += 1) {
    let result;
    try {
      result = await fetchCatalogPage(page);
    } catch (error) {
      if (!pages.length) throw error;
      paginationError =
        error instanceof Error ? error.message : 'Kataloğun sonraki sayfası yüklenemedi.';
      break;
    }
    pages.push(result);
    if (!result.hasMore) break;
    page = result.page + 1;
  }

  const lastPage = pages[pages.length - 1];
  return {
    ...lastPage,
    items: dedupe(pages.flatMap((result) => result.items)),
    paginationError,
    source: pages.some((result) => result.source === 'fallback')
      ? 'fallback'
      : pages.some((result) => result.source === 'partial')
        ? 'partial'
        : lastPage.source,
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

export async function searchMediaPages(query, startPage = 1, pageCount = 3) {
  const trimmed = query.trim();
  if (!trimmed) return { results: [], page: 1, totalPages: 1, hasMore: false };

  const pages = [];
  let page = Math.max(1, Math.floor(Number(startPage)) || 1);
  const count = Math.max(1, Math.floor(Number(pageCount)) || 1);
  let paginationError = '';

  for (let index = 0; index < count; index += 1) {
    let result;
    try {
      result = await searchMedia(trimmed, page);
    } catch (error) {
      if (!pages.length) throw error;
      paginationError =
        error instanceof Error ? error.message : 'Arama sonuçlarının sonraki sayfası yüklenemedi.';
      break;
    }
    pages.push(result);
    if (!result.hasMore) break;
    page = result.page + 1;
  }

  const lastPage = pages[pages.length - 1];
  return {
    ...lastPage,
    results: dedupe(pages.flatMap((result) => result.results)),
    paginationError,
    source: pages.some((result) => result.source === 'fallback')
      ? 'fallback'
      : pages.some((result) => result.source === 'partial')
        ? 'partial'
        : lastPage.source,
  };
}
