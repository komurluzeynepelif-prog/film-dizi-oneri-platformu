import { useCallback, useEffect, useState } from 'react';
import {
  clearAuthToken,
  getCurrentUser,
  readAuthToken,
  saveAuthToken,
  signIn as requestSignIn,
  signUp as requestSignUp,
} from '../api/auth';

export default function useAuth() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const savedToken = readAuthToken();
      setToken(savedToken);
      if (!savedToken) {
        setUser(null);
        return;
      }

      const currentUser = await getCurrentUser(savedToken);
      setUser(currentUser);
    } catch (err) {
      if (err.status === 401) {
        try {
          clearAuthToken();
          setToken(null);
          setUser(null);
        } catch (storageError) {
          setError(
            storageError instanceof Error
              ? storageError.message
              : 'Geçersiz oturum bilgisi silinemedi.'
          );
        }
      } else {
        setError(err instanceof Error ? err.message : 'Oturum doğrulanamadı.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return reload();
      return undefined;
    });
    return () => {
      active = false;
    };
  }, [reload]);

  const authenticate = useCallback(async (requestAuth, credentials) => {
    setLoading(true);
    try {
      const result = await requestAuth(credentials);
      if (!result.token || !result.user) {
        throw new Error('Backend geçerli bir oturum yanıtı vermedi.');
      }
      saveAuthToken(result.token);
      setToken(result.token);
      setUser(result.user);
      setError('');
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(
    (credentials) => authenticate(requestSignIn, credentials),
    [authenticate]
  );
  const register = useCallback(
    (credentials) => authenticate(requestSignUp, credentials),
    [authenticate]
  );

  const logout = useCallback(() => {
    clearAuthToken();
    setToken(null);
    setUser(null);
    setError('');
  }, []);

  return { token, user, loading, error, reload, login, register, logout };
}
