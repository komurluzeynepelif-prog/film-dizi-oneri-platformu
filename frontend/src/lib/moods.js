import { API_BASE_URL } from './config';

const LIGHT_MOOD_EXCLUSIONS = {
  excludedGenres: [18, 27, 53, 10752],
  negativeKeywords: [
    'sad',
    'tragedy',
    'tragic',
    'grief',
    'loss',
    'death',
    'murder',
    'depression',
    'sorrow',
    'heartbreak',
    'heartbroken',
    'misery',
    'suffering',
    'üzüntü',
    'hüzün',
    'yas',
    'kayıp',
    'ölüm',
    'trajedi',
    'dram',
    'acı',
    'ayrılık',
    'kalp kırıklığı',
    'hastalık',
    'keder',
    'çaresiz',
    'mutsuz',
    'savaş',
    'intihar',
  ],
};

export const MOODS = [
  {
    id: 'tumu',
    label: 'Tümü',
    emoji: '✦',
    title: 'Her şey',
    description: 'Yeni bir hikâye keşfet.',
    queries: [],
    genres: [],
    keywords: [],
    tint: '#e4b15a',
    quote: 'Yeni bir hikâye, bambaşka bir dünya demek.',
  },
  {
    id: 'mutlu',
    label: 'Mutlu',
    emoji: '☀',
    title: 'Neşeli bir gün için',
    description: 'Güldüren, enerji veren, macera dolu yapımlar.',
    queries: ['comedy', 'adventure', 'feel good', 'family'],
    genres: [35, 12, 10751, 16, 10402, 10762],
    keywords: ['fun', 'friend', 'adventure', 'comedy', 'love', 'journey', 'laugh'],
    ...LIGHT_MOOD_EXCLUSIONS,
    tint: '#e8c55c',
    quote: 'Bugün gülümsemek için küçük bir sebep yeter.',
  },
  {
    id: 'uzgun',
    label: 'Üzgün',
    emoji: '☂',
    title: 'Melankolik bir ruh hâli',
    description: 'Sessiz, düşündüren ve içe dokunan hikâyeler.',
    queries: ['melancholy', 'drama', 'loneliness', 'life'],
    genres: [18, 10749, 36],
    keywords: ['lonely', 'loss', 'memory', 'life', 'grief', 'past', 'alone'],
    tint: '#7295c7',
    quote: 'Bazı hikâyeler hissettiklerine sessizce eşlik eder.',
  },
  {
    id: 'aglamak',
    label: 'Ağlamak İstiyorum',
    emoji: '❍',
    title: 'Bırak gözyaşları aksın',
    description: 'Duygusal dramlar, trajediler ve kalp kıran aşklar.',
    queries: ['emotional', 'tragedy', 'love story', 'drama'],
    genres: [18, 10749, 10752],
    keywords: ['death', 'dying', 'love', 'tragic', 'cancer', 'sacrifice', 'loss', 'heart'],
    tint: '#c87f9d',
    quote: 'Bazen içini dökmek, iyi hissetmenin ilk adımıdır.',
  },
  {
    id: 'gergin',
    label: 'Gergin / Heyecanlı',
    emoji: '⚡',
    title: 'Nefesini tut',
    description: 'Gerilim, aksiyon ve koltuğa çivileyen gizemler.',
    queries: ['thriller', 'action', 'mystery', 'crime'],
    genres: [53, 28, 80, 9648, 27, 10759],
    keywords: ['killer', 'murder', 'chase', 'secret', 'danger', 'escape', 'mystery'],
    tint: '#d9755e',
    quote: 'Bir sonraki sahneyi tahmin etmek zorunda değilsin.',
  },
  {
    id: 'kafa',
    label: 'Kafa Dağıtmalık',
    emoji: '◐',
    title: 'Hiç düşünmeden izle',
    description: 'Hafif, eğlenceli, kafa yormayan seçimler.',
    queries: ['sitcom', 'animation', 'fantasy', 'comedy'],
    genres: [35, 16, 14, 10751, 10764, 10767, 878],
    keywords: ['funny', 'magic', 'party', 'fun', 'world', 'crazy'],
    ...LIGHT_MOOD_EXCLUSIONS,
    tint: '#65a78e',
    quote: 'Biraz uzaklaş; kendine hafif bir hikâye seç.',
  },
  {
    id: 'keyifli',
    label: 'Gülmek / Keyifli',
    emoji: '☺',
    title: 'Neşeli bir mola',
    description: 'İyi hissettiren komediler ve sıcak maceralar.',
    queries: ['comedy', 'feel good comedy', 'family comedy', 'fun'],
    genres: [35, 12, 10751, 16],
    keywords: ['comedy', 'funny', 'friend', 'laugh', 'happy', 'family'],
    ...LIGHT_MOOD_EXCLUSIONS,
    tint: '#e6a75b',
    quote: 'Küçük bir kahkaha, akşamın havasını değiştirebilir.',
  },
  {
    id: 'bilimkurgu',
    label: 'Zihin Açıcı / Bilim Kurgu',
    emoji: '✧',
    title: 'Başka ihtimallerin peşinde',
    description: 'Zamanı, evreni ve gerçekliği sorgulatan yapımlar.',
    queries: ['science fiction', 'sci-fi', 'space', 'time travel'],
    genres: [878, 9648, 14],
    keywords: ['future', 'space', 'time', 'planet', 'memory', 'reality', 'universe'],
    tint: '#8b8ccf',
    quote: 'En iyi sorular, hikâye bittikten sonra başlar.',
  },
];

