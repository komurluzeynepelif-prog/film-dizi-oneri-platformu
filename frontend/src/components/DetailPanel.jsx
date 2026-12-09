import { useEffect, useRef, useState } from 'react';
import Poster from './Poster';
import MoodTag from './MoodTag';
import {
  IMAGE,
  formatDate,
  getRating,
  getTitle,
  getTypeLabel,
  getYear,
  scoreTone,
} from '../lib/media';
import FavoriteButton from './FavoriteButton';
import WatchButton from './WatchButton';
import {
  addMovieComment,
  fetchMovieComments,
  fetchMovieRatings,
  submitMovieRating,
} from '../api/userLists';

function getStoredToken() {
  try {
    return (
      window.localStorage.getItem('token') ||
      window.localStorage.getItem('authToken') ||
      ''
    );
  } catch {
    return '';
  }
}

export default function DetailPanel({
  item,
  onClose,
  watchEntry,
  onToggleWatched,
  historyBusy,
  favoriteEntry,
  onToggleFavorite,
  favoritesBusy,
  watchlistEntry,
  onToggleWatchlist,
  watchlistBusy,
  moodMatch,
}) {
  const closeRef = useRef(null);
  const [failedSrc, setFailedSrc] = useState('');
  const [averageScore, setAverageScore] = useState(null);
  const [ratingCount, setRatingCount] = useState(0);
  const [userStars, setUserStars] = useState(0);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingError, setRatingError] = useState('');
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [engagementLoading, setEngagementLoading] = useState(false);
  const [providers, setProviders] = useState([]);
  const [providersLoading, setProvidersLoading] = useState(false);

  const title = getTitle(item);
  const rating = getRating(item);
  const year = getYear(item);
  const dateLabel = formatDate(item.release_date || item.first_air_date);
  const backdrop = item.backdrop_path ? `${IMAGE.backdrop}${item.backdrop_path}` : '';
  const showBackdrop = backdrop && failedSrc !== backdrop;
  const mediaType = item?.media_type === 'tv' ? 'tv' : 'movie';

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  useEffect(() => {
    if (!item?.id) return undefined;
    let active = true;
    const token = getStoredToken();

    setEngagementLoading(true);
    setRatingError('');
    setCommentError('');

    Promise.all([
      fetchMovieRatings(item.id, token).catch(() => null),
      fetchMovieComments(item.id, token).catch(() => null),
    ])
      .then(([ratingData, commentData]) => {
        if (!active) return;
        if (ratingData) {
          setAverageScore(ratingData.average ?? ratingData.avg ?? null);
          setRatingCount(ratingData.count ?? ratingData.total ?? 0);
          setUserStars(ratingData.userRating ?? ratingData.userStars ?? 0);
        }
        if (commentData && Array.isArray(commentData.comments)) {
          setComments(commentData.comments);
        } else if (Array.isArray(commentData)) {
          setComments(commentData);
        } else {
          setComments([]);
        }
      })
      .finally(() => {
        if (active) setEngagementLoading(false);
      });

    return () => {
      active = false;
    };
  }, [item?.id]);

  useEffect(() => {
    if (!item?.id) return undefined;

    const apiKey =
      import.meta.env.VITE_TMDB_API_KEY ||
      'e29508346cc4ae5cbda3483643900f1f';

    let active = true;
    setProvidersLoading(true);

    fetch(`https://api.themoviedb.org/3/${mediaType}/${item.id}/watch/providers?api_key=${apiKey}`)
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error('Platform bilgisi alınamadı'))
      )
      .then((data) => {
        if (!active) return;
        const tr = data?.results?.TR;
        const list = tr?.flatrate || tr?.ads || tr?.rent || tr?.buy || [];
        const unique = Array.from(
          new Map(list.map((p) => [p.provider_id, p])).values()
        );
        setProviders(unique);
      })
      .catch(() => {
        if (active) setProviders([]);
      })
      .finally(() => {
        if (active) setProvidersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [item?.id, mediaType]);

  async function handleSelectStar(stars) {
    const token = getStoredToken();
    if (!token) {
      setRatingError('Puan vermek için önce giriş yapmalısınız.');
      return;
    }
    setRatingBusy(true);
    setRatingError('');
    try {
      await submitMovieRating(item.id, stars, token);
      setUserStars(stars);
      const updated = await fetchMovieRatings(item.id, token).catch(() => null);
      if (updated) {
        setAverageScore(updated.average ?? updated.avg ?? averageScore);
        setRatingCount(updated.count ?? updated.total ?? ratingCount);
      }
    } catch (err) {
      setRatingError(err?.message || 'Puan kaydedilemedi.');
    } finally {
      setRatingBusy(false);
    }
  }

  async function handleCommentSubmit(event) {
    event.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;

    const token = getStoredToken();
    if (!token) {
      setCommentError('Yorum yazmak için önce giriş yapmalısınız.');
      return;
    }

    setCommentBusy(true);
    setCommentError('');
    try {
      const created = await addMovieComment(item.id, trimmed, token);
      const newEntry = created?.comment || {
        id: Date.now(),
        text: trimmed,
        username: 'Siz',
        created_at: new Date().toISOString(),
      };
      setComments((prev) => [newEntry, ...prev]);
      setCommentText('');
    } catch (err) {
      setCommentError(err?.message || 'Yorum gönderilemedi.');
    } finally {
      setCommentBusy(false);
    }
  }

  return (
    <div className="drawer-root">
      <button
        type="button"
        className="drawer-backdrop"
        aria-label="Detayı kapat"
        onClick={onClose}
      />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
      >
        <div className="drawer-hero">
          {showBackdrop ? (
            <img src={backdrop} alt="" onError={() => setFailedSrc(backdrop)} />
          ) : (
            <div className="drawer-fallback" />
          )}
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            ref={closeRef}
          >
            Kapat
          </button>
        </div>

        <div className="drawer-body">
          <div className="drawer-poster">
            <Poster path={item.poster_path} title={title} />
          </div>
          <div className="drawer-heading">
            <p className="kicker">{getTypeLabel(item)}</p>
            <h2 id="detail-title">{title}</h2>
            <div className="meta-row">
              {year && <span>{year}</span>}
              {rating && (
                <span className={`badge badge-score ${scoreTone(rating)}`}>
                  {rating} / 10
                </span>
              )}
              {dateLabel && <span>{dateLabel}</span>}
            </div>
            <MoodTag mood={moodMatch} />
          </div>
          <p className="drawer-overview">
            {item.overview?.trim() || 'Özet bilgisi bulunmuyor.'}
          </p>

          <div className="detail-providers">
            <p className="kicker">Nerede İzlenir (TR)</p>
            {providersLoading ? (
              <span className="muted">Platformlar yükleniyor…</span>
            ) : providers.length > 0 ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  alignItems: 'center',
                }}
              >
                {providers.map((provider) => (
                  <div
                    key={provider.provider_id}
                    title={provider.provider_name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {provider.logo_path && (
                      <img
                        src={`https://image.tmdb.org/t/p/w92${provider.logo_path}`}
                        alt={provider.provider_name}
                        width={32}
                        height={32}
                        style={{ borderRadius: '6px', objectFit: 'cover' }}
                      />
                    )}
                    <span>{provider.provider_name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="muted">Türkiye yayın platformu bilgisi bulunamadı.</span>
            )}
          </div>

          {onToggleWatched && (
            <div className="drawer-actions">
              <WatchButton
                watched={Boolean(watchEntry)}
                disabled={historyBusy}
                onClick={() => onToggleWatched(item)}
              />
            </div>
          )}
          {onToggleFavorite && (
            <div className="drawer-actions">
              <FavoriteButton
                favorite={Boolean(favoriteEntry)}
                disabled={favoritesBusy}
                onClick={() => onToggleFavorite(item)}
              />
            </div>
          )}
          {onToggleWatchlist && (
            <div className="drawer-actions">
              <button
                type="button"
                className={`watch-button${watchlistEntry ? ' is-watched' : ''}`}
                aria-pressed={Boolean(watchlistEntry)}
                disabled={watchlistBusy}
                onClick={() => onToggleWatchlist(item)}
              >
                <span className="watch-button-icon" aria-hidden="true">
                  {watchlistEntry ? '✓' : '+'}
                </span>
                <span>{watchlistEntry ? 'İzlenecek listede' : 'İzlenecek'}</span>
              </button>
            </div>
          )}

          <section className="detail-engagement" aria-label="Puan ve Yorumlar">
            <div className="detail-rating-box">
              <h3>Kullanıcı Puanı</h3>
              <p className="detail-rating-summary">
                {averageScore !== null
                  ? `Ortalama: ${Number(averageScore).toFixed(1)} / 5 (${ratingCount} oy)`
                  : 'Henüz puan verilmemiş'}
              </p>
              <div className="star-row" role="group" aria-label="1 ile 5 arası puan ver">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    disabled={ratingBusy}
                    onClick={() => handleSelectStar(star)}
                    aria-pressed={userStars === star}
                  >
                    {star} ★
                  </button>
                ))}
              </div>
              {ratingError && <p className="field-error">{ratingError}</p>}
            </div>

            <div className="detail-comments-box">
              <h3>Yorumlar</h3>
              <form onSubmit={handleCommentSubmit} className="comment-form">
                <textarea
                  rows={2}
                  placeholder="Bu yapım hakkında düşünceni yaz..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  disabled={commentBusy}
                />
                <button type="submit" disabled={commentBusy || !commentText.trim()}>
                  {commentBusy ? 'Gönderiliyor...' : 'Yorum Yap'}
                </button>
              </form>
              {commentError && <p className="field-error">{commentError}</p>}

              {engagementLoading ? (
                <p className="muted">Yorumlar yükleniyor...</p>
              ) : comments.length === 0 ? (
                <p className="muted">Henüz yorum yapılmamış.</p>
              ) : (
                <ul className="comment-list">
                  {comments.map((c, idx) => (
                    <li key={c.id ?? idx} className="comment-item">
                      <strong>{c.username || c.user_name || 'Kullanıcı'}</strong>
                      <p>{c.text || c.comment || c.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}