import { useRef } from 'react';
import MediaCard from './MediaCard';
import { itemKey } from '../lib/media';

export default function Rail({
  items,
  onSelect,
  label,
  size = 'regular',
  watchedItems,
  onToggleWatched,
  historyBusy,
  favoriteItems,
  onToggleFavorite,
  favoritesBusy,
  getMatchNote,
}) {
  const scrollerRef = useRef(null);

  function scroll(direction) {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollBy({
      left: direction * Math.max(node.clientWidth * 0.78, 240),
      behavior: 'smooth',
    });
  }

  return (
    <div className={size === 'feature' ? 'rail rail--feature' : 'rail'}>
      <button
        type="button"
        className="rail-nav rail-nav--prev"
        onClick={() => scroll(-1)}
        aria-label={`${label} rafını geri kaydır`}
      >
        <Chevron direction="left" />
      </button>

      <div className="rail-scroller" ref={scrollerRef} tabIndex={0} aria-label={label}>
        {items.map((item, index) => (
          <MediaCard
            key={itemKey(item, index)}
            item={item}
            layout="rail"
            onSelect={onSelect}
            watchEntry={watchedItems?.get(itemKey(item))}
            onToggleWatched={onToggleWatched}
            historyBusy={historyBusy}
            favoriteEntry={favoriteItems?.get(itemKey(item))}
            onToggleFavorite={onToggleFavorite}
            favoritesBusy={favoritesBusy}
            matchNote={getMatchNote?.(item)}
          />
        ))}
      </div>

      <button
        type="button"
        className="rail-nav rail-nav--next"
        onClick={() => scroll(1)}
        aria-label={`${label} rafını ileri kaydır`}
      >
        <Chevron direction="right" />
      </button>
    </div>
  );
}

function Chevron({ direction }) {
  const path =
    direction === 'left' ? 'M14.5 5.5 8 12l6.5 6.5' : 'M9.5 5.5 16 12l-6.5 6.5';

  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
