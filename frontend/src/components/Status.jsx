export function SkeletonHome() {
  return (
    <div className="skeleton-home" aria-busy="true" aria-live="polite">
      <p className="sr-only">İçerik yükleniyor</p>
      <div className="skeleton hero-skeleton" />
      <div className="wrap flow">
        <div className="skeleton skeleton-tabs" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton-rail">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="skeleton poster-skeleton" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function SkeletonGrid() {
  return (
    <div className="catalog-grid" aria-busy="true" aria-live="polite">
      <p className="sr-only">Sonuçlar yükleniyor</p>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="skeleton poster-skeleton" />
      ))}
    </div>
  );
}

export function EmptyState({
  title = 'Sonuç yok',
  message,
  compact = false,
}) {
  return (
    <div className={compact ? 'state state--compact' : 'state'}>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <h3>Bir şeyler ters gitti</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-gold" onClick={onRetry}>
          Tekrar dene
        </button>
      )}
    </div>
  );
}
