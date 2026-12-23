import { normalizeList } from '../lib/media';
import { API_BASE_URL } from '../lib/config';

const LIST_CONFIG = {
  watched: { path: '/watch-history', dateKey: 'watchedAt' },
  favorite: { path: '/favorites', dateKey: 'favoritedAt' },
};

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error('Backend sunucusuna ulaşılamadı.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.message || 'Liste işlemi tamamlanamadı.');
  }
  return data || {};
}

export async function fetchUserList(listType, token) {
  const config = LIST_CONFIG[listType];
  if (!config) throw new Error('Bilinmeyen kullanıcı listesi.');

  const data = await request(config.path, token);
  if (!Array.isArray(data.items)) {
    throw new Error('Sunucudan geçerli bir kullanıcı listesi alınamadı.');
  }

  return data.items.map((entry) => {
    const item = normalizeList([entry?.item])[0];
    const savedAt = entry?.[config.dateKey];
    if (!item || typeof savedAt !== 'string' || Number.isNaN(Date.parse(savedAt))) {
      throw new Error('Sunucudan geçersiz bir liste kaydı alındı.');
    }
    return { item, [config.dateKey]: savedAt };
  });
}

export function saveUserListItem(listType, token, item, save) {
  const config = LIST_CONFIG[listType];
  if (!config) throw new Error('Bilinmeyen kullanıcı listesi.');

  if (!save) {
    const mediaType = item?.media_type === 'tv' ? 'tv' : 'movie';
    return request(
      `${config.path}/${encodeURIComponent(item.id)}?mediaType=${encodeURIComponent(mediaType)}`,
      token,
      { method: 'DELETE' }
    );
  }

  return request(config.path, token, {
    method: 'POST',
    body: JSON.stringify({ item }),
  });
}

export async function fetchRating(tmdbId, mediaType, token, signal) {
  const data = await request(
    `/ratings/${encodeURIComponent(tmdbId)}?mediaType=${encodeURIComponent(mediaType)}`,
    token,
    { method: 'GET', signal }
  );
  return data.rating || null;
}

export function saveRating(tmdbId, mediaType, stars, token, title) {
  return request('/ratings', token, {
    method: 'POST',
    body: JSON.stringify({ tmdbId, mediaType, stars, ...(title ? { title } : {}) }),
  }).then((data) => data.rating);
}

export function deleteRating(tmdbId, mediaType, token) {
  return request(
    `/ratings/${encodeURIComponent(tmdbId)}?mediaType=${encodeURIComponent(mediaType)}`,
    token,
    { method: 'DELETE' }
  );
}