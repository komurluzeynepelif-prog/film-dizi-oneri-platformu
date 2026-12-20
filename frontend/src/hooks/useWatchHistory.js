import { useCallback, useEffect, useRef, useState } from 'react';
import { itemKey } from '../lib/media';
import { readWatchHistory, setWatched } from '../lib/watch-history';

const EMPTY_HISTORY = [];

export default function useWatchHistory(token) {
  const [loadedHistory, setLoadedHistory] = useState({
    token: null,
    entries: [],
    error: '',
  });
  const [pending, setPending] = useState([]);
  const pendingRef = useRef(new Set());
  const requestId = useRef(0);
  const sessionId = useRef(0);

  const history =
    token && loadedHistory.token === token ? loadedHistory.entries : EMPTY_HISTORY;
  const error = token && loadedHistory.token === token ? loadedHistory.error : '';
  const loading = Boolean(token && loadedHistory.token !== token);

  const reload = useCallback(async () => {
    if (!token) return;
    const id = ++requestId.current;
    try {
      const entries = await readWatchHistory(token);
      if (requestId.current === id) {
        setLoadedHistory({ token, entries, error: '' });
      }
    } catch (err) {
      if (requestId.current === id) {
        setLoadedHistory({
          token,
          entries: [],
          error: err instanceof Error ? err.message : 'İzleme geçmişi yüklenemedi.',
        });
      }
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    const session = ++sessionId.current;
    Promise.resolve().then(() => {
      if (active) return reload();
      return undefined;
    });

    return () => {
      active = false;
      if (sessionId.current === session) sessionId.current += 1;
      requestId.current += 1;
    };
  }, [reload, token]);

  const toggleWatched = useCallback(
    async (item) => {
      if (!token || loading) return;
      const key = itemKey(item);
      if (pendingRef.current.has(key)) return;

      const wasWatched = history.some((entry) => itemKey(entry.item) === key);
      const session = sessionId.current;
      pendingRef.current.add(key);
      setPending([...pendingRef.current]);

      const nextHistory = wasWatched
        ? history.filter((entry) => itemKey(entry.item) !== key)
        : [{ item, watchedAt: new Date().toISOString() }, ...history];
      setLoadedHistory({ token, entries: nextHistory, error: '' });

      try {
        await setWatched(token, item, !wasWatched);
        if (sessionId.current === session) await reload();
      } catch (err) {
        if (sessionId.current === session) {
          setLoadedHistory({
            token,
            entries: history,
            error: err instanceof Error ? err.message : 'İzleme geçmişi kaydedilemedi.',
          });
        }
      } finally {
        pendingRef.current.delete(key);
        setPending([...pendingRef.current]);
      }
    },
    [history, loading, reload, token]
  );

  return { history, loading, error, pending, reload, toggleWatched };
}
