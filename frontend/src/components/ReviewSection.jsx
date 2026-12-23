import { useEffect, useState } from 'react';
import { fetchComments, postComment, removeComment } from '../api/comments';

function formatReviewDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

// Yorumlar veritabanında saklanır ve herkes tarafından okunabilir.
// Kullanıcı kendi yorumunu, admin ise her yorumu silebilir.
export default function ReviewSection({
  mediaId,
  mediaType,
  title,
  posterPath,
  user,
  token,
  authenticated = false,
  onRequireAuth,
}) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isAdmin = user?.role === 'admin';
  const validId = Number.isInteger(Number(mediaId)) && Number(mediaId) > 0;

  useEffect(() => {
    if (!validId) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    fetchComments(mediaId, mediaType)
      .then((comments) => {
        if (active) {
          setReviews(comments);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Yorumlar yüklenemedi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mediaId, mediaType, validId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!authenticated) {
      onRequireAuth();
      return;
    }

    const trimmedText = text.trim();
    if (!trimmedText || busy) return;

    setBusy(true);
    try {
      const comment = await postComment(token, {
        mediaId,
        mediaType,
        text: trimmedText,
        title,
        posterPath,
      });
      setReviews((current) => [comment, ...current]);
      setText('');
      setError('');
    } catch (err) {
      setError(err.message || 'Yorum kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(reviewId) {
    if (!authenticated) {
      onRequireAuth();
      return;
    }
    if (!window.confirm('Bu yorum silinsin mi?')) return;

    setBusy(true);
    try {
      await removeComment(token, reviewId);
      setReviews((current) => current.filter((review) => review.id !== reviewId));
      setError('');
    } catch (err) {
      setError(err.message || 'Yorum silinemedi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="review-section" aria-labelledby="reviews-title">
      <div className="review-heading">
        <div>
          <p className="kicker">İzleyiciler ne diyor?</p>
          <h3 id="reviews-title">Yorumlar</h3>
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
          placeholder={
            authenticated
              ? 'Bu film ya da dizi sende nasıl bir iz bıraktı?'
              : 'Yorum yazmak için giriş yap.'
          }
          rows={3}
          maxLength={1000}
          disabled={busy || !validId}
        />
        <div className="review-form-footer">
          <span>{text.length}/1000</span>
          <button
            type="submit"
            className="btn btn-gold"
            disabled={busy || !validId || (authenticated && !text.trim())}
          >
            {authenticated ? 'Yorum ekle' : 'Giriş yap'}
          </button>
        </div>
      </form>
      {error && (
        <p className="review-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="review-empty">Yorumlar yükleniyor…</p>
      ) : reviews.length ? (
        <ul className="review-list">
          {reviews.map((review) => {
            const canDelete = authenticated && (isAdmin || review.user_id === user?.id);
            return (
              <li className="review-item" key={review.id}>
                <div className="review-item-heading">
                  <span className="review-author">
                    <strong>{review.username || 'Silinmiş kullanıcı'}</strong>
                    <time dateTime={review.created_at}>
                      {formatReviewDate(review.created_at)}
                    </time>
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      className="review-delete"
                      onClick={() => handleDelete(review.id)}
                      aria-label="Yorumu sil"
                      disabled={busy}
                    >
                      Sil
                    </button>
                  )}
                </div>
                <p>{review.text}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="review-empty">Henüz yorum yok. İlk yorumu sen yaz!</p>
      )}
    </section>
  );
}
