import { useMemo } from 'react';
import useUserList from './useUserList';

export default function useFavorites(token) {
  const { entries, toggleItem, ...listState } = useUserList(token, 'favorite');
  const favorites = useMemo(() => entries.map((entry) => entry.item), [entries]);

  return {
    ...listState,
    entries,
    favorites,
    toggleFavorite: toggleItem,
  };
}
