import { getMediaCredits } from '../lib/mediaMetadata';

export default function MediaCredits({ item, compact = false, castLimit = compact ? 6 : 12 }) {
  const { director, cast, castDetails, castNote } = getMediaCredits(item, castLimit);
  const castText = castDetails.length
    ? castDetails
        .map(({ name, character }) => (character ? `${name} (${character})` : name))
        .join(', ')
    : cast.join(', ');

  return (
    <section
      className={`media-credits${compact ? ' media-credits--compact' : ' detail-cast'}`}
      aria-label="Yönetmen ve oyuncu isimleri"
    >
      {director.length > 0 && (
        <p>
          <strong>Yönetmen / yaratıcı:</strong>
          <span>{director.join(', ')}</span>
        </p>
      )}
      {(cast.length > 0 || castNote) && (
        <p>
          <strong>Oyuncular:</strong>
          <span>{cast.length ? castText : castNote}</span>
        </p>
      )}
    </section>
  );
}
