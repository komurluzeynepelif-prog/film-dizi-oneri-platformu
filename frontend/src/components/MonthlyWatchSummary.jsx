import { useEffect, useMemo, useRef, useState } from 'react';
import { getTitle, itemKey } from '../lib/media';
import { getMoodMatch } from '../lib/moods';
import { getGenreNames } from '../lib/mediaMetadata';
import { fetchRatings } from '../api/interactions';

const NOTE_STORAGE_PREFIX = 'moodflix_personal_note_v1_';
const PERIOD_LENGTH = 30 * 24 * 60 * 60 * 1000;
const EMPTY_RATINGS = [];

function getEntryTime(entry, dateKeys) {
  for (const key of dateKeys) {
    const value = entry?.[key];
    if (typeof value !== 'string') continue;
    const timestamp = Date.parse(value);
    if (Number.isFinite(timestamp)) return timestamp;
  }
  return 0;
}

function isWithinPeriod(entry, dateKeys, start, end) {
  const timestamp = getEntryTime(entry, dateKeys);
  return timestamp >= start && timestamp <= end;
}

function formatPeriod(start, end) {
  const formatter = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  });
  return `${formatter.format(new Date(start))} – ${formatter.format(new Date(end))}`;
}

function buildWrappedData({
  history,
  favoriteEntries,
  knownItems,
  ratings,
  ratingError,
  authenticated,
  periodStart,
}) {
  const now = Date.now();
  const start = Number.isFinite(periodStart) ? periodStart : now - PERIOD_LENGTH;
  const watchedEntries = history.filter((entry) =>
    isWithinPeriod(entry, ['watchedAt', 'watched_at'], start, now)
  );
  const favoritedEntries = favoriteEntries.filter((entry) =>
    isWithinPeriod(entry, ['favoritedAt', 'favorited_at'], start, now)
  );
  const itemMap = new Map();
  [...watchedEntries, ...favoritedEntries].forEach((entry) => {
    if (entry?.item?.id != null) itemMap.set(itemKey(entry.item), entry.item);
  });

  const ratingCandidates = new Map();
  knownItems.forEach((item) => {
    if (item?.id != null) ratingCandidates.set(itemKey(item), item);
  });

  const notedItems = [];
  const topRatings = [];
  let noteStorageError = '';
  if (authenticated) {
    try {
      ratingCandidates.forEach((item, key) => {
        const note = window.localStorage.getItem(`${NOTE_STORAGE_PREFIX}${key}`);
        if (note?.trim()) {
          notedItems.push(item);
          itemMap.set(key, item);
        }
      });
    } catch {
      noteStorageError = 'Kişisel notların tarayıcıdan okunamadı; diğer özet bilgileri gösteriliyor.';
    }
  }

  ratings.forEach((savedRating) => {
    const key = itemKey({
      id: Number(savedRating.tmdb_id),
      media_type: savedRating.media_type,
    });
    const item = ratingCandidates.get(key);
    const rating = Number(savedRating.stars);
    if (item && Number.isInteger(rating) && rating >= 1 && rating <= 10) {
      topRatings.push({ item, rating });
    }
  });

  const items = [...itemMap.values()];
  const moods = new Map();
  const genres = new Map();
  items.forEach((item) => {
    const mood = getMoodMatch(item);
    if (mood) {
      const current = moods.get(mood.id) || { mood, count: 0 };
      current.count += 1;
      moods.set(mood.id, current);
    }
    getGenreNames(item)
      .split(' · ')
      .filter(Boolean)
      .forEach((genre) => genres.set(genre, (genres.get(genre) || 0) + 1));
  });

  topRatings.sort((a, b) => b.rating - a.rating);
  const featuredMood = [...moods.values()].sort((a, b) => b.count - a.count)[0] || null;
  const featuredGenre = [...genres.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';

  return {
    periodLabel: formatPeriod(start, now),
    itemCount: items.length,
    watchedCount: watchedEntries.length,
    favoriteCount: favoritedEntries.length,
    notedCount: notedItems.length,
    featuredMood,
    featuredGenre,
    topRating: topRatings[0] || null,
    storageError: [noteStorageError, ratingError].filter(Boolean).join(' '),
  };
}

function StorySlides({ data, slide, onSlideChange, isModal, onClose }) {
  const slides = [
    {
      kicker: 'Ruh hâli radarın',
      title: 'Bu ay en çok şu moddaydın…',
      value: data.featuredMood
        ? `${data.featuredMood.mood.emoji} ${data.featuredMood.mood.label}`
        : 'Her moda biraz yer var.',
      detail: data.featuredMood
        ? `${data.featuredMood.count} seçiminde bu ruh hâlinin izleri vardı${data.featuredGenre ? ` · öne çıkan tür ${data.featuredGenre}` : ''}.`
        : 'Bu dönem tek bir duygu öne çıkmadı. Sıradaki hikâyen seni şaşırtsın.',
      icon: '✦',
    },
    {
      kicker: 'Kişisel favorin',
      title: 'En yüksek puanı şu yapıma verdin…',
      value: data.topRating ? getTitle(data.topRating.item) : 'Henüz puanlama yok.',
      detail: data.topRating
        ? `${data.topRating.rating}/10 verdin. Belli ki sende özel bir yeri var.`
        : 'Bir yapımın detaylarından kendi puanını ver; bir sonraki özette burada parlasın.',
      icon: data.topRating ? `${data.topRating.rating}/10` : '★',
    },
    {
      kicker: 'Perdenin ardında',
      title: 'Şu kadar film ve diziyle zaman geçirdin…',
      value: String(data.itemCount),
      detail: `${data.watchedCount} izlenen · ${data.favoriteCount} favoriye eklenen · ${data.notedCount} not düşülen`,
      icon: '▶',
    },
  ];
  const current = slides[slide];

  return (
    <div className={`wrapped-deck${isModal ? ' wrapped-deck--modal' : ''}`}>
      <article
        className={`wrapped-slide wrapped-slide--${slide + 1}`}
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="wrapped-slide-art" aria-hidden="true">
          <span>{current.icon}</span>
          <i />
          <i />
          <i />
        </div>
        <div className="wrapped-slide-copy">
          <p className="kicker">{current.kicker}</p>
          <h2>{current.title}</h2>
          <strong className="wrapped-slide-value">{current.value}</strong>
          <p className="wrapped-slide-detail">{current.detail}</p>
        </div>
      </article>

      <div className="wrapped-controls">
        <button
          type="button"
          className="btn btn-ghost wrapped-nav-button"
          onClick={() => onSlideChange(Math.max(0, slide - 1))}
          disabled={slide === 0}
        >
          Geri
        </button>
        <div className="wrapped-progress" aria-label="Özet slaytları">
          {slides.map((entry, index) => (
            <button
              type="button"
              key={entry.kicker}
              className={`wrapped-progress-dot${index === slide ? ' is-active' : ''}`}
              aria-label={`${index + 1}. slayta git`}
              aria-current={index === slide ? 'step' : undefined}
              onClick={() => onSlideChange(index)}
            />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-red wrapped-nav-button"
          onClick={() => onSlideChange(slide === slides.length - 1 ? 0 : slide + 1)}
        >
          {slide === slides.length - 1 ? 'Başa dön' : 'İleri'}
        </button>
      </div>

      <div className="wrapped-footer">
        <button
          type="button"
          className="wrapped-replay"
          onClick={() => onSlideChange(0)}
        >
          ↺ Tekrar Aç / Önizle
        </button>
        {isModal && (
          <button type="button" className="wrapped-close-link" onClick={onClose}>
            Kapat
          </button>
        )}
      </div>
    </div>
  );
}

export default function MonthlyWatchSummary({
  history = [],
  favoriteEntries = [],
  knownItems = [],
  token,
  periodStart,
  loading,
  authenticated,
  error,
  onSignIn,
  isModal = false,
  onClose,
}) {
  const [slide, setSlide] = useState(0);
  const [ratingState, setRatingState] = useState({ token: '', ratings: [], error: '' });
  const closeButtonRef = useRef(null);
  useEffect(() => {
    if (!authenticated || !token) return undefined;
    const controller = new AbortController();
    fetchRatings(token, controller.signal)
      .then((ratings) => setRatingState({ token, ratings, error: '' }))
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') return;
        setRatingState({
          token,
          ratings: [],
          error: loadError instanceof Error ? loadError.message : 'Puanlar yüklenemedi.',
        });
      });
    return () => controller.abort();
  }, [authenticated, token]);

  const ratings = ratingState.token === token ? ratingState.ratings : EMPTY_RATINGS;
  const ratingError = ratingState.token === token ? ratingState.error : '';
  const data = useMemo(
    () =>
      buildWrappedData({
        history: Array.isArray(history) ? history : [],
        favoriteEntries: Array.isArray(favoriteEntries) ? favoriteEntries : [],
        knownItems: Array.isArray(knownItems) ? knownItems : [],
        ratings,
        ratingError,
        authenticated,
        periodStart,
      }),
    [authenticated, favoriteEntries, history, knownItems, periodStart, ratingError, ratings]
  );

  useEffect(() => {
    if (!isModal) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.();
      if (event.key === 'ArrowRight') setSlide((current) => (current + 1) % 3);
      if (event.key === 'ArrowLeft') setSlide((current) => Math.max(0, current - 1));
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModal, onClose]);

  const summaryContent = loading ? (
    <p className="wrapped-message" aria-live="polite">Özetin hazırlanıyor…</p>
  ) : error ? (
    <p className="wrapped-message is-error" role="alert">{error}</p>
  ) : !authenticated ? (
    <div className="wrapped-message wrapped-signin">
      <p>Bu hikâye sana özel. Giriş yapınca izlediklerin burada canlanacak.</p>
      <button type="button" className="btn btn-red" onClick={onSignIn}>
        Giriş yap
      </button>
    </div>
  ) : (
    <>
      {data.storageError && (
        <p className="wrapped-storage-warning" role="status">{data.storageError}</p>
      )}
      <StorySlides
        data={data}
        slide={slide}
        onSlideChange={setSlide}
        isModal={isModal}
        onClose={onClose}
      />
    </>
  );

  if (isModal) {
    return (
      <div className="wrapped-modal-layer">
        <button
          type="button"
          className="wrapped-modal-backdrop"
          aria-label="Aylık özeti kapat"
          onClick={onClose}
        />
        <section
          className="wrapped-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wrapped-modal-title"
        >
          <header className="wrapped-modal-heading">
            <div>
              <p className="kicker">MOODFLIX · 30 GÜNLÜK HİKÂYEN</p>
              <p className="wrapped-period">{data.periodLabel}</p>
            </div>
            <button
              type="button"
              className="wrapped-modal-close"
              onClick={onClose}
              ref={closeButtonRef}
              aria-label="Aylık özeti kapat"
            >
              ×
            </button>
          </header>
          <h1 className="sr-only" id="wrapped-modal-title">Aylık izleme özeti</h1>
          {summaryContent}
        </section>
      </div>
    );
  }

  return (
    <section className="wrap flow monthly-summary-page" aria-labelledby="monthly-summary-title">
      <header className="monthly-summary-page-heading">
        <div>
          <p className="kicker">Senin izleme günlüğün</p>
          <h1 id="monthly-summary-title">Aylık İzleme Özeti</h1>
          <p className="wrapped-period">30 günlük dönem · {data.periodLabel}</p>
        </div>
        <span className="wrapped-cover-mark" aria-hidden="true">✦</span>
      </header>
      {summaryContent}
    </section>
  );
}
