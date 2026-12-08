export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeCompactSearchText(value) {
  return normalizeSearchText(value).replace(/\s/g, '');
}

export function matchesSearchText(value, query) {
  const normalizedQuery = normalizeCompactSearchText(query);
  return Boolean(
    normalizedQuery && normalizeCompactSearchText(value).includes(normalizedQuery)
  );
}
