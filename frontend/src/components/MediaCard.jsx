import Poster from './Poster';
import { getRating, getTitle, getTypeLabel, getYear, scoreTone } from '../lib/media';

export default function MediaCard({ item, onSelect, layout = 'rail' }) {
  const title = getTitle(item);
  const year = getYear(item);
  const rating = getRating(item);
  const type = getTypeLabel(item);
  const overview = item.overview?.trim() || 'Özet bilgisi bulunmuyor.';

  if (layout === 'feed') {
    return (
      <button type="button" className="feed-card" onClick={() => onSelect(item)}>
        <div className="feed-poster">
          <Poster path={item.poster_path} title={title} />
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
          <p>{overview}</p>
        </div>
      </button>
    );
  }

  return (
    <article className="card card--rail">
      <button type="button" className="card-hit" onClick={() => onSelect(item)}>
        <div className="card-poster">
          <Poster path={item.poster_path} title={title} />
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
        </div>
      </button>
    </article>
  );
}
