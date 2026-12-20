import { useEffect, useState } from 'react';
import { deleteRating, fetchRating, saveRating } from '../api/interactions';

export default function MediaRating({
  tmdbId,
  mediaType,
  title,
  token,
  authenticated = false,
  onRequireAuth,
}) {
  const [loadedRating, setLoadedRating] = useState({ key: '', rating: null, error: '' });
  const [saving, setSaving] = useState(false);
  const ratingKey = `${mediaType}:${tmdbId}:${token || ''}`;
  const rating = loadedRating.key === ratingKey ? loadedRating.rating : null;
  const error = loadedRating.key === ratingKey ? loadedRating.error : '';
  const loading = authenticated && Boolean(token) && loadedRating.key !== ratingKey;
  const validMedia = Number.isInteger(Number(tmdbId)) && Number(tmdbId) > 0;

  useEffect(() => {
    if (!authenticated || !token || !validMedia) return undefined;

    const controller = new AbortController();
    fetchRating(tmdbId, mediaType, token, controller.signal)
      .then((savedRating) => {
        setLoadedRating({
          key: ratingKey,
          rating: Number(savedRating?.stars) || null,
          error: '',
        });
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') return;
        if (loadError?.status === 401) onRequireAuth?.();
        setLoadedRating({
          key: ratingKey,
          rating: null,
          error: loadError instanceof Error ? loadError.message : 'Puan yüklenemedi.',
        });
      });

    return () => controller.abort();
  }, [authenticated, mediaType, onRequireAuth, ratingKey, tmdbId, token, validMedia]);

  async function handleRate(value) {
    if (!authenticated || !token) {
      onRequireAuth?.();
      return;
    }

    setSaving(true);
    try {
      const savedRating = await saveRating({
        tmdbId,
        mediaType,
        title,
        stars: value,
        token,
      });
      setLoadedRating({ key: ratingKey, rating: Number(savedRating?.stars) || value, error: '' });
    } catch (saveError) {
      if (saveError?.status === 401) onRequireAuth?.();
      setLoadedRating({
        key: ratingKey,
        rating,
        error: saveError instanceof Error ? saveError.message : 'Puan kaydedilemedi.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (!authenticated || !token) {
      onRequireAuth?.();
      return;
    }

    setSaving(true);
    try {
      await deleteRating(tmdbId, mediaType, token);
      setLoadedRating({ key: ratingKey, rating: null, error: '' });
    } catch (deleteError) {
      if (deleteError?.status === 401) onRequireAuth?.();
      setLoadedRating({
        key: ratingKey,
        rating,
        error: deleteError instanceof Error ? deleteError.message : 'Puan kaldırılamadı.',
      });
    } finally {
      setSaving(false);
    }
  }

  const disabled = loading || saving || (authenticated && !validMedia);

  return (
    <section className="personal-rating" aria-labelledby="personal-rating-title">
      <div className="personal-rating-heading">
        <div>
          <p className="kicker">Kendi puanın</p>
          <h3 id="personal-rating-title">Bu yapımı nasıl buldun?</h3>
        </div>
        {rating !== null && <span className="personal-rating-value">{rating}/10</span>}
      </div>
      <div className="personal-rating-stars" role="group" aria-label="1 ile 10 arasında puan ver">
        {Array.from({ length: 10 }, (_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              className={rating !== null && value <= rating ? 'is-rated' : ''}
              aria-label={`${value} üzerinden 10 puan`}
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
