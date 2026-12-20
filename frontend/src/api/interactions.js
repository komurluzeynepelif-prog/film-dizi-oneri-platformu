const API_BASE_URL = 'http://localhost:5000/api';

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
    const error = new Error(data?.message || 'İşlem tamamlanamadı.');
    error.status = response.status;
    throw error;
  }
  return data || {};
}

function mediaPath(resource, tmdbId, mediaType) {
  const query = new URLSearchParams({ mediaType });
  return `/interactions/${resource}/${encodeURIComponent(tmdbId)}?${query}`;
}

export async function fetchRating(tmdbId, mediaType, token, signal) {
  const data = await request(mediaPath('ratings', tmdbId, mediaType), token, { signal });
  return data.rating || null;
}

export async function fetchRatings(token, signal) {
  const data = await request('/interactions/ratings', token, { signal });
  if (!Array.isArray(data.ratings)) {
    throw new Error('Sunucudan geçerli puan listesi alınamadı.');
  }
  return data.ratings;
}

export async function saveRating({ tmdbId, mediaType, title, stars, token }) {
  const data = await request('/interactions/ratings', token, {
    method: 'POST',
    body: JSON.stringify({ tmdbId, mediaType, title, stars }),
  });
  return data.rating;
}

export function deleteRating(tmdbId, mediaType, token) {
  return request(mediaPath('ratings', tmdbId, mediaType), token, {
    method: 'DELETE',
  });
}

export async function fetchReviews(tmdbId, mediaType, token, signal) {
  const data = await request(mediaPath('comments', tmdbId, mediaType), token, { signal });
  if (!Array.isArray(data.comments)) {
    throw new Error('Sunucudan geçerli yorum listesi alınamadı.');
  }
  return data.comments;
}

export async function createReview({ tmdbId, mediaType, title, text, token }) {
  const data = await request('/interactions/comments', token, {
    method: 'POST',
    body: JSON.stringify({ tmdbId, mediaType, title, text }),
  });
  return data.comment;
}

export function deleteReview(commentId, token) {
  return request(`/interactions/comments/${encodeURIComponent(commentId)}`, token, {
    method: 'DELETE',
  });
}
