import { useState } from 'react';
import { deleteReview, readReviews, writeReviews } from './reviewStorage';

function createReviewId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatReviewDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function ReviewSection({
  mediaKey,
  userId,
  authenticated = false,
  onRequireAuth,
}) {
  const [initialState] = useState(() => {
    if (!authenticated) {
      return { reviews: [], error: '', storageReady: false };
    }

    try {
      return { reviews: readReviews(userId, mediaKey), error: '', storageReady: true };
    } catch {
      return {
        reviews: [],
        error: 'Yorumlar yüklenemedi. Tarayıcı depolama alanına şu anda erişilemiyor.',
        storageReady: false,
      };
    }
  });
  const [reviews, setReviews] = useState(initialState.reviews);
  const [text, setText] = useState('');
  const [error, setError] = useState(initialState.error);
  const [storageReady, setStorageReady] = useState(initialState.storageReady);

  function handleSubmit(event) {
    event.preventDefault();
    if (!authenticated) {
      onRequireAuth();
      return;
    }

    const trimmedText = text.trim();
    if (!trimmedText) return;

    const review = {
      id: createReviewId(),
      text: trimmedText,
      createdAt: new Date().toISOString(),
    };
    const updatedReviews = [...reviews, review];

    try {
      writeReviews(userId, mediaKey, updatedReviews);
      setReviews(updatedReviews);
      setText('');
      setError('');
      setStorageReady(true);
    } catch {
      setError('Yorum kaydedilemedi. Tarayıcı depolama alanını kontrol edip yeniden deneyin.');
    }
  }

  function handleDelete(reviewId) {
    if (!authenticated) {
      onRequireAuth();
      return;
    }

    try {
      setReviews(deleteReview(userId, mediaKey, reviewId));
      setError('');
    } catch {
      setError('Yorum silinemedi. Tarayıcı depolama alanını kontrol edip yeniden deneyin.');
    }
  }

  return (
    <section className="review-section" aria-labelledby="reviews-title">
      <div className="review-heading">
        <div>
          <p className="kicker">Kendi notların</p>
          <h3 id="reviews-title">Yorumlarım</h3>
        </div>
        <span className="review-count">{reviews.length}</span>
      </div>
      <form className="review-form" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="review-input">
          Bu içerik için yorumun
        </label>
        <textarea
          id="review-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Bu film ya da dizi sende nasıl bir iz bıraktı?"
          rows={3}
          maxLength={1000}
          disabled={authenticated && !storageReady}
        />
        <div className="review-form-footer">
          <span>{text.length}/1000</span>
          <button
            type="submit"
            className="btn btn-gold"
            disabled={!text.trim() || (authenticated && !storageReady)}
          >
            Yorum ekle
          </button>
        </div>
      </form>
      {error && (
        <p className="review-error" role="alert">
          {error}
        </p>
      )}
      {reviews.length ? (
        <ul className="review-list">
          {reviews.map((review) => (
            <li className="review-item" key={review.id}>
              <div className="review-item-heading">
                <time dateTime={review.createdAt}>{formatReviewDate(review.createdAt)}</time>
                <button
                  type="button"
                  className="review-delete"
                  onClick={() => handleDelete(review.id)}
                  aria-label="Yorumu sil"
                  disabled={!storageReady}
                >
                  Sil
                </button>
              </div>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="review-empty">Henüz yorum eklemedin.</p>
      )}
    </section>
  );
}
