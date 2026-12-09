import { useCallback, useEffect, useRef, useState } from 'react';
import { itemKey } from '../lib/media';
import { fetchUserList, saveUserListItem } from '../api/userLists';

const EMPTY_LIST = [];

export default function useUserList(token, listType) {
  const [loadedList, setLoadedList] = useState({
    token: null,
    listType: null,
    entries: EMPTY_LIST,
    error: '',
  });
  const [pending, setPending] = useState([]);
  const pendingRef = useRef(new Set());
  const requestId = useRef(0);
  const sessionId = useRef(0);

  const isCurrentScope =
    Boolean(token && listType) &&
    loadedList.token === token &&
    loadedList.listType === listType;

  const entries = isCurrentScope ? loadedList.entries : EMPTY_LIST;
  const error = isCurrentScope ? loadedList.error : '';
  const loading = Boolean(token && listType && !isCurrentScope);

  const reload = useCallback(async () => {
    if (!token || !listType) return;
    const id = ++requestId.current;
    try {
      const currentList = await fetchUserList(listType, token);
      if (requestId.current === id) {
        setLoadedList({ token, listType, entries: currentList, error: '' });
      }
    } catch (err) {
      if (requestId.current === id) {
        setLoadedList({
          token,
          listType,
          entries: EMPTY_LIST,
          error: err instanceof Error ? err.message : 'Kullanıcı listesi yüklenemedi.',
        });
      }
    }
  }, [listType, token]);

  useEffect(() => {
    if (!token || !listType) return undefined;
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
  }, [listType, reload, token]);

  const toggleItem = useCallback(
    async (item) => {
      if (!token || !listType || loading || error) return;
      const key = itemKey(item);
      if (pendingRef.current.has(key)) return;

      const exists = entries.some((entry) => itemKey(entry.item) === key);
      const session = sessionId.current;
      pendingRef.current.add(key);
      setPending([...pendingRef.current]);

      try {
        await saveUserListItem(listType, token, item, !exists);
        if (sessionId.current === session) await reload();
      } catch (err) {
        if (sessionId.current === session) {
          setLoadedList({
            token,
            listType,
            entries,
            error: err instanceof Error ? err.message : 'Kullanıcı listesi kaydedilemedi.',
          });
        }
      } finally {
        pendingRef.current.delete(key);
        setPending([...pendingRef.current]);
      }
    },
    [entries, error, listType, loading, reload, token]
  );

  return { entries, loading, error, pending, reload, toggleItem };
}