let activeMoods = MOODS;

export function getMood(id) {
  return activeMoods.find((mood) => mood.id === id) || activeMoods[0];
}

export function moodRelevance(item, mood) {
  const genres = Array.isArray(item.genre_ids) ? item.genre_ids : [];
  if (genres.some((id) => mood.excludedGenres?.includes(id))) return 0;

  const overview =
    typeof item.overview === 'string' ? item.overview.toLocaleLowerCase('tr-TR') : '';
  if (mood.negativeKeywords?.some((keyword) => overview.includes(keyword))) return 0;

  const genreMatches = genres.filter((id) => mood.genres.includes(id)).length;
  const keywordMatches = mood.keywords.filter((keyword) => overview.includes(keyword)).length;
  return genreMatches * 3 + keywordMatches;
}

export function getMoodMatch(item) {
  let bestMood = null;
  let bestScore = 0;

  for (const mood of activeMoods) {
    if (mood.id === 'tumu') continue;
    const score = moodRelevance(item, mood);
    if (score > bestScore) {
      bestMood = mood;
      bestScore = score;
    }
  }

  return bestMood;
}

export function moodScore(item, mood) {
  const relevance = moodRelevance(item, mood);
  if (!relevance) return 0;
  const rating = Math.max(0, Math.min(Number(item.vote_average) || 0, 10));
  return relevance + rating / 100;
}

export function rankForMood(items, mood) {
  return items
    .map((item) => ({ item, score: moodScore(item, mood) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}

export function setRemoteMoodMappings(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return;

  activeMoods = MOODS.map((mood) => {
    const matched = rows.filter((row) => {
      // Admin panelinden eklenen kayıtlar ruh hâlini doğrudan mood_id ile belirtir
      if (row.mood_id) return row.mood_id === mood.id;
      const label = String(row.mood_label || '').toLowerCase();
      const kw = String(row.keyword || '').toLowerCase();
      return (
        (mood.id === 'aglamak' &&
          (label.includes('duygusal') || kw.includes('agla') || kw.includes('ağla'))) ||
        (mood.id === 'keyifli' &&
          (label.includes('komedi') || kw.includes('gul') || kw.includes('gül'))) ||
        (mood.id === 'gergin' &&
          (label.includes('aksiyon') || label.includes('gerilim') || kw.includes('heyecan')))
      );
    });

    if (!matched.length) return mood;

    const dbGenres = matched.flatMap((row) =>
      Array.isArray(row.genre_ids) ? row.genre_ids.map(Number).filter(Boolean) : []
    );
    const dbKeywords = matched
      .map((row) => String(row.keyword || '').toLocaleLowerCase('tr-TR').trim())
      .filter(Boolean);

    return {
      ...mood,
      genres: Array.from(new Set([...mood.genres, ...dbGenres])),
      keywords: Array.from(new Set([...mood.keywords, ...dbKeywords])),
    };
  });
}

export async function loadMoodsFromApi() {
  try {
    const res = await fetch(`${API_BASE_URL}/discovery/moods`);
    if (!res.ok) return activeMoods;
    const data = await res.json();
    if (Array.isArray(data?.moods)) {
      setRemoteMoodMappings(data.moods);
    }
  } catch {
    // Bağlantı kesilirse sabit MOODS listesi korunur
  }
  return activeMoods;
}