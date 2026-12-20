import { useCallback, useEffect, useRef, useState } from 'react';
import { itemKey } from '../lib/media';
import { fetchUserList, saveUserListItem } from '../api/userLists';

const EMPTY_LIST = [];

export default function useUserList(token, listType) {
  const [loadedList, setLoadedList] = useState({
    token: null,
    entries: EMPTY_LIST,
    error: '',
  });
  const [pending, setPending] = useState([]);
  const pendingRef = useRef(new Set());
  const requestId = useRef(0);
  const sessionId = useRef(0);

  const entries = token && loadedList.token === token ? loadedList.entries : EMPTY_LIST;
  const error = token && loadedList.token === token ? loadedList.error : '';
  const loading = Boolean(token && loadedList.token !== token);

  const reload = useCallback(async () => {
    if (!token) return;
    const id = ++requestId.current;
    try {
      const currentList = await fetchUserList(listType, token);
      if (requestId.current === id) {
        setLoadedList({ token, entries: currentList, error: '' });
      }
    } catch (err) {
      if (requestId.current === id) {
        setLoadedList({
          token,
          entries: EMPTY_LIST,
          error: err instanceof Error ? err.message : 'Kullanıcı listesi yüklenemedi.',
        });
      }
    }
  }, [listType, token]);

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

  const toggleItem = useCallback(
    async (item) => {
      if (!token || loading) return;
      const key = itemKey(item);
      if (pendingRef.current.has(key)) return;

      const exists = entries.some((entry) => itemKey(entry.item) === key);
      const session = sessionId.current;
      pendingRef.current.add(key);
      setPending([...pendingRef.current]);

      const nextEntries = exists
        ? entries.filter((entry) => itemKey(entry.item) !== key)
        : [{ item, [listType === 'favorite' ? 'favoritedAt' : 'savedAt']: new Date().toISOString() }, ...entries];
      setLoadedList({ token, entries: nextEntries, error: '' });

      try {
        await saveUserListItem(listType, token, item, !exists);
        if (sessionId.current === session) await reload();
      } catch (err) {
        if (sessionId.current === session) {
          setLoadedList({
            token,
            entries,
            error: err instanceof Error ? err.message : 'Kullanıcı listesi kaydedilemedi.',
          });
        }
      } finally {
        pendingRef.current.delete(key);
        setPending([...pendingRef.current]);
      }
    },
    [entries, listType, loading, reload, token]
  );

  return { entries, loading, error, pending, reload, toggleItem };
}
