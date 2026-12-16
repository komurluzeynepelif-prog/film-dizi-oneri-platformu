import { useEffect, useRef, useState } from 'react';
import Poster from './Poster';
import MoodTag from './MoodTag';
import {
  IMAGE,
  formatDate,
  getRating,
  getTypeLabel,
  getYear,
  scoreTone,
} from '../lib/media';
import { fetchMediaDetails } from '../api/tmdb';
import FavoriteButton from './FavoriteButton';
import WatchButton from './WatchButton';
import GenreTags from './GenreTags';
import MediaCredits from './MediaCredits';
import {
  getCreators,
  getDisplayTitle,
  getGenreNames,
  getMediaOverview,
  getProducer,
} from '../lib/mediaMetadata';
import ReviewSection from './ReviewSection';

function getTrailerId(item) {
  const trailer = (Array.isArray(item.videos?.results) ? item.videos.results : [])
    .filter((video) => video?.site === 'YouTube' && video.type === 'Trailer' && video.key)
    .sort((first, second) => Number(Boolean(second.official)) - Number(Boolean(first.official)))
    .find((video) => /^[\w-]{11}$/.test(video.key));
  if (trailer) return trailer.key;

  const candidates = [
    item.trailerKey,
    item.trailer_key,
    item.youtubeId,
    item.youtube_id,
    item.youtube_key,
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
}) {
  const closeRef = useRef(null);
  const [failedSrc, setFailedSrc] = useState('');
  const itemKey = `${item.media_type || 'media'}:${item.id ?? ''}`;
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
  const trailerEmbedUrl = trailerId
    ? `https://www.youtube.com/embed/${trailerId}`
    : '';
  const trailerWatchUrl = trailerId
    ? `https://www.youtube.com/watch?v=${trailerId}`
    : '';
  const backdrop = currentDetail.backdrop_path ? `${IMAGE.backdrop}${currentDetail.backdrop_path}` : '';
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
          <MediaCredits item={currentDetail} />
          {trailerId && (
            <section className="trailer-section" aria-label="Fragman">
              <h3>Fragman</h3>
              <div className="trailer-frame">
                <iframe
                  src={trailerEmbedUrl}
                  title={`${title} fragmanı`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <a
                className="trailer-watch-link"
                href={trailerWatchUrl}
                target="_blank"
                rel="noreferrer"
              >
                YouTube'da izle
              </a>
            </section>
          )}
          <section className="drawer-overview" aria-labelledby="detail-overview-title">
            <h3 id="detail-overview-title">Konu</h3>
            <p>{overview}</p>
          </section>
          <ReviewSection key={item.id} mediaId={item.id} />
          {(onToggleWatched || onToggleFavorite) && (
            <div className="drawer-actions detail-actions">
              {onToggleWatched && (
                <WatchButton
                  watched={Boolean(watchEntry)}
                  disabled={historyBusy}
                  onClick={() => onToggleWatched(item)}
                />
              )}
              {onToggleFavorite && (
                <FavoriteButton
                  favorite={Boolean(favoriteEntry)}
                  disabled={favoritesBusy}
                  onClick={() => onToggleFavorite(item)}
                />
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
