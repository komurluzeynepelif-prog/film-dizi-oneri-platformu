import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCatalogPage, searchMedia } from './api/discovery';
import AuthModal from './components/AuthModal';
import DetailPanel from './components/DetailPanel';
import Hero from './components/Hero';
import MediaCard from './components/MediaCard';
import MoodTag from './components/MoodTag';
import MoodSelector from './components/MoodSelector';
import PersonalRecommendations from './components/PersonalRecommendations';
import Rail from './components/Rail';
import SocialPanel from './components/SocialPanel';
import { EmptyState, ErrorState, SkeletonGrid, SkeletonHome } from './components/Status';
import useAuth from './hooks/useAuth';
import useFavorites from './hooks/useFavorites';
import useUserList from './hooks/useUserList';
import useWatchHistory from './hooks/useWatchHistory';
import { getMood, getMoodMatch, rankForMood } from './lib/moods';
import { dedupe, getTitle, itemKey } from './lib/media';
import { getRecommendationNote } from './lib/recommendations';
import { normalizeCompactSearchText, matchesSearchText } from './lib/searchText';
import { findTitleSuggestions } from './lib/searchSuggestions';
import './App.css';

const EMPTY_ITEMS = [];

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

function mediaCounts(items) {
  const tv = items.filter((item) => item.media_type === 'tv').length;
  const movie = items.filter((item) => item.media_type === 'movie').length;
  return { all: items.length, tv, movie };
}

function filterItems(items, filter) {
  if (filter === 'tv') return items.filter((item) => item.media_type === 'tv');
  if (filter === 'movie') return items.filter((item) => item.media_type === 'movie');
  return items;
}

function PaginationControls({ hasMore, loading, error, onLoadMore }) {
  if (!hasMore && !loading && !error) return null;

  return (
    <div className="pagination-controls wrap">
      {error && <p role="alert">{error}</p>}
      {hasMore && (
        <button
          type="button"
          className="btn btn-ghost"
          disabled={loading}
          onClick={onLoadMore}
        >
          {loading ? 'Yükleniyor…' : 'Daha fazla içerik göster'}
        </button>
      )}
    </div>
  );
}

