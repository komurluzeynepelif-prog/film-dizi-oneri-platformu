import { request } from './auth';

export async function fetchComments(mediaId, mediaType) {
  const data = await request(
    `/comments/${encodeURIComponent(mediaId)}?mediaType=${encodeURIComponent(mediaType)}`
  );
  return Array.isArray(data.comments) ? data.comments : [];
}

export async function postComment(token, { mediaId, mediaType, text, title, posterPath }) {
  const data = await request('/comments', {
    method: 'POST',
    token,
    body: {
      tmdbId: Number(mediaId),
      mediaType,
      text,
      title,
      poster_path: posterPath || null,
    },
  });
  return data.comment;
}

export function removeComment(token, commentId) {
  return request(`/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE', token });
}
