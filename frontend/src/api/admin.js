import { request } from './auth';

const json = (method, body) => ({ method, body });

export const adminApi = {
  stats: (token) => request('/admin/stats', { token }),

  users: (token, q = '') =>
    request(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`, { token }),
  updateUser: (token, id, changes) =>
    request(`/admin/users/${id}`, { token, ...json('PATCH', changes) }),
  deleteUser: (token, id) => request(`/admin/users/${id}`, { token, method: 'DELETE' }),

  comments: (token, q = '') =>
    request(`/admin/comments${q ? `?q=${encodeURIComponent(q)}` : ''}`, { token }),
  deleteComment: (token, id) => request(`/admin/comments/${id}`, { token, method: 'DELETE' }),

  moods: (token) => request('/admin/moods', { token }),
  saveMood: (token, id, mood) =>
    request(id ? `/admin/moods/${id}` : '/admin/moods', {
      token,
      ...json(id ? 'PUT' : 'POST', mood),
    }),
  deleteMood: (token, id) => request(`/admin/moods/${id}`, { token, method: 'DELETE' }),

  media: (token) => request('/admin/media', { token }),
  saveMedia: (token, id, media) =>
    request(id ? `/admin/media/${id}` : '/admin/media', {
      token,
      ...json(id ? 'PUT' : 'POST', media),
    }),
  deleteMedia: (token, id) => request(`/admin/media/${id}`, { token, method: 'DELETE' }),
};
