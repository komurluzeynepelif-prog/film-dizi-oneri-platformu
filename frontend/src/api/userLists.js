import { normalizeList } from '../lib/media';

const API_BASE_URL = 'http://localhost:5000/api';
const LIST_CONFIG = {
  watched: { path: '/watch-history', dateKey: 'watchedAt' },
  favorite: { path: '/favorites', dateKey: 'favoritedAt' },
  watchlist: { path: '/watchlist', dateKey: 'watchlistedAt' },
};

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    throw new Error(data?.message || 'İşlem tamamlanamadı.');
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
    return request(`${config.path}/${encodeURIComponent(item.id)}`, token, {
      method: 'DELETE',
    });
  }

  return request(config.path, token, {
    method: 'POST',
    body: JSON.stringify({ item }),
  });
}

// Puan ve Yorum uçları (/api/engagement)
export function fetchMovieRatings(tmdbId, token) {
  return request(`/engagement/ratings/${encodeURIComponent(tmdbId)}`, token);
}

export function submitMovieRating(tmdbId, stars, token) {
  return request('/engagement/ratings', token, {
    method: 'POST',
    body: JSON.stringify({ tmdbId, stars }),
  });
}

export function fetchMovieComments(tmdbId, token) {
  return request(`/engagement/comments/${encodeURIComponent(tmdbId)}`, token);
}

export function addMovieComment(tmdbId, text, token) {
  return request('/engagement/comments', token, {
    method: 'POST',
    body: JSON.stringify({ tmdbId, text }),
  });
}

// Sosyal ve Rozet uçları (/api/social)
export function sendFriendRequest(payload, token) {
  return request('/social/requests', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchIncomingFriendRequests(token) {
  return request('/social/requests/incoming', token);
}

export function respondFriendRequest(requestId, action, token) {
  return request(`/social/requests/${encodeURIComponent(requestId)}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ action }),
  });
}

export function fetchFriends(token) {
  return request('/social/friends', token);
}

export function fetchCommonMovies(friendId, token) {
  return request(`/social/common-movies/${encodeURIComponent(friendId)}`, token);
}

export function fetchUserBadge(token) {
  return request('/social/badge', token);
}