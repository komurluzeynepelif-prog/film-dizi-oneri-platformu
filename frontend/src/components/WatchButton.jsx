export default function WatchButton({
  watched = false,
  compact = false,
  disabled = false,
  onClick,
}) {
  const label = watched ? 'Geri al' : 'İzledim';
  return (
    <button
      type="button"
      className={`watch-button${watched ? ' is-watched' : ''}${compact ? ' watch-button--compact' : ''}`}
      aria-label={watched ? 'İzleme geçmişinden geri al' : 'İzledim'}
      aria-pressed={watched}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="watch-button-icon" aria-hidden="true">
        {watched ? '↶' : '✓'}
      </span>
      {!compact && <span>{label}</span>}
    </button>
  );
}
