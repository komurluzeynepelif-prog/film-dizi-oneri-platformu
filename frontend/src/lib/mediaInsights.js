import { getMoodMatch } from './moods';
import { itemKey } from './media';
import { getGenreNames, hasGenre } from './mediaMetadata';
import { GENRE_FILTERS } from './genreFilters';

function getMonthId(value) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return '';
  const isoMonth = value.match(/^(\d{4}-\d{2})/);
  if (isoMonth) return isoMonth[1];
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function summarizeMonthlyHistory(history) {
  if (!Array.isArray(history)) return [];

  const months = new Map();
  history.forEach((entry) => {
    const item = entry?.item;
    const monthId = getMonthId(entry?.watchedAt || entry?.watched_at);
    if (!item || !monthId) return;

    if (!months.has(monthId)) {
      months.set(monthId, {
        id: monthId,
        label: new Intl.DateTimeFormat('tr-TR', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(`${monthId}-01T00:00:00Z`)),
        items: [],
        moods: new Map(),
        genres: new Map(),
      });
    }

    const month = months.get(monthId);
    month.items.push(item);

    const mood = getMoodMatch(item);
    if (mood) {
      const moodSummary = month.moods.get(mood.id) || { mood, count: 0 };
      moodSummary.count += 1;
      month.moods.set(mood.id, moodSummary);
    }

    getGenreNames(item)
      .split(' · ')
      .filter(Boolean)
      .forEach((genre) => month.genres.set(genre, (month.genres.get(genre) || 0) + 1));
  });

  return [...months.values()]
    .sort((a, b) => b.id.localeCompare(a.id))
    .map(({ id, label, items, moods, genres }) => ({
      id,
      label,
      count: items.length,
      mood:
        [...moods.entries()]
          .sort((a, b) => b[1].count - a[1].count)[0]?.[1].mood || null,
      genre: [...genres.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '',
    }));
}

export function rankPopularSeries(catalog, favoriteEntries, genreId = null) {
  const items = new Map();
  const favoriteCounts = new Map();
  const selectedGenre = genreId
    ? GENRE_FILTERS.find((genre) => genre.id === genreId)
    : null;
  if (genreId && !selectedGenre) return [];

  (Array.isArray(catalog) ? catalog : []).forEach((item) => {
    if (
      item?.media_type === 'tv' &&
      item.id != null &&
      (!selectedGenre || hasGenre(item, selectedGenre))
    ) {
      items.set(itemKey(item), item);
    }
  });

  (Array.isArray(favoriteEntries) ? favoriteEntries : []).forEach((entry) => {
    const item = entry?.item;
    if (
      item?.media_type !== 'tv' ||
      item.id == null ||
      (selectedGenre && !hasGenre(item, selectedGenre))
    ) {
      return;
    }
    const key = itemKey(item);
    items.set(key, items.get(key) || item);
    favoriteCounts.set(key, (favoriteCounts.get(key) || 0) + 1);
  });

  return [...items.entries()]
    .sort(([keyA, itemA], [keyB, itemB]) => {
      const favoriteDifference =
        (favoriteCounts.get(keyB) || 0) - (favoriteCounts.get(keyA) || 0);
      if (favoriteDifference) return favoriteDifference;

      const ratingDifference =
        (Number(itemB.vote_average) || 0) - (Number(itemA.vote_average) || 0);
      if (ratingDifference) return ratingDifference;

      return (Number(itemB.popularity) || 0) - (Number(itemA.popularity) || 0);
    })
    .slice(0, 16)
    .map(([, item]) => item);
}
