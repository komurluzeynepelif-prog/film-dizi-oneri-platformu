export const IMAGE = {
  poster: 'https://image.tmdb.org/t/p/w500',
  backdrop: 'https://image.tmdb.org/t/p/w1280',
};

export function normalizeList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeItem).filter(Boolean);
}

export function normalizeItem(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.media_type === 'person') return null;

  let mediaType = item.media_type;
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    if (item.name && !item.title) mediaType = 'tv';
    else if (item.title || item.release_date) mediaType = 'movie';
    else return null;
  }

  return { ...item, media_type: mediaType };
}

export function getTitle(item) {
  return item?.title || item?.name || 'Başlıksız';
}

export function getYear(item) {
  const date = item?.release_date || item?.first_air_date || '';
  return date ? String(date).slice(0, 4) : '';
}

export function getTypeLabel(item) {
  return item?.media_type === 'tv' ? 'Dizi' : 'Film';
}

export function getRating(item) {
  const value = Number(item?.vote_average);
  if (!Number.isFinite(value) || value <= 0) return '';
  return value.toFixed(1);
}

export function scoreTone(rating) {
  const value = Number(rating);
  if (value >= 7.5) return 'is-high';
  if (value >= 6) return 'is-mid';
  return 'is-low';
}

export function formatDate(value) {
  if (!value) return '';
  const [year, month, day] = String(value).split('-').map(Number);
  if (!year || !month || !day) return '';
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getInitials(title) {
  const parts = String(title || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (!parts.length) return '·';
  return parts.map((part) => part[0]).join('').toLocaleUpperCase('tr-TR');
}

export function itemKey(item, index) {
  return `${item.media_type || 'media'}-${item.id ?? index}`;
}

export function dedupe(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = itemKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
