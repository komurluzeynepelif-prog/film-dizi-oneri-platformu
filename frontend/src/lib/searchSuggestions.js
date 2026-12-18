import { dedupe, getTitle, itemKey } from './media.js';
import {
  normalizeCompactSearchText,
  normalizeSearchText,
} from './searchText.js';

function editDistance(first, second) {
  const row = Array.from({ length: second.length + 1 }, (_, index) => index);

  for (let firstIndex = 1; firstIndex <= first.length; firstIndex += 1) {
    let diagonal = row[0];
    row[0] = firstIndex;

    for (let secondIndex = 1; secondIndex <= second.length; secondIndex += 1) {
      const above = row[secondIndex];
      const substitutionCost =
        first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1;
      row[secondIndex] = Math.min(
        row[secondIndex] + 1,
        row[secondIndex - 1] + 1,
        diagonal + substitutionCost
      );
      diagonal = above;
    }
  }

  return row[second.length];
}

function titleSimilarity(query, title) {
  const compactQuery = normalizeCompactSearchText(query);
  const compactTitle = normalizeCompactSearchText(title);
  if (compactQuery.length < 3 || compactTitle.length < 3) return 0;
  if (compactTitle === compactQuery) return 1;
  if (compactTitle.includes(compactQuery)) return 0.96;
  if (
    compactQuery.includes(compactTitle) &&
    compactTitle.length / compactQuery.length >= 0.72
  ) {
    return 0.88;
  }

  const characterSimilarity =
    1 -
    editDistance(compactQuery, compactTitle) /
      Math.max(compactQuery.length, compactTitle.length);
  const queryWords = normalizeSearchText(query).split(' ').filter(Boolean);
  const titleWords = new Set(normalizeSearchText(title).split(' ').filter(Boolean));
  const matchingWords = queryWords.filter((word) => titleWords.has(word)).length;
  const wordSimilarity =
    queryWords.length > 1 ? (matchingWords / queryWords.length) * 0.78 : 0;

  return Math.max(characterSimilarity, wordSimilarity);
}

export function findTitleSuggestions(query, candidates, excludedItems = [], limit = 5) {
  const excluded = new Set(excludedItems.map((item) => itemKey(item)));

  return dedupe(candidates)
    .filter((item) => !excluded.has(itemKey(item)))
    .map((item) => ({ item, score: titleSimilarity(query, getTitle(item)) }))
    .filter(({ score }) => score >= 0.62)
    .sort(
      (first, second) =>
        second.score - first.score ||
        getTitle(first.item).localeCompare(getTitle(second.item), 'tr-TR')
    )
    .slice(0, limit)
    .map(({ item }) => item);
}