function SourceNotice({ source, search = false }) {
  if (source !== 'fallback' && source !== 'partial') return null;
  const message =
    source === 'partial'
      ? 'Katalog kısmen yüklendi; bazı içerikler şu an görüntülenemiyor.'
      : search
        ? 'TMDb’ye ulaşılamadı; arama güvenli örnek katalogda yapılıyor.'
        : 'TMDb’ye ulaşılamadı; güvenli örnek katalog gösteriliyor.';

  return (
    <p className="catalog-notice wrap" role="status">
      {message}
    </p>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState([]);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogHasMore, setCatalogHasMore] = useState(false);
  const [catalogSource, setCatalogSource] = useState('tmdb');
  const [results, setResults] = useState([]);
  const [searchPage, setSearchPage] = useState(1);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [searchSource, setSearchSource] = useState('tmdb');
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageError, setPageError] = useState('');
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [mode, setMode] = useState('browse');
  const [view, setView] = useState('discover');
  const [filter, setFilter] = useState('all');
  const [mood, setMood] = useState('tumu');
  const [moodResults, setMoodResults] = useState({ mood: 'tumu', items: [], error: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authActionError, setAuthActionError] = useState('');
  const [surpriseMessage, setSurpriseMessage] = useState('');
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);
  const {
    token,
    user,
    loading: authLoading,
    error: authError,
    reload: reloadAuth,
    login,
    register,
    logout,
  } = useAuth();
  const {
    history,
    loading: historyLoading,
    error: historyError,
    pending,
    reload,
    toggleWatched,
  } = useWatchHistory(token);
  const {
    entries: favoriteEntries,
    favorites,
    loading: favoritesLoading,
    error: favoritesError,
    pending: favoritesPending,
    reload: reloadFavorites,
    toggleFavorite,
  } = useFavorites(token);
  const {
    entries: watchlistEntries,
    loading: watchlistLoading,
    error: watchlistError,
    pending: watchlistPending,
    reload: reloadWatchlist,
    toggleItem: toggleWatchlistItem,
  } = useUserList(token, 'watchlist');

  const moodItems =
    mood === 'tumu' || moodResults.mood !== mood ? EMPTY_ITEMS : moodResults.items;
  const moodLoading = mood !== 'tumu' && moodResults.mood !== mood;
  const moodError = moodResults.mood === mood ? moodResults.error : '';
  const watchedItems = useMemo(
    () => new Map(history.map((entry) => [itemKey(entry.item), entry])),
    [history]
  );
  const favoriteItems = useMemo(
    () => new Map(favoriteEntries.map((entry) => [itemKey(entry.item), entry])),
    [favoriteEntries]
  );
  const watchlistItems = useMemo(
    () => new Map(watchlistEntries.map((entry) => [itemKey(entry.item), entry])),
    [watchlistEntries]
  );
  const historyBusy =
    authLoading || historyLoading || Boolean(historyError) || pending.length > 0;
  const favoritesBusy =
    authLoading || favoritesLoading || Boolean(favoritesError) || favoritesPending.length > 0;
  const watchlistBusy =
    authLoading || watchlistLoading || Boolean(watchlistError) || watchlistPending.length > 0;
  const surpriseItems = useMemo(
    () =>
      (mood === 'tumu' ? catalog : moodItems).filter(
        (item) => !watchedItems.has(itemKey(item))
      ),
    [catalog, mood, moodItems, watchedItems]
  );
  const getMatchNote = useCallback(
    (item) => getRecommendationNote(item, mood, history),
    [history, mood]
  );

  const handleToggleWatched = useCallback(
    (item) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      void toggleWatched(item);
    },
    [toggleWatched, user]
  );
  const handleToggleFavorite = useCallback(
    (item) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      void toggleFavorite(item);
    },
    [toggleFavorite, user]
  );
  const handleToggleWatchlist = useCallback(
    (item) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      void toggleWatchlistItem(item);
    },
    [toggleWatchlistItem, user]
  );

  const closeDetail = useCallback(() => setSelected(null), []);

  const loadCatalog = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const data = await fetchCatalogPage(1);
      if (id !== requestId.current) return;
      setCatalog(data.items);
      setCatalogPage(data.page);
      setCatalogHasMore(data.hasMore);
      setCatalogSource(data.source);
      setPageError('');
      setMode('browse');
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err.message || 'Katalog yüklenemedi.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const id = ++requestId.current;

    fetchCatalogPage(1)
      .then((data) => {
        if (!active || id !== requestId.current) return;
        setCatalog(data.items);
        setCatalogPage(data.page);
        setCatalogHasMore(data.hasMore);
        setCatalogSource(data.source);
        setMode('browse');
        setError('');
      })
      .catch((err) => {
        if (!active || id !== requestId.current) return;
        setError(err.message || 'Katalog yüklenemedi.');
      })
      .finally(() => {
        if (active && id === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const selectedMood = getMood(mood);
    if (selectedMood.id === 'tumu') return undefined;

    let active = true;

    Promise.allSettled(selectedMood.queries.map((term) => searchMedia(term)))
      .then((responses) => {
        if (!active) return;
        const failed = responses.every((response) => response.status === 'rejected');
        const searchedItems = responses.flatMap((response) =>
          response.status === 'fulfilled' ? response.value.results : []
        );
        const candidates = dedupe([...searchedItems, ...catalog]);
        const ranked = rankForMood(candidates, selectedMood);
        setMoodResults({
          mood: selectedMood.id,
          items: ranked,
          error: failed ? 'Ruh hâline göre öneriler alınamadı.' : '',
        });
      });

    return () => {
      active = false;
    };
  }, [catalog, mood]);

  const runSearch = useCallback(async (term) => {
    const trimmed = term.trim();
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    setMode('search');
    setView('discover');
    setActiveQuery(trimmed);
    setSelected(null);
    setSearchPage(1);
    setSearchHasMore(false);
    setSearchSource('tmdb');
    setPageError('');

    try {
      const data = await searchMedia(trimmed, 1);
      if (id !== requestId.current) return;
      setResults(data.results);
      setSearchPage(data.page);
      setSearchHasMore(data.hasMore);
      setSearchSource(data.source);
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

  function handleSuggestionSelect(item) {
    const title = getTitle(item);
    setQuery(title);
    runSearch(title);
  }

  function backToShowcase() {
    requestId.current += 1;
    setQuery('');
    setActiveQuery('');
    setResults([]);
    setSelected(null);
    setError('');
    setPageError('');
    setView('discover');
    setMode('browse');
    setFilter('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (catalog.length === 0) loadCatalog();
    else setLoading(false);
  }

  function retry() {
    if (authError || authActionError) reloadAuth();
    else if (view === 'history' && historyError) reload();
    else if (view === 'favorites' && favoritesError) reloadFavorites();
    else if (view === 'watchlist' && watchlistError) reloadWatchlist();
    else if (historyError) reload();
    else if (favoritesError) reloadFavorites();
    else if (watchlistError) reloadWatchlist();
    else if (mode === 'search' && activeQuery) runSearch(activeQuery);
    else loadCatalog();
  }

  function handleLogout() {
    try {
      logout();
      setAuthActionError('');
    } catch (err) {
      setAuthActionError(err instanceof Error ? err.message : 'Oturum kapatılamadı.');
    }
  }

  function chooseSurprise() {
    setSurpriseMessage('');
    if (!user) {
      setAuthOpen(true);
      setSurpriseMessage('Sürpriz seçimi için giriş yap.');
      return;
    }
    if (historyLoading || historyError || moodLoading) return;
    if (!surpriseItems.length) {
      setSurpriseMessage('Bu ruh hâlinde izlenmemiş yapım kalmadı.');
      return;
    }
    const item = surpriseItems[Math.floor(Math.random() * surpriseItems.length)];
    setSelected(item);
  }

  async function loadMore() {
    if (loadingMoreRef.current) return;
    const searchMode = mode === 'search';
    if (searchMode ? !searchHasMore : !catalogHasMore) return;

    const id = requestId.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setPageError('');
    try {
      if (searchMode) {
        const data = await searchMedia(activeQuery, searchPage + 1);
        if (id !== requestId.current) return;
        setResults((current) => dedupe([...current, ...data.results]));
        setSearchPage(data.page);
        setSearchHasMore(data.hasMore);
        setSearchSource(data.source);
      } else {
        const data = await fetchCatalogPage(catalogPage + 1);
        if (id !== requestId.current) return;
        setCatalog((current) => dedupe([...current, ...data.items]));
        setCatalogPage(data.page);
        setCatalogHasMore(data.hasMore);
        setCatalogSource(data.source);
      }
    } catch (err) {
      if (id === requestId.current) {
        setPageError(err.message || 'Daha fazla içerik yüklenemedi.');
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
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
  const visible = useMemo(() => filterItems(source, filter), [source, filter]);
  const moodVisible = filterItems(moodItems, filter);
  const moodCounts = mediaCounts(moodItems);
  const featured = filter === 'movie' ? films[0] || null : series[0] || films[0] || null;
  const counts = { all: source.length, tv: series.length, movie: films.length };
  const initialLoading = loading && mode === 'browse' && catalog.length === 0;
  const listLoading = loading && mode === 'search';
  const feedTitle =
    filter === 'tv' ? 'Tüm diziler' : filter === 'movie' ? 'Tüm filmler' : 'Keşif akışı';
  const moodDetails = getMood(mood);
  const recommendationItems = useMemo(
    () => dedupe([...catalog, ...moodItems, ...results]),
    [catalog, moodItems, results]
  );
  const suggestionCandidates = useMemo(
    () =>
      dedupe([
        ...catalog,
        ...results,
        ...moodItems,
        ...history.map((entry) => entry.item),
        ...favoriteEntries.map((entry) => entry.item),
        ...watchlistEntries.map((entry) => entry.item),
      ]),
    [catalog, favoriteEntries, history, moodItems, results, watchlistEntries]
  );
  const filteredSuggestionCandidates = useMemo(
    () => filterItems(suggestionCandidates, filter),
    [filter, suggestionCandidates]
  );
  const titleSuggestions = useMemo(
    () => findTitleSuggestions(activeQuery, filteredSuggestionCandidates, visible),
    [activeQuery, filteredSuggestionCandidates, visible]
  );
  const hasExactSearchMatch = visible.some(
    (item) =>
      normalizeCompactSearchText(getTitle(item)) ===
      normalizeCompactSearchText(activeQuery)
  );
  const hasDirectSearchMatch = visible.some((item) =>
    matchesSearchText(getTitle(item), activeQuery)
  );
  const showTitleSuggestions =
    !hasExactSearchMatch && (visible.length <= 3 || !hasDirectSearchMatch);

  return (
    <div className="app" style={{ '--mood-tint': moodDetails.tint }}>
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
            {mode === 'search' && view === 'discover' && (
              <button type="button" className="btn btn-ghost" onClick={backToShowcase}>
                Vitrine dön
              </button>
            )}
          </form>

          <div className="nav-actions">
            <button
              type="button"
              className="btn btn-ghost history-toggle"
              aria-pressed={view === 'watchlist'}
              onClick={() => {
                setView(view === 'watchlist' ? 'discover' : 'watchlist');
                setSelected(null);
              }}
            >
              {view === 'watchlist' ? 'Keşfet' : 'İzlenecek'}
              <span>{watchlistEntries.length}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost history-toggle"
              aria-pressed={view === 'favorites'}
              onClick={() => {
                setView(view === 'favorites' ? 'discover' : 'favorites');
                setSelected(null);
              }}
            >
              {view === 'favorites' ? 'Keşfet' : 'Favoriler'}
              <span>{favorites.length}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost history-toggle"
              aria-pressed={view === 'history'}
              onClick={() => {
                setView(view === 'history' ? 'discover' : 'history');
                setSelected(null);
              }}
            >
              {view === 'history' ? 'Keşfet' : 'İzleme geçmişim'}
              <span>{history.length}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost history-toggle"
              aria-pressed={view === 'social'}
              onClick={() => {
                setView(view === 'social' ? 'discover' : 'social');
                setSelected(null);
              }}
            >
              {view === 'social' ? 'Keşfet' : 'Sosyal'}
            </button>
            <button
              type="button"
              className="btn btn-ghost auth-toggle"
              disabled={authLoading}
              onClick={() => {
                if (user) handleLogout();
                else setAuthOpen(true);
              }}
            >
              {authLoading ? 'Kontrol ediliyor…' : user ? 'Çıkış yap' : 'Giriş yap'}
            </button>
          </div>
        </div>
      </header>

      <main>
        {view === 'social' ? (
          <SocialPanel
            token={token}
            user={user}
            onRequireAuth={() => setAuthOpen(true)}
          />
        ) : view === 'watchlist' ? (
          <div className="wrap flow history-page">
            <div className="section-head">
              <div>
                <p className="kicker">Sıraya aldığın yapımlar</p>
                <h1>İzlenecek listem</h1>
              </div>
              <span className="count">{watchlistEntries.length} yapım</span>
            </div>
            {authLoading || (user && watchlistLoading) ? (
              <SkeletonGrid />
            ) : authError || authActionError || watchlistError ? (
              <ErrorState
                message={authError || authActionError || watchlistError}
                onRetry={authError || authActionError ? reloadAuth : reloadWatchlist}
              />
            ) : !user ? (
              <div className="auth-prompt">
                <h2>İzleme listen hesabında saklansın.</h2>
                <p>İzleyeceğin film ve dizileri kaydetmek için giriş yap.</p>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => setAuthOpen(true)}
                >
                  Giriş yap veya hesap oluştur
                </button>
              </div>
            ) : watchlistEntries.length ? (
              <div className="feed">
                {watchlistEntries.map((entry) => (
                  <MediaCard
                    key={itemKey(entry.item)}
                    item={entry.item}
                    layout="feed"
                    watchEntry={watchedItems.get(itemKey(entry.item))}
                    onToggleWatched={handleToggleWatched}
                    historyBusy={historyBusy}
                    favoriteEntry={favoriteItems.get(itemKey(entry.item))}
                    onToggleFavorite={handleToggleFavorite}
                    favoritesBusy={favoritesBusy}
                    watchlistEntry={entry}
                    onToggleWatchlist={handleToggleWatchlist}
                    watchlistBusy={watchlistBusy}
                    onSelect={setSelected}
                    matchNote={getMatchNote(entry.item)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="İzleme listen henüz boş"
                message="Daha sonra izlemek istediğin bir yapıma tıkla ve listene ekle."
              />
            )}
          </div>
        ) : view === 'favorites' ? (
          <div className="wrap flow history-page">
            <div className="section-head">
              <div>
                <p className="kicker">Sakladığın hikâyeler</p>
                <h1>Favorilerim</h1>
              </div>
              <span className="count">{favorites.length} yapım</span>
            </div>
            {authLoading || (user && favoritesLoading) ? (
              <SkeletonGrid />
            ) : authError || authActionError || favoritesError ? (
              <ErrorState
                message={authError || authActionError || favoritesError}
                onRetry={authError || authActionError ? reloadAuth : reloadFavorites}
              />
            ) : !user ? (
              <div className="auth-prompt">
                <h2>Favorilerin hesabında saklansın.</h2>
                <p>Favori listeni oluşturmak ve tüm cihazlarından görmek için giriş yap.</p>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => setAuthOpen(true)}
                >
                  Giriş yap veya hesap oluştur
                </button>
              </div>
            ) : favoriteEntries.length ? (
              <div className="feed">
                {favoriteEntries.map((entry) => (
                  <MediaCard
                    key={itemKey(entry.item)}
                    item={entry.item}
                    layout="feed"
                    watchEntry={watchedItems.get(itemKey(entry.item))}
                    onToggleWatched={handleToggleWatched}
                    historyBusy={historyBusy}
                    favoriteEntry={entry}
                    onToggleFavorite={handleToggleFavorite}
                    favoritesBusy={favoritesBusy}
                    onSelect={setSelected}
                    matchNote={getMatchNote(entry.item)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Favori listeni başlat"
                message="Bir yapımın kalp simgesine dokun; seçtiklerin burada görünecek."
              />
            )}
          </div>
        ) : view === 'history' ? (
          <div className="wrap flow history-page">
            <div className="section-head">
              <div>
                <p className="kicker">Senin hikâyelerin</p>
                <h1>İzleme geçmişim</h1>
              </div>
              <span className="count">{history.length} izlenen yapım</span>
            </div>
            {authLoading || (user && historyLoading) ? (
              <SkeletonGrid />
            ) : authError || authActionError || historyError ? (
              <ErrorState
                message={authError || authActionError || historyError}
                onRetry={authError || authActionError ? reloadAuth : reload}
              />
            ) : !user ? (
              <div className="auth-prompt">
                <h2>Geçmişin hesabına kaydedilsin.</h2>
                <p>İzlediklerini saklamak ve sana özel öneriler almak için giriş yap.</p>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => setAuthOpen(true)}
                >
                  Giriş yap veya hesap oluştur
                </button>
              </div>
            ) : history.length ? (
              <div className="feed">
                {history.map((entry) => (
                  <MediaCard
                    key={itemKey(entry.item)}
                    item={entry.item}
                    layout="feed"
                    watchEntry={entry}
                    onToggleWatched={handleToggleWatched}
                    onSelect={setSelected}
                    historyBusy={historyBusy}
                    favoriteEntry={favoriteItems.get(itemKey(entry.item))}
                    onToggleFavorite={handleToggleFavorite}
                    favoritesBusy={favoritesBusy}
                    matchNote={getMatchNote(entry.item)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Geçmişin burada başlayacak"
                message="Bir film veya dizide “İzledim”e dokun; geçmişin ve önerilerin burada saklansın."
              />
            )}
          </div>
        ) : (
          <>
            {mode === 'browse' && (
              <div className="wrap">
                <MoodSelector value={mood} onChange={setMood}>
                  <div className="mood-actions">
                    <button
                      type="button"
                      className="btn btn-gold surprise-button"
                      disabled={authLoading || historyLoading || Boolean(historyError) || moodLoading}
                      onClick={chooseSurprise}
                    >
                      <span aria-hidden="true">✦</span> Bana Bir Şey Seç
                    </button>
                    {surpriseMessage && (
                      <span className="surprise-message" role="status">{surpriseMessage}</span>
                    )}
                  </div>
                </MoodSelector>
              </div>
            )}
            {mode === 'browse' && <SourceNotice source={catalogSource} />}

            {(authError || authActionError || historyError || favoritesError || watchlistError) && (
              <div className="wrap history-error" role="alert">
                <span>
                  {authError ||
                    authActionError ||
                    historyError ||
                    favoritesError ||
                    watchlistError}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={retry}
                >
                  Yeniden dene
                </button>
              </div>
            )}

            {mode === 'browse' && initialLoading && <SkeletonHome />}

            {mode === 'browse' && !initialLoading && error && (
              <div className="wrap state-wrap">
                <ErrorState message={error} onRetry={retry} />
              </div>
            )}

            {mode === 'browse' && !initialLoading && !error && (
              <>
                {moodDetails.id === 'tumu' ? (
                  featured ? (
                    <Hero
                      item={featured}
                      onOpen={setSelected}
                      watchEntry={watchedItems.get(itemKey(featured))}
                      onToggleWatched={handleToggleWatched}
                      historyBusy={historyBusy}
                      favoriteEntry={favoriteItems.get(itemKey(featured))}
                      onToggleFavorite={handleToggleFavorite}
                      favoritesBusy={favoritesBusy}
                      matchNote={getMatchNote(featured)}
                    />
                  ) : (
                    <div className="wrap state-wrap">
                      <EmptyState
                        title="Vitrin boş"
                        message="Gösterilecek trend içerik bulunamadı."
                      />
                    </div>
                  )
                ) : (
                  <section className="wrap mood-results">
                    <div className="mood-heading">
                      <div>
                        <p className="kicker">Mod: {moodDetails.label}</p>
                        <h1>{moodDetails.title}</h1>
                        <p>{moodDetails.description}</p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setMood('tumu')}
                      >
                        Tüm ruh hâlleri
                      </button>
                    </div>
                    {moodError && (
                      <p className="mood-error" role="alert">
                        {moodError}
                      </p>
                    )}
                    <FilterTabs value={filter} onChange={setFilter} counts={moodCounts} />
                    {moodLoading ? (
                      <SkeletonGrid />
                    ) : moodVisible.length ? (
                      <div className="catalog-grid">
                        {moodVisible.map((item, index) => (
                          <MediaCard
                            key={itemKey(item, index)}
                            item={item}
                            onSelect={setSelected}
                            watchEntry={watchedItems.get(itemKey(item))}
                            onToggleWatched={handleToggleWatched}
                            historyBusy={historyBusy}
                            favoriteEntry={favoriteItems.get(itemKey(item))}
                            onToggleFavorite={handleToggleFavorite}
                            favoritesBusy={favoritesBusy}
                            matchNote={getMatchNote(item)}
                            moodMatch={getMoodMatch(item)}
                          />
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="Bu modda sonuç bulunamadı"
                        message="Başka bir ruh hâli seçebilir veya daha sonra yeniden deneyebilirsin."
                      />
                    )}
                  </section>
                )}

                <div className="wrap flow">
                  <PersonalRecommendations
                    items={recommendationItems}
                    history={history}
                    historyLoading={historyLoading}
                    authenticated={Boolean(user)}
                    onSignIn={() => setAuthOpen(true)}
                    mood={mood}
                    onMoodChange={setMood}
                    onSelect={setSelected}
                    watchedItems={watchedItems}
                    onToggleWatched={handleToggleWatched}
                    historyBusy={historyBusy}
                    favoriteItems={favoriteItems}
                    onToggleFavorite={handleToggleFavorite}
                    favoritesBusy={favoritesBusy}
                    getMatchNote={getMatchNote}
                  />

                  {moodDetails.id === 'tumu' && (
                    <>
                      <FilterTabs value={filter} onChange={setFilter} counts={counts} />

                      {filter !== 'movie' && (
                        <Section kicker="Öne çıkan vitrin" title="Diziler" count={series.length}>
                          {series.length > 0 ? (
                            <Rail
                              items={series}
                              onSelect={setSelected}
                              label="Diziler"
                              size="feature"
                              watchedItems={watchedItems}
                              onToggleWatched={handleToggleWatched}
                              historyBusy={historyBusy}
                              favoriteItems={favoriteItems}
                              onToggleFavorite={handleToggleFavorite}
                              favoritesBusy={favoritesBusy}
                              getMatchNote={getMatchNote}
                            />
                          ) : (
                            <EmptyState compact title="Dizi yok" message="Bu listede dizi bulunmuyor." />
                          )}
                        </Section>
                      )}

                      {filter !== 'tv' && (
                        <Section kicker="Beyazperde" title="Filmler" count={films.length}>
                          {films.length > 0 ? (
                            <Rail
                              items={films}
                              onSelect={setSelected}
                              label="Filmler"
                              watchedItems={watchedItems}
                              onToggleWatched={handleToggleWatched}
                              historyBusy={historyBusy}
                              favoriteItems={favoriteItems}
                              onToggleFavorite={handleToggleFavorite}
                              favoritesBusy={favoritesBusy}
                              getMatchNote={getMatchNote}
                            />
                          ) : (
                            <EmptyState compact title="Film yok" message="Bu listede film bulunmuyor." />
                          )}
                        </Section>
                      )}

                      <Section
                        kicker={filter === 'all' ? 'Bu hafta' : 'Liste'}
                        title={feedTitle}
                        count={visible.length}
                      >
                        {visible.length > 0 ? (
                          <div className="feed">
                            {visible.map((item, index) => (
                              <MediaCard
                                key={itemKey(item, index)}
                                item={item}
                                layout="feed"
                                onSelect={setSelected}
                                watchEntry={watchedItems.get(itemKey(item))}
                                onToggleWatched={handleToggleWatched}
                                historyBusy={historyBusy}
                                favoriteEntry={favoriteItems.get(itemKey(item))}
                                onToggleFavorite={handleToggleFavorite}
                                favoritesBusy={favoritesBusy}
                                matchNote={getMatchNote(item)}
                                moodMatch={getMoodMatch(item)}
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
                    </>
                  )}
                </div>
                <PaginationControls
                  hasMore={catalogHasMore}
                  loading={loadingMore}
                  error={pageError}
                  onLoadMore={loadMore}
                />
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

                <SourceNotice source={searchSource} search />
                {!listLoading && !error && showTitleSuggestions && titleSuggestions.length > 0 && (
                  <section className="search-suggestions" aria-label="Benzer başlık önerileri">
                    <p className="search-suggestions-title">Şunları mı demek istediniz?</p>
                    <div className="search-suggestion-list">
                      {titleSuggestions.map((item) => (
                        <button
                          key={itemKey(item)}
                          type="button"
                          className="search-suggestion"
                          onClick={() => handleSuggestionSelect(item)}
                        >
                          <span>{getTitle(item)}</span>
                          <MoodTag mood={getMoodMatch(item)} />
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                <FilterTabs value={filter} onChange={setFilter} counts={counts} />

                {listLoading && <SkeletonGrid />}
                {!listLoading && error && <ErrorState message={error} onRetry={retry} />}
                {!listLoading && !error && visible.length === 0 && (
                  <EmptyState
                    title="Eşleşme bulunamadı"
                    message={
                      titleSuggestions.length
                        ? 'Yakın başlıklardan birini seçerek yeniden arayabilirsiniz.'
                        : `“${activeQuery}” için bu filtrede sonuç yok. Başka bir kelime deneyin veya vitrine dönün.`
                    }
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
                        watchEntry={watchedItems.get(itemKey(item))}
                        onToggleWatched={handleToggleWatched}
                        historyBusy={historyBusy}
                        favoriteEntry={favoriteItems.get(itemKey(item))}
                        onToggleFavorite={handleToggleFavorite}
                        favoritesBusy={favoritesBusy}
                        matchNote={getMatchNote(item)}
                        moodMatch={getMoodMatch(item)}
                      />
                    ))}
                  </div>
                )}
                <PaginationControls
                  hasMore={searchHasMore}
                  loading={loadingMore}
                  error={pageError}
                  onLoadMore={loadMore}
                />
              </div>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <span>Perde</span>
          <span>Afişler TMDB görselleriyle gelir</span>
        </div>
      </footer>

      {selected && (
        <DetailPanel
          item={selected}
          onClose={closeDetail}
          watchEntry={watchedItems.get(itemKey(selected))}
          onToggleWatched={handleToggleWatched}
          historyBusy={historyBusy}
          favoriteEntry={favoriteItems.get(itemKey(selected))}
          onToggleFavorite={handleToggleFavorite}
          favoritesBusy={favoritesBusy}
          watchlistEntry={watchlistItems.get(itemKey(selected))}
          onToggleWatchlist={handleToggleWatchlist}
          watchlistBusy={watchlistBusy}
          moodMatch={getMoodMatch(selected)}
        />
      )}
      <AuthModal
        open={authOpen}
        busy={authLoading}
        onClose={() => setAuthOpen(false)}
        onLogin={login}
        onRegister={register}
      />
    </div>
  );
}