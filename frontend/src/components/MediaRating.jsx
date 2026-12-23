import { useEffect, useState } from 'react';
import { fetchRating, saveRating, deleteRating } from '../api/userLists';
import { getPersonalStorageKey, RATING_STORAGE_PREFIX } from '../lib/personalStorage';

const MAX_STARS = 10;

function parseMediaKey(mediaKey) {
  if (typeof mediaKey === 'string') {
    const match = mediaKey.match(/^(movie|tv)[-_:](\d+)$/);
    if (match) {
      return { mediaType: match[1], tmdbId: Number(match[2]) };
    }
  }
  return { mediaType: 'movie', tmdbId: Number(mediaKey) };
}

// Puan hesaba (veritabanına) kaydedilir. Aylık özet puanları tarayıcıdan okuduğu için
// aynı değer kullanıcıya özel anahtarla tarayıcıya da yazılır.
function mirrorRating(userId, mediaKey, value) {
  try {
    const key = getPersonalStorageKey(RATING_STORAGE_PREFIX, userId, mediaKey);
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(value));
  } catch {
    // Tarayıcı depolaması kapalıysa yalnızca aylık özet etkilenir
  }
}

function readMirroredRating(userId, mediaKey) {
  try {
    const value = Number(
      window.localStorage.getItem(getPersonalStorageKey(RATING_STORAGE_PREFIX, userId, mediaKey))
    );
    return Number.isInteger(value) && value >= 1 && value <= MAX_STARS ? value : null;
  } catch {
    return null;
  }
}

export default function MediaRating({
  mediaKey,
  userId,
  token,
  title,
  authenticated = false,
  onRequireAuth,
}) {
  const { tmdbId, mediaType } = parseMediaKey(mediaKey);
  const validId = Number.isInteger(tmdbId) && tmdbId > 0;

  const [rating, setRating] = useState(() =>
    authenticated ? readMirroredRating(userId, mediaKey) : null
  );
  const [hover, setHover] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authenticated || !token || !validId) return undefined;

    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchRating(tmdbId, mediaType, token, controller.signal)
      .then((saved) => {
        if (typeof saved?.stars === 'number') {
          setRating(saved.stars);
          mirrorRating(userId, mediaKey, saved.stars);
        } else {
          // Hesapta puan yok ama tarayıcıda eski bir puan varsa hesaba taşı
          const local = readMirroredRating(userId, mediaKey);
          if (local !== null) {
            saveRating(tmdbId, mediaType, local, token, title).catch(() => {});
          }
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Puan yüklenemedi.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [authenticated, mediaKey, mediaType, tmdbId, token, userId, validId, title]);

  async function handleRate(value) {
    if (!authenticated) {
      onRequireAuth?.();
      return;
    }

    const previous = rating;
    setRating(value);
    setSaving(true);
    setError('');
    try {
      const saved = await saveRating(tmdbId, mediaType, value, token, title);
      const stars = saved?.stars ?? value;
      setRating(stars);
      mirrorRating(userId, mediaKey, stars);
    } catch (err) {
      setRating(previous);
      if (err?.status === 401) {
        onRequireAuth?.();
        return;
      }
      setError(err?.message || 'Puan kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (!authenticated) {
      onRequireAuth?.();
      return;
    }

    setSaving(true);
    setError('');
    try {
      await deleteRating(tmdbId, mediaType, token);
      setRating(null);
      mirrorRating(userId, mediaKey, null);
    } catch (err) {
      setError(err?.message || 'Puan kaldırılamadı.');
    } finally {
      setSaving(false);
    }
  }

  const disabled = authenticated && (saving || !validId);
  const shown = hover ?? rating;

  return (
    <section className="personal-rating" aria-labelledby="personal-rating-title">
      <div className="personal-rating-heading">
        <div>
          <p className="kicker">Kendi puanın</p>
          <h3 id="personal-rating-title">Bu yapımı nasıl buldun?</h3>
        </div>
        {rating !== null && <span className="personal-rating-value">{rating}/10</span>}
      </div>
      <div
        className="personal-rating-stars"
        role="group"
        aria-label="1 ile 10 arasında puan ver"
        onMouseLeave={() => setHover(null)}
      >
        {Array.from({ length: MAX_STARS }, (_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              className={shown !== null && value <= shown ? 'is-rated' : ''}
              aria-label={`10 üzerinden ${value} puan`}
              aria-pressed={rating === value}
              disabled={disabled}
              onMouseEnter={() => setHover(value)}
              onFocus={() => setHover(value)}
              onBlur={() => setHover(null)}
              onClick={() => handleRate(value)}
            >
              <span aria-hidden="true">★</span>
            </button>
          );
        })}
      </div>
      <div className="personal-rating-footer">
        <p>
          {!authenticated
            ? 'Puan vermek için giriş yap.'
            : loading && rating === null
              ? 'Puan yükleniyor...'
              : rating !== null
                ? `${rating}/10 puan verdin.`
                : '1–10 arasında yıldız seçerek puan ver.'}
        </p>
        {rating !== null && (
          <button
            type="button"
            className="personal-rating-clear"
            onClick={handleClear}
            disabled={disabled}
          >
            Puanı kaldır
          </button>
        )}
      </div>
      {error && <p className="review-error" role="alert">{error}</p>}
    </section>
  );
}
