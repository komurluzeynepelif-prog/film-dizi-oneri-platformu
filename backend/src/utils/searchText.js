function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeCompactSearchText(value) {
  return normalizeSearchText(value).replace(/\s/g, '');
}

function matchesSearchText(value, query) {
  const normalizedQuery = normalizeCompactSearchText(query);
  return Boolean(
    normalizedQuery && normalizeCompactSearchText(value).includes(normalizedQuery)
  );
}

function getSearchQueryVariants(query) {
  const trimmed = String(query ?? '').trim();
  const variants = [trimmed, normalizeSearchText(trimmed), normalizeCompactSearchText(trimmed)];
  const seen = new Set();

  return variants.filter((variant) => {
    if (!variant) return false;
    const key = variant.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  normalizeSearchText,
  normalizeCompactSearchText,
  matchesSearchText,
  getSearchQueryVariants,
};
