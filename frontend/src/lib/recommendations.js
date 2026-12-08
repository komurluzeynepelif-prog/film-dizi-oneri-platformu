import { dedupe, itemKey } from './media';
import { getMood, MOODS, moodRelevance } from './moods';

function recentHistory(history) {
  return [...history].sort((a, b) => b.watchedAt.localeCompare(a.watchedAt));
}

export function suggestedMoods(history) {
  if (!history.length) return [];

  const recent = recentHistory(history);
  return MOODS.filter((mood) => mood.id !== 'tumu')
    .map((mood) => ({
      mood,
      score: recent.reduce(
        (sum, entry, index) =>
          sum + moodRelevance(entry.item, mood) / (1 + index * 0.15),
        0
      ),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

export function personalizedRecommendations(items, history, moodId = 'tumu') {
  if (!history.length) return [];

  const watched = new Set(history.map((entry) => itemKey(entry.item)));
  const genreAffinity = new Map();

  recentHistory(history).forEach((entry, index) => {
    (entry.item.genre_ids || []).forEach((genre) => {
      genreAffinity.set(
        genre,
        (genreAffinity.get(genre) || 0) + 1 / (1 + index * 0.15)
      );
    });
  });

  const mood = getMood(moodId);
  return dedupe(items)
    .filter((item) => !watched.has(itemKey(item)))
    .map((item) => {
      const moodMatch = mood.id === 'tumu' ? 0 : moodRelevance(item, mood);
      const tasteMatch = (item.genre_ids || []).reduce(
        (score, genre) => score + (genreAffinity.get(genre) || 0),
        0
      );
      return {
        item,
        moodMatch,
        tasteMatch,
        score: tasteMatch * 4 + moodMatch + (Number(item.vote_average) || 0) / 10,
      };
    })
    .filter(
      ({ moodMatch, tasteMatch }) =>
        (mood.id === 'tumu' || moodMatch > 0) && tasteMatch > 0
    )
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}

export function getRecommendationNote(item, moodId, history) {
  const mood = getMood(moodId);
  if (mood.id !== 'tumu' && moodRelevance(item, mood) > 0) {
    return `${mood.label} moduna uygun`;
  }

  const genres = new Set(item.genre_ids || []);
  const matchesHistory = history.some((entry) =>
    (entry.item.genre_ids || []).some((genre) => genres.has(genre))
  );
  if (matchesHistory) return 'İzlediklerinle benzer türde';
  return '';
}
