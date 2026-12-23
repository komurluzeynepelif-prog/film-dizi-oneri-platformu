import { useState } from 'react';
import { getInitials, imageUrl } from '../lib/media';

export default function Poster({ path, title, year = '', genre = '', eager = false }) {
  const [failedPath, setFailedPath] = useState('');
  const src = path && failedPath !== path ? imageUrl(path) : '';

  if (!src) {
    return (
      <div className="placeholder" role="img" aria-label={`${title} için afiş yok`}>
        <span className="placeholder-initials">{getInitials(title)}</span>
        <span className="placeholder-copy">
          <strong>{title}</strong>
          {(year || genre) && (
            <small>{[year, genre].filter(Boolean).join(' · ')}</small>
          )}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailedPath(path || '')}
    />
  );
}
