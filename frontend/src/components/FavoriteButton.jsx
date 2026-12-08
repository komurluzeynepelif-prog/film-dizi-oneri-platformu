export default function FavoriteButton({
  favorite = false,
  compact = false,
  disabled = false,
  onClick,
}) {
  const label = favorite ? 'Favorilerden çıkar' : 'Favorilere ekle';
  return (
    <button
      type="button"
      className={`favorite-button${favorite ? ' is-favorite' : ''}${compact ? ' favorite-button--compact' : ''}`}
      aria-label={label}
      aria-pressed={favorite}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.4 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"
          fill={favorite ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && <span>{label}</span>}
    </button>
  );
}
