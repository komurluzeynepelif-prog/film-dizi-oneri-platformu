import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchTrending, searchMedia } from './api/discovery';
import DetailPanel from './components/DetailPanel';
import Hero from './components/Hero';
import MediaCard from './components/MediaCard';
import Rail from './components/Rail';
import { EmptyState, ErrorState, SkeletonGrid, SkeletonHome } from './components/Status';
import { itemKey } from './lib/media';
import './App.css';

function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18">
        <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="2.1" fill="currentColor" />
      </svg>
    </span>
  );
}

function FilterTabs({ value, onChange, counts }) {
  const options = [
    { id: 'all', label: 'Tümü' },
    { id: 'tv', label: 'Diziler' },
    { id: 'movie', label: 'Filmler' },
  ];

  return (
    <div className="filters" role="group" aria-label="İçerik türü">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className="filter-tab"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label}
          <span>{counts[option.id]}</span>
        </button>
      ))}
    </div>
  );
}

function Section({ kicker, title, count, children }) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <p className="kicker">{kicker}</p>
          <h2>{title}</h2>
        </div>
        <span className="count">{count} başlık</span>
      </div>
      {children}
    </section>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState([]);
  const [results, setResults] = useState([]);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [mode, setMode] = useState('browse');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const requestId = useRef(0);

  const closeDetail = useCallback(() => setSelected(null), []);

  const loadTrending = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const data = await fetchTrending();
      if (id !== requestId.current) return;
      setCatalog(data.items);
      setMode('browse');
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err.message || 'Trend listesi yüklenemedi.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = ++requestId.current;
    let active = true;

    fetchTrending()
      .then((data) => {
        if (!active || id !== requestId.current) return;
        setCatalog(data.items);
        setMode('browse');
        setError('');
      })
      .catch((err) => {
        if (!active || id !== requestId.current) return;
        setError(err.message || 'Trend listesi yüklenemedi.');
      })
      .finally(() => {
        if (!active || id !== requestId.current) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const runSearch = useCallback(async (term) => {
    const trimmed = term.trim();
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    setMode('search');
    setActiveQuery(trimmed);
    setSelected(null);

    try {
      const data = await searchMedia(trimmed);
      if (id !== requestId.current) return;
      setResults(data.results);
    } catch (err) {
      if (id !== requestId.current) return;
      setResults([]);
      setError(err.message || 'Arama sırasında bir hata oluştu.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  function handleSearch(event) {
    event.preventDefault();
    if (!query.trim()) {
      backToShowcase();
      return;
    }
    runSearch(query);
  }

  function backToShowcase() {
    requestId.current += 1;
    setQuery('');
    setActiveQuery('');
    setResults([]);
    setSelected(null);
    setError('');
    setMode('browse');
    setFilter('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (catalog.length === 0) loadTrending();
    else setLoading(false);
  }

  function retry() {
    if (mode === 'search' && activeQuery) runSearch(activeQuery);
    else loadTrending();
  }

  const source = mode === 'search' ? results : catalog;
  const series = useMemo(
    () => source.filter((item) => item.media_type === 'tv'),
    [source]
  );
  const films = useMemo(
    () => source.filter((item) => item.media_type === 'movie'),
    [source]
  );
  const visible = filter === 'tv' ? series : filter === 'movie' ? films : source;
  const featured = filter === 'movie' ? films[0] || null : series[0] || films[0] || null;
  const counts = { all: source.length, tv: series.length, movie: films.length };
  const initialLoading = loading && mode === 'browse' && catalog.length === 0;
  const listLoading = loading && mode === 'search';
  const feedTitle = filter === 'tv' ? 'Tüm diziler' : filter === 'movie' ? 'Tüm filmler' : 'Keşif akışı';

  return (
    <div className="app">
      <header className="topbar">
        <div className="wrap topbar-inner">
          <button type="button" className="brand" onClick={backToShowcase}>
            <Mark />
            <span>
              <strong>PERDE</strong>
              <small>Film ve dizi keşfi</small>
            </span>
          </button>

          <form className="search" onSubmit={handleSearch} role="search">
            <label className="sr-only" htmlFor="search-input">
              Film veya dizi ara
            </label>
            <input
              id="search-input"
              type="search"
              placeholder="Film veya dizi ara"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
            <button type="submit" className="btn btn-gold">
              Ara
            </button>
            {mode === 'search' && (
              <button type="button" className="btn btn-ghost" onClick={backToShowcase}>
                Vitrine dön
              </button>
            )}
          </form>
        </div>
      </header>

      <main>
        {mode === 'browse' && initialLoading && <SkeletonHome />}

        {mode === 'browse' && !initialLoading && error && (
          <div className="wrap state-wrap">
            <ErrorState message={error} onRetry={retry} />
          </div>
        )}

        {mode === 'browse' && !initialLoading && !error && (
          <>
            {featured ? (
              <Hero item={featured} onOpen={setSelected} />
            ) : (
              <div className="wrap state-wrap">
                <EmptyState
                  title="Vitrin boş"
                  message="Gösterilecek trend içerik bulunamadı."
                />
              </div>
            )}

            <div className="wrap flow">
              <FilterTabs value={filter} onChange={setFilter} counts={counts} />

              {filter !== 'movie' && (
                <Section kicker="Öne çıkan vitrin" title="Diziler" count={series.length}>
                  {series.length > 0 ? (
                    <Rail items={series} onSelect={setSelected} label="Diziler" size="feature" />
                  ) : (
                    <EmptyState compact title="Dizi yok" message="Bu listede dizi bulunmuyor." />
                  )}
                </Section>
              )}

              {filter !== 'tv' && (
                <Section kicker="Beyazperde" title="Filmler" count={films.length}>
                  {films.length > 0 ? (
                    <Rail items={films} onSelect={setSelected} label="Filmler" />
                  ) : (
                    <EmptyState compact title="Film yok" message="Bu listede film bulunmuyor." />
                  )}
                </Section>
              )}

              <Section kicker={filter === 'all' ? 'Bu hafta' : 'Liste'} title={feedTitle} count={visible.length}>
                {visible.length > 0 ? (
                  <div className="feed">
                    {visible.map((item, index) => (
                      <MediaCard
                        key={itemKey(item, index)}
                        item={item}
                        layout="feed"
                        onSelect={setSelected}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Sonuç yok"
                    message="Bu filtrede gösterilecek içerik bulunamadı."
                  />
                )}
              </Section>
            </div>
          </>
        )}

        {mode === 'search' && (
          <div className="wrap flow search-flow">
            <div className="results-bar">
              <div>
                <p className="kicker">Arama sonuçları</p>
                <h2>“{activeQuery}”</h2>
                {!listLoading && !error && (
                  <p className="results-meta">{visible.length} eşleşme</p>
                )}
              </div>
              <button type="button" className="btn btn-ghost" onClick={backToShowcase}>
                Vitrine dön
              </button>
            </div>

            <FilterTabs value={filter} onChange={setFilter} counts={counts} />

            {listLoading && <SkeletonGrid />}
            {!listLoading && error && <ErrorState message={error} onRetry={retry} />}
            {!listLoading && !error && visible.length === 0 && (
              <EmptyState
                title="Eşleşme bulunamadı"
                message={`“${activeQuery}” için bu filtrede sonuç yok. Başka bir kelime deneyin veya vitrine dönün.`}
              />
            )}
            {!listLoading && !error && visible.length > 0 && (
              <div className="catalog-grid">
                {visible.map((item, index) => (
                  <MediaCard
                    key={itemKey(item, index)}
                    item={item}
                    layout="rail"
                    onSelect={setSelected}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <span>Perde</span>
          <span>Afişler TMDB görselleriyle gelir</span>
        </div>
      </footer>

      {selected && <DetailPanel item={selected} onClose={closeDetail} />}
    </div>
  );
}
