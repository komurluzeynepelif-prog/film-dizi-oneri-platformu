import { GENRE_FILTERS } from '../lib/genreFilters';

export default function GenreFilter({ value, onChange }) {
  return (
    <section className="genre-filter" aria-label="Türe göre filtrele">
      <div className="genre-filter-heading">
        <span>Tür</span>
        {value && (
          <button type="button" className="genre-clear" onClick={() => onChange(null)}>
            Temizle
          </button>
        )}
      </div>
      <div className="genre-filter-list" role="group" aria-label="Film ve dizi türleri">
        {GENRE_FILTERS.map((genre) => (
          <button
            key={genre.id}
            type="button"
            className="genre-chip"
            aria-pressed={value === genre.id}
            onClick={() => onChange(value === genre.id ? null : genre.id)}
          >
            {genre.label}
          </button>
        ))}
      </div>
    </section>
  );
}
