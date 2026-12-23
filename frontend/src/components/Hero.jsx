import { useState } from 'react';
import Poster from './Poster';
import {
  IMAGE,
  imageUrl,
  formatDate,
  getRating,
  getTitle,
  getTypeLabel,
  getYear,
  scoreTone,
} from '../lib/media';
import MoodTag from './MoodTag';
import FavoriteButton from './FavoriteButton';
import WatchButton from './WatchButton';

export default function Hero({
  item,
  onOpen,
  watchEntry,
  onToggleWatched,
  historyBusy,
  favoriteEntry,
  onToggleFavorite,
  favoritesBusy,
  matchNote,
  moodMatch,
}) {
  const [failedSrc, setFailedSrc] = useState('');
  const title = getTitle(item);
  const year = getYear(item);
  const rating = getRating(item);
  const dateLabel = formatDate(item.release_date || item.first_air_date);
  const backdropPath = item.backdrop_path || item.poster_path || '';
  const candidate = backdropPath
    ? imageUrl(backdropPath, item.backdrop_path ? IMAGE.backdrop : IMAGE.poster)
    : '';
  const src = candidate && failedSrc !== candidate ? candidate : '';

  return (
    <section className="hero" aria-label="Öne çıkan içerik">
      {src && (
        <img className="hero-bg" src={src} alt="" onError={() => setFailedSrc(candidate)} />
      )}
      <div className="hero-shade" />
      <div className="wrap hero-layout">
        <div className="hero-poster">
          <Poster path={item.poster_path} title={title} year={year} eager />
        </div>
        <div className="hero-copy">
          <p className="kicker">
            {item.media_type === 'tv' ? 'Öne çıkan dizi' : 'Öne çıkan film'}
          </p>
          <h1>{title}</h1>
          <div className="meta-row">
            <span className="badge">{getTypeLabel(item)}</span>
            {year && <span>{year}</span>}
            {rating && (
              <span className={`badge badge-score ${scoreTone(rating)}`}>{rating}</span>
            )}
            {dateLabel && <span>{dateLabel}</span>}
          </div>
          <MoodTag mood={moodMatch} />
          <p className="hero-overview">
            {item.overview?.trim() || 'Bu başlık için henüz bir özet yok.'}
          </p>
          {matchNote && <span className="match-note">{matchNote}</span>}
          <div className="hero-actions">
            <button type="button" className="btn btn-red" onClick={() => onOpen(item)}>
              İncele / Fragman
            </button>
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
        </div>
      </div>
    </section>
  );
}
