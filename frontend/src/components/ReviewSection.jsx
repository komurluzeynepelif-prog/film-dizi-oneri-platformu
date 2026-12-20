import { useEffect, useState } from 'react';
import { createReview, deleteReview, fetchReviews } from '../api/interactions';

function formatReviewDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function ReviewSection({
  tmdbId,
  mediaType,
  title,
  token,
  authenticated = false,
  onRequireAuth,
}) {
  const [loadedReviews, setLoadedReviews] = useState({ key: '', reviews: [], error: '' });
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const reviewKey = `${mediaType}:${tmdbId}:${token || ''}`;
  const reviews = loadedReviews.key === reviewKey ? loadedReviews.reviews : [];
  const error = loadedReviews.key === reviewKey ? loadedReviews.error : '';
  const loading = authenticated && Boolean(token) && loadedReviews.key !== reviewKey;
  const validMedia = Number.isInteger(Number(tmdbId)) && Number(tmdbId) > 0;

  useEffect(() => {
    if (!authenticated || !token || !validMedia) return undefined;

    const controller = new AbortController();
    fetchReviews(tmdbId, mediaType, token, controller.signal)
      .then((savedReviews) => setLoadedReviews({ key: reviewKey, reviews: savedReviews, error: '' }))
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') return;
        if (loadError?.status === 401) onRequireAuth?.();
        setLoadedReviews({
          key: reviewKey,
          reviews: [],
          error: loadError instanceof Error ? loadError.message : 'Yorumlar yüklenemedi.',
        });
      });

    return () => controller.abort();
  }, [authenticated, mediaType, onRequireAuth, reviewKey, tmdbId, token, validMedia]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!authenticated || !token) {
      onRequireAuth?.();
      return;
    }

    const trimmedText = text.trim();
    if (!trimmedText || pending) return;

    setPending(true);
    try {
      const savedReview = await createReview({
        tmdbId,
        mediaType,
        title,
        text: trimmedText,
        token,
      });
      setLoadedReviews({
        key: reviewKey,
        reviews: [...reviews, savedReview],
        error: '',
      });
      setText('');
    } catch (saveError) {
      if (saveError?.status === 401) onRequireAuth?.();
      setLoadedReviews({
        key: reviewKey,
        reviews,
        error: saveError instanceof Error ? saveError.message : 'Yorum kaydedilemedi.',
      });
    } finally {
      setPending(false);
    }
  }

  async function handleDelete(commentId) {
    if (!authenticated || !token) {
      onRequireAuth?.();
      return;
    }

    setPending(true);
    try {
      await deleteReview(commentId, token);
      setLoadedReviews({
        key: reviewKey,
        reviews: reviews.filter((review) => review.id !== commentId),
        error: '',
      });
    } catch (deleteError) {
      if (deleteError?.status === 401) onRequireAuth?.();
      setLoadedReviews({
        key: reviewKey,
        reviews,
        error: deleteError instanceof Error ? deleteError.message : 'Yorum silinemedi.',
      });
    } finally {
      setPending(false);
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
          disabled={loading || pending || (authenticated && !validMedia)}
        />
        <div className="review-form-footer">
          <span>{text.length}/1000</span>
          <button
            type="submit"
            className="btn btn-gold"
            disabled={!text.trim() || loading || pending || (authenticated && !validMedia)}
          >
            {pending ? 'Kaydediliyor…' : 'Yorum ekle'}
          </button>
        </div>
      </form>
      {error && <p className="review-error" role="alert">{error}</p>}
      {loading ? (
        <p className="review-empty" role="status">Yorumların yükleniyor…</p>
      ) : reviews.length ? (
        <ul className="review-list">
          {reviews.map((review) => {
            const createdAt = review.created_at || review.createdAt;
            return (
              <li className="review-item" key={review.id}>
                <div className="review-item-heading">
                  <time dateTime={createdAt}>{formatReviewDate(createdAt)}</time>
                  <button
                    type="button"
                    className="review-delete"
                    onClick={() => handleDelete(review.id)}
                    aria-label="Yorumu sil"
                    disabled={pending}
                  >
                    Sil
                  </button>
                </div>
                <p>{review.text}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="review-empty">Henüz yorum eklemedin.</p>
      )}
    </section>
  );
}
