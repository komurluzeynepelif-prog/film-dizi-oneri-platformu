import Poster from './Poster';
import MoodTag from './MoodTag';
import { getRating, getTypeLabel, getYear, scoreTone } from '../lib/media';
import FavoriteButton from './FavoriteButton';
import WatchButton from './WatchButton';
import {
  getDisplayTitle,
  getGenreNames,
  getMediaOverview,
} from '../lib/mediaMetadata';
import GenreTags from './GenreTags';
import MediaCredits from './MediaCredits';

export default function MediaCard({
  item,
  onSelect,
  layout = 'rail',
  watchEntry = null,
  onToggleWatched,
  historyBusy = false,
  favoriteEntry = null,
  onToggleFavorite,
  favoritesBusy = false,
  matchNote = '',
  moodMatch = null,
}) {
  const title = getDisplayTitle(item);
  const year = getYear(item);
  const rating = getRating(item);
  const type = getTypeLabel(item);
  const overview = getMediaOverview(item);
  const genre = getGenreNames(item);
  const watchButton = onToggleWatched && (
    <WatchButton
      watched={Boolean(watchEntry)}
      disabled={historyBusy}
      compact={layout !== 'feed'}
      onClick={() => onToggleWatched(item)}
    />
  );
  const favoriteButton = onToggleFavorite && (
    <FavoriteButton
      favorite={Boolean(favoriteEntry)}
      disabled={favoritesBusy}
      compact
      onClick={() => onToggleFavorite(item)}
    />
  );

  if (layout === 'feed') {
    return (
      <div className="feed-entry">
        <button type="button" className="feed-card" onClick={() => onSelect(item)}>
          <div className="feed-poster">
            <Poster path={item.poster_path} title={title} year={year} genre={genre} />
          </div>
          <div className="feed-copy">
            <div className="meta-row">
              <span className="badge">{type}</span>
              {year && <span>{year}</span>}
              {rating && (
                <span className={`badge badge-score ${scoreTone(rating)}`}>{rating}</span>
              )}
            </div>
            <h3>{title}</h3>
            <GenreTags item={item} />
            <MediaCredits item={item} compact />
            <p>{overview}</p>
            <MoodTag mood={moodMatch} />
            {matchNote && <span className="match-note">{matchNote}</span>}
          </div>
        </button>
        {watchButton && (
          <div className="feed-actions">
            {watchEntry?.watchedAt && (
              <time dateTime={watchEntry.watchedAt}>
                {new Date(watchEntry.watchedAt).toLocaleDateString('tr-TR')}
              </time>
            )}
            {watchButton}
            {favoriteButton}
          </div>
        )}
        {!watchButton && favoriteButton && (
          <div className="feed-actions">{favoriteButton}</div>
        )}
      </div>
    );
  }

  return (
    <article className="card card--rail">
      <button type="button" className="card-hit" onClick={() => onSelect(item)}>
        <div className="card-poster">
          <Poster path={item.poster_path} title={title} year={year} genre={genre} />
          <div className="card-badges">
            <span className="badge">{type}</span>
            {rating && (
              <span className={`badge badge-score ${scoreTone(rating)}`}>{rating}</span>
            )}
          </div>
        </div>
        <div className="card-copy">
          <h3>{title}</h3>
          <p>{year || 'Tarih yok'}</p>
          <GenreTags item={item} limit={2} />
          <MediaCredits item={item} compact />
          <MoodTag mood={moodMatch} />
          {matchNote && <span className="match-note">{matchNote}</span>}
        </div>
      </button>
      {watchButton && <div className="card-watch-action">{watchButton}</div>}
      {favoriteButton && <div className="card-favorite-action">{favoriteButton}</div>}
    </article>
  );
}
