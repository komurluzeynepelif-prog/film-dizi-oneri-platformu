import { getMediaTags } from '../lib/mediaMetadata';

export default function GenreTags({ item, limit = 3 }) {
  const tags = getMediaTags(item).slice(0, limit);
  if (!tags.length) return null;

  return (
    <div className="media-tags" aria-label="Tür ve etiketler">
      {tags.map((tag) => (
        <span className="media-tag" key={tag}>
          {tag}
        </span>
      ))}
    </div>
  );
}
