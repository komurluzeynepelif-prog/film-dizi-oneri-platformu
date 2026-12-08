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
  const title = getTitle(item);
  const rating = getRating(item);
  const year = getYear(item);
  const dateLabel = formatDate(item.release_date || item.first_air_date);
  const backdrop = item.backdrop_path ? `${IMAGE.backdrop}${item.backdrop_path}` : '';
  const showBackdrop = backdrop && failedSrc !== backdrop;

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
        </div>
      </aside>
    </div>
  );
}
