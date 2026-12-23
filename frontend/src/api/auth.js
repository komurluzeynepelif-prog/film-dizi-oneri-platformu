import { API_BASE_URL } from '../lib/config';

const AUTH_TOKEN_KEY = 'perde.auth-token';

export async function request(path, { method = 'GET', token, body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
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
    const error = new Error(data?.message || 'İstek tamamlanamadı.');
    error.status = response.status;
    throw error;
  }
  return data || {};
}

export function readAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    throw new Error('Oturum bilgisi tarayıcıdan okunamadı.');
  }
}

export function saveAuthToken(token) {
  try {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    throw new Error('Oturum bilgisi tarayıcıda saklanamadı.');
  }
}

export function clearAuthToken() {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    throw new Error('Oturum bilgisi tarayıcıdan silinemedi.');
  }
}

export async function getCurrentUser(token) {
  const data = await request('/auth/me', { token });
  if (!data.user) throw new Error('Kullanıcı bilgisi alınamadı.');
  return data.user;
}

export function signIn(credentials) {
  return request('/auth/login', { method: 'POST', body: credentials });
}

export function signUp(credentials) {
  return request('/auth/register', { method: 'POST', body: credentials });
}
