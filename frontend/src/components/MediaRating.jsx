import { useEffect, useState } from 'react';
import { fetchRating, saveRating, deleteRating } from '../api/userLists';

function readFallbackToken() {
  return (
    window.localStorage.getItem('token') ||
    window.localStorage.getItem('authToken') ||
    window.localStorage.getItem('accessToken') ||
    ''
  );
}

function parseMediaKey(mediaKey) {
  if (typeof mediaKey === 'string') {
    const match = mediaKey.match(/^(movie|tv)[-_:](\d+)$/);
    if (match) {
      return { mediaType: match[1], tmdbId: Number(match[2]) };
    }
  }
  return { mediaType: 'movie', tmdbId: Number(mediaKey) };
}

export default function MediaRating({
  mediaKey,
  tmdbId: tmdbIdProp,
  mediaType: mediaTypeProp,
  token: tokenProp,
  authenticated = false,
  onRequireAuth,
}) {
  const parsed = parseMediaKey(mediaKey);
  const tmdbId = Number(tmdbIdProp ?? parsed.tmdbId);
  const mediaType = mediaTypeProp === 'tv' || mediaTypeProp === 'movie' ? mediaTypeProp : parsed.mediaType;
  const token = tokenProp || readFallbackToken();

  const [rating, setRating] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authenticated || !Number.isInteger(tmdbId) || tmdbId <= 0) {
      setRating(null);
      setError('');
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchRating(tmdbId, mediaType, token, controller.signal)
      .then((saved) => {
        setRating(typeof saved?.stars === 'number' ? saved.stars : null);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        if (err?.status === 401) {
          onRequireAuth?.();
          return;
        }
        setError(err?.message || 'Puan yüklenemedi.');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [authenticated, mediaType, onRequireAuth, tmdbId, token]);

  async function handleRate(value) {
    if (!authenticated) {
      onRequireAuth?.();
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = await saveRating(tmdbId, mediaType, value, token);
      setRating(saved?.stars ?? value);
    } catch (err) {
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
    } catch (err) {
      if (err?.status === 401) {
        onRequireAuth?.();
        return;
      }
      setError(err?.message || 'Puan kaldırılamadı.');
    } finally {
      setSaving(false);
    }
  }

  const disabled = authenticated && (loading || saving || !Number.isInteger(tmdbId) || tmdbId <= 0);

  return (
    <section className="personal-rating" aria-labelledby="personal-rating-title">
      <div className="personal-rating-heading">
        <div>
          <p className="kicker">Kendi puanın</p>
          <h3 id="personal-rating-title">Bu yapımı nasıl buldun?</h3>
        </div>
        {rating !== null && <span className="personal-rating-value">{rating}/5</span>}
      </div>
      <div className="personal-rating-stars" role="group" aria-label="1 ile 5 arasında puan ver">
        {Array.from({ length: 5 }, (_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              className={rating !== null && value <= rating ? 'is-rated' : ''}
              aria-label={`${value} üzerinden 5 puan`}
              aria-pressed={rating === value}
              disabled={disabled}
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
            ? 'Puan vermek için bir yıldız seç.'
            : loading
              ? 'Puan yükleniyor...'
              : rating !== null
                ? `${rating}/5 puan verdin.`
                : '1–5 arasında yıldız seçerek puan ver.'}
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