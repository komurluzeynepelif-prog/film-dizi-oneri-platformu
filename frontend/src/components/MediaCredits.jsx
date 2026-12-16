import { getMediaCredits } from '../lib/mediaMetadata';

export default function MediaCredits({ item, compact = false }) {
  const { director, cast, castNote } = getMediaCredits(item);
  if (compact && !director.length && !cast.length) return null;

  return (
    <section
      className={`media-credits${compact ? ' media-credits--compact' : ' detail-cast'}`}
      aria-label="Yönetmen ve oyuncu isimleri"
    >
      {(director.length > 0 || !compact) && (
        <p>
          <strong>Yönetmen / yaratıcı:</strong>
          <span>{director.length ? director.join(', ') : '—'}</span>
        </p>
      )}
      {(cast.length > 0 || !compact) && (
        <p>
          <strong>Oyuncular:</strong>
          <span>{cast.length ? cast.join(', ') : castNote || '—'}</span>
        </p>
      )}
    </section>
  );
}
