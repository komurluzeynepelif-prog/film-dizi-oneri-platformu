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

export async function fetchTrending() {
  const data = await request(
    `${API_BASE_URL}/trending`,
    'Trend listesi alınırken bir hata oluştu.'
  );
  return { items: normalizeList(data.items) };
}

export async function searchMedia(query) {
  const trimmed = query.trim();
  if (!trimmed) return { results: [] };

  const data = await request(
    `${API_BASE_URL}/search?q=${encodeURIComponent(trimmed)}`,
    'Arama sırasında bir hata oluştu.'
  );
  return { results: normalizeList(data.results) };
}
