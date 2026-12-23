import { useEffect, useRef, useState } from 'react';
import Poster from './Poster';
import MoodTag from './MoodTag';
import {
  IMAGE,
  imageUrl,
  formatDate,
  getRating,
  getTypeLabel,
  getYear,
  itemKey as getItemKey,
  scoreTone,
} from '../lib/media';
import { fetchMediaDetails } from '../api/tmdb';
import FavoriteButton from './FavoriteButton';
import WatchButton from './WatchButton';
import GenreTags from './GenreTags';
import MediaCredits from './MediaCredits';
import MediaRating from './MediaRating';
import {
  getCreators,
  getDisplayTitle,
  getGenreNames,
  getMediaOverview,
  getProducer,
  getVerifiedTrailerId,
} from '../lib/mediaMetadata';
import ReviewSection from './ReviewSection';

function getTrailerId(item) {
  const videos = Array.isArray(item.videos?.results) ? item.videos.results : [];
  for (const type of ['Trailer', 'Teaser']) {
    const video = videos
      .filter(
        (candidate) =>
          candidate?.site === 'YouTube' &&
          candidate.type === type &&
          /^[\w-]{11}$/.test(candidate.key || '')
      )
      .sort((first, second) => Number(Boolean(second.official)) - Number(Boolean(first.official)))
      .find(Boolean);
    if (video) return video.key;
  }

  const verifiedTrailerId = getVerifiedTrailerId(item);
  if (/^[\w-]{11}$/.test(verifiedTrailerId)) return verifiedTrailerId;

  const candidates = [
    item.trailerKey,
    item.trailer_key,
    item.youtubeId,
    item.youtube_id,
    item.youtube_key,
    item.youtubeUrl,
    item.youtube_url,
    item.videoUrl,
    item.video_url,
    item.trailer,
    item.trailerUrl,
    item.trailer_url,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const value = candidate.trim();
    if (/^[\w-]{11}$/.test(value)) return value;
    const match = value.match(
      /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?[^#]*?v=|embed\/|shorts\/|live\/))([\w-]{11})/i
    );
    if (match) return match[1];
  }
  return '';
}

function getRuntime(item) {
  const runtime = item.runtime || item.episode_run_time?.[0];
  return Number.isFinite(Number(runtime)) && Number(runtime) > 0
    ? `${Number(runtime)} dk`
    : '';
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
  moodMatch,
  user,
  token,
  authLoading = false,
  onRequireAuth,
}) {
  const closeRef = useRef(null);
  const [failedSrc, setFailedSrc] = useState('');
  const [failedTrailerThumbnail, setFailedTrailerThumbnail] = useState('');
  const mediaType =
    item.media_type ||
    item.type ||
    (item.name && !item.title ? 'tv' : 'movie');
  const mediaId = item.tmdbId ?? item.tmdb_id ?? item.id ?? '';
  const itemKey = `${mediaType}:${mediaId}`;
  // Puan ve yorumlar, aylık özet ve notlarla aynı anahtar biçimini (ör. "movie-550") kullanır
  const storageMediaKey = getItemKey({ ...item, media_type: mediaType, id: mediaId });
  const authenticated = Boolean(user && token);
  const [detailState, setDetailState] = useState({
    key: '',
    item: null,
    error: '',
  });
  const currentDetail = detailState.key === itemKey ? detailState.item || item : item;
  const detailError = detailState.key === itemKey ? detailState.error : '';
  const title = getDisplayTitle(currentDetail);
  const originalTitle = currentDetail.original_name || currentDetail.original_title;
  const rating = getRating(currentDetail);
  const year = getYear(currentDetail);
  const dateLabel = formatDate(currentDetail.release_date || currentDetail.first_air_date);
  const genres = getGenreNames(currentDetail);
  const overview = getMediaOverview(currentDetail);
  const producer = getProducer(currentDetail);
  const creators = getCreators(currentDetail);
  const productionCompanies = Array.isArray(currentDetail.production_companies)
    ? currentDetail.production_companies.map((company) => company.name).filter(Boolean).join(', ')
    : '';
  const runtime = getRuntime(currentDetail);
  const trailerId = getTrailerId(currentDetail);
  const trailerSearchQuery = [title, year, 'fragman'].filter(Boolean).join(' ');
  const trailerWatchUrl = trailerId
    ? `https://www.youtube.com/watch?v=${trailerId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(trailerSearchQuery)}`;
  const videoThumbnail = trailerId
    ? `https://img.youtube.com/vi/${trailerId}/hqdefault.jpg`
    : '';
  const fallbackTrailerThumbnail = currentDetail.backdrop_path
    ? imageUrl(currentDetail.backdrop_path, IMAGE.backdrop)
    : currentDetail.poster_path
      ? imageUrl(currentDetail.poster_path)
      : '';
  const trailerThumbnail =
    videoThumbnail && failedTrailerThumbnail !== videoThumbnail
      ? videoThumbnail
      : fallbackTrailerThumbnail;
  const backdrop = imageUrl(currentDetail.backdrop_path, IMAGE.backdrop);
  const showBackdrop = backdrop && failedSrc !== backdrop;

  useEffect(() => {
    let active = true;
    fetchMediaDetails(item)
      .then((details) => {
        if (active && details) {
          setDetailState({
            key: itemKey,
            item: details,
            error: details.detailWarning || '',
          });
        }
      })
      .catch((error) => {
        if (active) {
          setDetailState({ key: itemKey, item, error: error.message });
        }
      });

    return () => {
      active = false;
    };
  }, [item, itemKey]);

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

  return (
    <div className="drawer-root">
      <button
        type="button"
        className="drawer-backdrop"
        aria-label="Detayı kapat"
        onClick={onClose}
      />
      <section
        className="drawer detail-modal"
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
          <div className="drawer-heading">
            <p className="kicker">{getTypeLabel(currentDetail)}</p>
            <h2 id="detail-title">
              {title}
              {originalTitle && originalTitle !== title && (
                <small className="detail-original-title">{originalTitle}</small>
              )}
            </h2>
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
            {detailError && <p className="detail-fetch-error" role="status">{detailError}</p>}
          </div>
          <div className="drawer-poster">
            <Poster path={currentDetail.poster_path} title={title} year={year} genre={genres} />
          </div>
          <dl className="detail-meta">
            {[
              ['Yıl', year],
              ['Süre', runtime],
              ['Yapımcı', producer],
              ['Yaratıcı', creators],
              ['Yapım şirketi', productionCompanies],
              ['Puan', rating ? `${rating} / 10` : ''],
              ['Ruh hâli', moodMatch?.label],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div className="detail-meta-item" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          {genres && (
            <section className="detail-genres" aria-label="Tür ve etiketler">
              <h3>Türler ve etiketler</h3>
              <GenreTags item={currentDetail} limit={8} />
            </section>
          )}
          <section className="drawer-overview" aria-labelledby="detail-overview-title">
            <h3 id="detail-overview-title">Konu</h3>
            <p>{overview}</p>
          </section>
          <MediaCredits item={currentDetail} castLimit={15} />
          <section className="trailer-section" aria-label="Fragman">
            <h3>Fragman</h3>
            <a
              className="trailer-frame"
              href={trailerWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${title} fragmanını YouTube'da izle`}
              style={{ display: 'block', position: 'relative', aspectRatio: '16 / 9' }}
            >
              {trailerThumbnail && failedTrailerThumbnail !== trailerThumbnail ? (
                <img
                  src={trailerThumbnail}
                  alt={`${title} fragman küçük resmi`}
                  onError={() => setFailedTrailerThumbnail(trailerThumbnail)}
                  style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <div
                  aria-hidden="true"
                  style={{
                    display: 'grid',
                    width: '100%',
                    height: '100%',
                    placeItems: 'center',
                    color: 'var(--text)',
                    textAlign: 'center',
                    padding: '16px',
                  }}
                >
                  {title}
                </div>
              )}
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  display: 'grid',
                  width: '64px',
                  height: '64px',
                  placeItems: 'center',
                  transform: 'translate(-50%, -50%)',
                  borderRadius: '50%',
                  background: 'rgba(229, 9, 20, 0.94)',
                  color: '#fff',
                  fontSize: '30px',
                  lineHeight: 1,
                  boxShadow: '0 6px 24px rgba(0, 0, 0, 0.45)',
                }}
              >
                ▶
              </span>
            </a>
          </section>
          {(authenticated || !authLoading) && (
            <MediaRating
              key={`${storageMediaKey}:${user?.id || 'guest'}`}
              mediaKey={storageMediaKey}
              userId={user?.id}
              token={token}
              title={title}
              authenticated={authenticated}
              onRequireAuth={onRequireAuth}
            />
          )}
          {(authenticated || !authLoading) && (
            <ReviewSection
              key={`${storageMediaKey}:${user?.id || 'guest'}`}
              mediaId={mediaId}
              mediaType={mediaType === 'tv' ? 'tv' : 'movie'}
              title={title}
              posterPath={currentDetail.poster_path}
              user={user}
              token={token}
              authenticated={authenticated}
              onRequireAuth={onRequireAuth}
            />
          )}
          {(onToggleWatched || onToggleFavorite) && (
            <div className="drawer-actions detail-actions">
              {onToggleWatched && (
                <WatchButton
                  watched={Boolean(watchEntry)}
                  disabled={historyBusy || authLoading}
                  onClick={() => {
                    if (!authenticated) {
                      onRequireAuth();
                      return;
                    }
                    onToggleWatched(item);
                  }}
                />
              )}
              {onToggleFavorite && (
                <FavoriteButton
                  favorite={Boolean(favoriteEntry)}
                  disabled={favoritesBusy || authLoading}
                  onClick={() => {
                    if (!authenticated) {
                      onRequireAuth();
                      return;
                    }
                    onToggleFavorite(item);
                  }}
                />
              )}
            </div>
          )}
          {!authenticated && !authLoading && (
            <section className="detail-sign-in" aria-label="Giriş yap">
              <p>
                Puan vermek, yorum yapmak, favorilere eklemek ve izledim listesine kaydetmek için
                giriş yapmalısınız.
              </p>
              <button
                type="button"
                className="btn btn-red auth-cta"
                onClick={onRequireAuth}
              >
                Giriş Yap
              </button>
            </section>
          )}
        </div>
      </section>
    </div>
  );
}
