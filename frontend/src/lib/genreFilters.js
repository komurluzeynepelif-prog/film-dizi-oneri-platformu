import { hasGenre } from './mediaMetadata';

export const GENRE_FILTERS = [
  { id: '53', label: 'Gerilim', aliases: ['thriller', 'suspense'] },
  { id: '10749', label: 'Aşk', aliases: ['romantik', 'romance', 'romantic', 'love'] },
  {
    id: '878',
    label: 'Bilim Kurgu',
    aliases: ['science fiction', 'sci-fi', 'sciencefiction'],
    alternateIds: [10765],
  },
  { id: '18', label: 'Dram', aliases: ['drama'] },
  { id: '35', label: 'Komedi', aliases: ['comedy'] },
  { id: '12', label: 'Macera', aliases: ['adventure'], alternateIds: [10759] },
  { id: '28', label: 'Aksiyon', aliases: ['action'], alternateIds: [10759] },
  { id: '16', label: 'Animasyon', aliases: ['animation', 'anime'] },
  { id: '27', label: 'Korku', aliases: ['horror'] },
  { id: '9648', label: 'Gizem', aliases: ['mystery'] },
  { id: '14', label: 'Fantastik', aliases: ['fantasy'] },
  { id: '80', label: 'Suç', aliases: ['crime'] },
  { id: '10751', label: 'Aile', aliases: ['family'] },
  { id: '99', label: 'Belgesel', aliases: ['documentary'] },
];

export function filterByGenre(items, genreId) {
  if (!genreId) return items;
  const selectedGenre = GENRE_FILTERS.find((genre) => genre.id === genreId);
  if (!selectedGenre || !Array.isArray(items)) return [];
  return items.filter((item) => hasGenre(item, selectedGenre));
}
