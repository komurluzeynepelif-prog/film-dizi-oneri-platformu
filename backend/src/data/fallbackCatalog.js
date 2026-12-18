const { matchesSearchText } = require('../utils/searchText');

const FALLBACK_CATALOG = [
  {
    id: 603,
    media_type: 'movie',
    title: 'The Matrix',
    release_date: '1999-03-31',
    genre_ids: [28, 878],
    vote_average: 8.2,
    overview: 'Gerçekliğin sınırlarını sorgulatan bir bilim kurgu ve aksiyon hikâyesi.',
  },
  {
    id: 157336,
    media_type: 'movie',
    title: 'Interstellar',
    release_date: '2014-11-07',
    genre_ids: [12, 18, 878],
    vote_average: 8.4,
    overview: 'İnsanlığın geleceği için yıldızlara uzanan duygusal bir keşif yolculuğu.',
  },
  {
    id: 66573,
    media_type: 'tv',
    name: 'The Good Place',
    first_air_date: '2016-09-19',
    genre_ids: [35, 10765],
    vote_average: 8.0,
    overview: 'İyilik, seçimler ve öteki dünya üzerine neşeli bir komedi.',
  },
  {
    id: 48891,
    media_type: 'tv',
    name: 'Brooklyn Nine-Nine',
    first_air_date: '2013-09-17',
    genre_ids: [35, 80],
    vote_average: 8.2,
    overview: 'Bir polis ekibinin dostluk ve mizahla dolu günlük maceraları.',
  },
  {
    id: 70523,
    media_type: 'tv',
    name: 'Dark',
    first_air_date: '2017-12-01',
    genre_ids: [18, 9648, 10765],
    vote_average: 8.4,
    overview: 'Zaman, aile bağları ve sırlar arasında örülen zihin açıcı bir gizem.',
  },
];

function getFallbackCatalogPage(page = 1) {
  const currentPage = Math.max(1, Number(page) || 1);
  return {
    items: currentPage === 1 ? FALLBACK_CATALOG : [],
    page: currentPage,
    totalPages: 1,
    hasMore: false,
    source: 'fallback',
  };
}

function searchFallbackCatalog(query, page = 1, pageSize = 20, additionalItems = []) {
  const seen = new Set();
  const matches = [...FALLBACK_CATALOG, ...additionalItems].filter((item) => {
    const key = `${item.media_type || 'media'}-${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return [item.title, item.name, item.overview]
      .filter(Boolean)
      .some((value) => matchesSearchText(value, query));
  });
  const currentPage = Math.max(1, Number(page) || 1);
  const start = (currentPage - 1) * pageSize;
  const totalPages = Math.ceil(matches.length / pageSize);

  return {
    results: matches.slice(start, start + pageSize),
    page: currentPage,
    totalPages,
    hasMore: currentPage < totalPages,
    source: 'fallback',
  };
}

module.exports = { getFallbackCatalogPage, searchFallbackCatalog };
