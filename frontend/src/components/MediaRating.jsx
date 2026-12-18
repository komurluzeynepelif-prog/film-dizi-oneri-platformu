import { useState } from 'react';

const RATING_STORAGE_PREFIX = 'moodflix_personal_rating_v1_';
const RATING_STORAGE_ERROR = 'Puan kaydedilemedi. Tarayıcı depolama alanını kontrol edip yeniden deneyin.';
const INVALID_RATING_ERROR = 'Kaydedilmiş puanın biçimi geçersiz.';

function getRatingStorageKey(mediaKey) {
  return `${RATING_STORAGE_PREFIX}${mediaKey}`;
}

function readRating(mediaKey) {
  const stored = window.localStorage.getItem(getRatingStorageKey(mediaKey));
  if (stored === null) return null;

  const value = Number(stored);
  if (!Number.isInteger(value) || value < 1 || value > 10) {
    throw new Error(INVALID_RATING_ERROR);
  }
  return value;
}

export default function MediaRating({ mediaKey, authenticated = false, onRequireAuth }) {
  const [initialState] = useState(() => {
    if (!authenticated) {
      return { rating: null, error: '', storageReady: false };
    }

    try {
      return { rating: readRating(mediaKey), error: '', storageReady: true };
    } catch (error) {
      const invalidSavedRating = error instanceof Error && error.message === INVALID_RATING_ERROR;
      return {
        rating: null,
        error: invalidSavedRating
          ? INVALID_RATING_ERROR
          : 'Puan yüklenemedi. Tarayıcı depolama alanına şu anda erişilemiyor.',
        storageReady: invalidSavedRating,
      };
    }
  });
  const [rating, setRating] = useState(initialState.rating);
  const [error, setError] = useState(initialState.error);
  const [storageReady, setStorageReady] = useState(initialState.storageReady);
  const storageKey = getRatingStorageKey(mediaKey);

  function handleRate(value) {
    if (!authenticated) {
      onRequireAuth();
      return;
    }

    try {
      window.localStorage.setItem(storageKey, String(value));
      setRating(value);
      setError('');
      setStorageReady(true);
    } catch {
      setError(RATING_STORAGE_ERROR);
    }
  }

  function handleClear() {
    if (!authenticated) {
      onRequireAuth();
      return;
    }

    try {
      window.localStorage.removeItem(storageKey);
      setRating(null);
      setError('');
      setStorageReady(true);
    } catch {
      setError(RATING_STORAGE_ERROR);
    }
  }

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
              disabled={authenticated && !storageReady}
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
            : rating !== null
              ? `${rating}/10 puan verdin.`
              : '1–10 arasında yıldız seçerek puan ver.'}
        </p>
        {rating !== null && (
          <button
            type="button"
            className="personal-rating-clear"
            onClick={handleClear}
            disabled={!storageReady}
          >
            Puanı kaldır
          </button>
        )}
      </div>
      {error && <p className="review-error" role="alert">{error}</p>}
    </section>
  );
}
