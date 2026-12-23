import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  fetchCatalogPages,
  searchMediaPages,
} from './api/discovery';
import AuthModal from './components/AuthModal';
import AppDrawer from './components/AppDrawer';
import DetailPanel from './components/DetailPanel';
import GenreFilter from './components/GenreFilter';
import Hero from './components/Hero';
import MediaCard from './components/MediaCard';
import MoodTag from './components/MoodTag';
import MoodSelector from './components/MoodSelector';
import MonthlyWatchSummary from './components/MonthlyWatchSummary';
import PersonalNotes from './components/PersonalNotes';
import PersonalRecommendations from './components/PersonalRecommendations';
import Rail from './components/Rail';
import { EmptyState, ErrorState, SkeletonGrid, SkeletonHome } from './components/Status';
import useAuth from './hooks/useAuth';
import useFavorites from './hooks/useFavorites';
import useWatchHistory from './hooks/useWatchHistory';
import { getMood, getMoodMatch, loadMoodsFromApi, rankForMood } from './lib/moods';
import AdminPanel from './components/AdminPanel';
import { dedupe, getTitle, itemKey } from './lib/media';
import { filterByGenre, GENRE_FILTERS } from './lib/genreFilters';
import { rankPopularSeries } from './lib/mediaInsights';
import { getRecommendationNote } from './lib/recommendations';
import { normalizeCompactSearchText, matchesSearchText } from './lib/searchText';
import { findTitleSuggestions } from './lib/searchSuggestions';
import './App.css';

const EMPTY_ITEMS = [];
const MONTHLY_PERIOD_STORAGE_PREFIX = 'moodflix_monthly_wrapped_v1_';
const MONTHLY_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;
const monthlyPeriodSnapshots = new Map();
const monthlyPeriodSubscribers = new Set();
const MONTHLY_STORAGE_ERROR =
  'Aylık özet dönemi tarayıcıda saklanamadı. Depolama alanını kontrol edip sayfayı yenileyin.';

function getMonthlyPeriodStorageKey(user) {
  const identity = user?.id ?? user?.email ?? 'account';
  return `${MONTHLY_PERIOD_STORAGE_PREFIX}${encodeURIComponent(String(identity))}`;
}

function getMonthlyPeriodSnapshot(storageKey) {
  if (!storageKey) return null;
  if (monthlyPeriodSnapshots.has(storageKey)) {
    return monthlyPeriodSnapshots.get(storageKey);
  }

  try {
    const period = getInitialMonthlyPeriod(
      window.localStorage.getItem(storageKey),
      Date.now()
    );
    const snapshot = { ...period, storageKey, error: '' };
    monthlyPeriodSnapshots.set(storageKey, snapshot);
    return snapshot;
  } catch {
    const snapshot = {
      periodStart: Date.now(),
      lastSurpriseAt: 0,
      storageKey,
      error: MONTHLY_STORAGE_ERROR,
    };
    monthlyPeriodSnapshots.set(storageKey, snapshot);
    return snapshot;
  }
}

function subscribeToMonthlyPeriod(listener) {
  monthlyPeriodSubscribers.add(listener);
  return () => monthlyPeriodSubscribers.delete(listener);
}

function publishMonthlyPeriod(storageKey, period, error = '') {
  const snapshot = { ...period, storageKey, error };
  monthlyPeriodSnapshots.set(storageKey, snapshot);
  monthlyPeriodSubscribers.forEach((listener) => listener());
  return snapshot;
}

function persistMonthlyPeriod(storageKey) {
  const snapshot = getMonthlyPeriodSnapshot(storageKey);
  if (!snapshot || snapshot.error) return;
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        periodStart: snapshot.periodStart,
        lastSurpriseAt: snapshot.lastSurpriseAt,
      })
    );
  } catch {
    publishMonthlyPeriod(storageKey, snapshot, MONTHLY_STORAGE_ERROR);
  }
}

function updateMonthlyPeriod(storageKey, period) {
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        periodStart: period.periodStart,
        lastSurpriseAt: period.lastSurpriseAt,
      })
    );
    return publishMonthlyPeriod(storageKey, period);
  } catch {
    return publishMonthlyPeriod(
      storageKey,
      period,
      'Yeni özet dönemi kaydedilemedi. Tarayıcı depolama alanını kontrol edin.'
    );
  }
}

function isValidTimestamp(value) {
  return Number.isFinite(value) && value > 0;
}

function getInitialMonthlyPeriod(value, now) {
  if (!value) return { periodStart: now, lastSurpriseAt: 0 };

  try {
    const stored = JSON.parse(value);
    if (!isValidTimestamp(stored?.periodStart)) {
      return { periodStart: now, lastSurpriseAt: 0 };
    }
    return {
      periodStart: stored.periodStart,
      lastSurpriseAt: isValidTimestamp(stored.lastSurpriseAt)
        ? stored.lastSurpriseAt
        : 0,
    };
  } catch {
    return { periodStart: now, lastSurpriseAt: 0 };
  }
}

function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="27" height="27" fill="none">
        <path d="M19 5 25 11 31 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M8 16 12 9h28l-4 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="m16 9 5 7m5-7 5 7m5-7 4 6" stroke="currentColor" strokeWidth="1.5" />
        <rect x="7" y="15" width="34" height="27" rx="4" stroke="currentColor" strokeWidth="2" />
        <rect x="12" y="20" width="24" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="m22 24 7 4-7 4z" fill="currentColor" />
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

function Section({ id, kicker, title, count, children }) {
  return (
    <section className="section" id={id}>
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
  const [genreFilter, setGenreFilter] = useState(null);
  const activeGenreLabel = GENRE_FILTERS.find((genre) => genre.id === genreFilter)?.label;
  const [mood, setMood] = useState('tumu');
  const [moodResults, setMoodResults] = useState({ mood: 'tumu', items: [], error: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrollTarget, setScrollTarget] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [authActionError, setAuthActionError] = useState('');
  const [surpriseMessage, setSurpriseMessage] = useState('');
  const [moodsVersion, setMoodsVersion] = useState(0);
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);
  const drawerTriggerRef = useRef(null);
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
  const requireAuth = useCallback(() => setAuthOpen(true), []);
  const monthlyPeriodStorageKey = user && token ? getMonthlyPeriodStorageKey(user) : '';
  const getMonthlySnapshot = useCallback(
    () => getMonthlyPeriodSnapshot(monthlyPeriodStorageKey),
    [monthlyPeriodStorageKey]
  );
  const monthlyPeriod = useSyncExternalStore(
    subscribeToMonthlyPeriod,
    getMonthlySnapshot,
    () => null
  );
  const monthlyPeriodError = monthlyPeriod?.error || '';
  const monthlySurpriseOpen = Boolean(
    !authLoading &&
      monthlyPeriod &&
      !monthlyPeriod.error &&
      Date.now() - monthlyPeriod.periodStart >= MONTHLY_PERIOD_MS &&
      monthlyPeriod.lastSurpriseAt <= monthlyPeriod.periodStart
  );

  useEffect(() => {
    if (monthlyPeriodStorageKey) persistMonthlyPeriod(monthlyPeriodStorageKey);
  }, [monthlyPeriodStorageKey]);

  useEffect(() => {
    if (!monthlyPeriod || monthlyPeriod.error) return undefined;
    const remaining = monthlyPeriod.periodStart + MONTHLY_PERIOD_MS - Date.now();
    if (remaining <= 0) return undefined;

    const timer = window.setTimeout(
      () => publishMonthlyPeriod(monthlyPeriod.storageKey, monthlyPeriod),
      Math.min(remaining + 10, 2_147_483_647)
    );
    return () => window.clearTimeout(timer);
  }, [monthlyPeriod]);

  const closeMonthlySurprise = useCallback(() => {
    if (!monthlyPeriod?.storageKey) return;

    const now = Date.now();
    updateMonthlyPeriod(monthlyPeriod.storageKey, {
      periodStart: now,
      lastSurpriseAt: now,
    });
  }, [monthlyPeriod]);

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
  const monthlyKnownItems = useMemo(
    () =>
      dedupe([
        ...catalog,
        ...moodItems,
        ...results,
        ...history.map((entry) => entry.item),
        ...favoriteEntries.map((entry) => entry.item),
      ]),
    [catalog, favoriteEntries, history, moodItems, results]
  );
  const monthlySummaryError =
    authError || authActionError || historyError || favoritesError || monthlyPeriodError;
  const monthlySummaryLoading =
    authLoading || Boolean(user && (historyLoading || favoritesLoading));
  const historyBusy =
    authLoading || historyLoading || pending.length > 0;
  const favoritesBusy =
    authLoading || favoritesLoading || favoritesPending.length > 0;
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
      if (!user || !token) {
        requireAuth();
        return;
      }
      void toggleWatched(item);
    },
    [requireAuth, toggleWatched, token, user]
  );
  const handleToggleFavorite = useCallback(
    (item) => {
      if (!user || !token) {
        requireAuth();
        return;
      }
      void toggleFavorite(item);
    },
    [requireAuth, toggleFavorite, token, user]
  );

  const closeDetail = useCallback(() => setSelected(null), []);

  const loadCatalog = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const data = await fetchCatalogPages(1, 3);
      if (id !== requestId.current) return;
      setCatalog(data.items);
      setCatalogPage(data.page);
      setCatalogHasMore(data.hasMore);
      setCatalogSource(data.source);
      setPageError(data.paginationError || '');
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

    fetchCatalogPages(1, 3)
      .then((data) => {
        if (!active || id !== requestId.current) return;
        setCatalog(data.items);
        setCatalogPage(data.page);
        setCatalogHasMore(data.hasMore);
        setCatalogSource(data.source);
        setPageError(data.paginationError || '');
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

  // Admin panelinden yönetilen ruh hâli eşleşmeleri (mood_map) açılışta yüklenir
  useEffect(() => {
    let active = true;
    loadMoodsFromApi().then(() => {
      if (active) setMoodsVersion((version) => version + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const selectedMood = getMood(mood);
    if (selectedMood.id === 'tumu') return undefined;

    let active = true;

    Promise.allSettled(selectedMood.queries.map((term) => searchMediaPages(term, 1, 2)))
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
  }, [catalog, mood, moodsVersion]);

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
      const data = await searchMediaPages(trimmed, 1, 3);
      if (id !== requestId.current) return;
      setResults(data.results);
      setSearchPage(data.page);
      setSearchHasMore(data.hasMore);
      setSearchSource(data.source);
      setPageError(data.paginationError || '');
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

  function backToShowcase(shouldScrollToTop = true) {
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
    if (shouldScrollToTop) window.scrollTo({ top: 0, behavior: 'smooth' });
    if (catalog.length === 0) loadCatalog();
    else setLoading(false);
  }

  function retry() {
    if (authError || authActionError) reloadAuth();
    else if (view === 'history' && historyError) reload();
    else if (view === 'favorites' && favoritesError) reloadFavorites();
    else if (historyError) reload();
    else if (favoritesError) reloadFavorites();
    else if (mode === 'search' && activeQuery) runSearch(activeQuery);
    else loadCatalog();
  }

  function handleLogout() {
    try {
      logout();
      setAuthActionError('');
      setView('discover');
      setSelected(null);
      setAuthOpen(false);
    } catch (err) {
      setAuthActionError(err instanceof Error ? err.message : 'Oturum kapatılamadı.');
    }
  }

  function navigateFromDrawer(destination) {
    setDrawerOpen(false);
    setSelected(null);
    if (destination === 'monthly-summary') {
      setScrollTarget('');
      setView('monthly-summary');
      return;
    }
    if (destination === 'notes') {
      setScrollTarget('');
      setView('notes');
      return;
    }
    if (destination === 'admin') {
      setScrollTarget('');
      setView('admin');
      window.scrollTo({ top: 0 });
      return;
    }
    if (destination === 'favorites' || destination === 'history') {
      setScrollTarget('');
      setView(destination);
      return;
    }

    setScrollTarget(destination === 'trending' ? 'weekly-trending' : '');
    if (destination === 'trending') {
      setMood('tumu');
      setGenreFilter(null);
    }
    backToShowcase(false);
  }

  function resetPageState() {
    const confirmed = window.confirm(
      'Yalnızca arama, filtre ve sayfa görünümü sıfırlanacak. Hesap, favoriler, izleme geçmişi ve yorumlar korunacak. Devam edilsin mi?'
    );
    if (!confirmed) return;

    requestId.current += 1;
    loadingMoreRef.current = false;
    setQuery('');
    setActiveQuery('');
    setResults([]);
    setSearchPage(1);
    setSearchHasMore(false);
    setSearchSource('tmdb');
    setLoadingMore(false);
    setPageError('');
    setMode('browse');
    setView('discover');
    setFilter('all');
    setGenreFilter(null);
    setMood('tumu');
    setMoodResults({ mood: 'tumu', items: [], error: '' });
    setSelected(null);
    setAuthOpen(false);
    setAuthActionError('');
    setSurpriseMessage('');
    setError('');
    setScrollTarget('');
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (catalog.length === 0) loadCatalog();
    else setLoading(false);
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
        const data = await searchMediaPages(activeQuery, searchPage + 1, 3);
        if (id !== requestId.current) return;
        setResults((current) => dedupe([...current, ...data.results]));
        setSearchPage(data.page);
        setSearchHasMore(data.hasMore);
        setSearchSource(data.source);
        setPageError(data.paginationError || '');
      } else {
        const data = await fetchCatalogPages(catalogPage + 1, 3);
        if (id !== requestId.current) return;
        setCatalog((current) => dedupe([...current, ...data.items]));
        setCatalogPage(data.page);
        setCatalogHasMore(data.hasMore);
        setCatalogSource(data.source);
        setPageError(data.paginationError || '');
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
  const genreSource = useMemo(
    () => filterByGenre(source, genreFilter),
    [genreFilter, source]
  );
  const series = useMemo(
    () => genreSource.filter((item) => item.media_type === 'tv'),
    [genreSource]
  );
  const popularSeries = useMemo(
    () => rankPopularSeries(catalog, favoriteEntries, genreFilter),
    [catalog, favoriteEntries, genreFilter]
  );
  const films = useMemo(
    () => genreSource.filter((item) => item.media_type === 'movie'),
    [genreSource]
  );
  const visible = useMemo(() => filterItems(genreSource, filter), [filter, genreSource]);
  const moodGenreItems = useMemo(
    () => filterByGenre(moodItems, genreFilter),
    [genreFilter, moodItems]
  );
  const moodVisible = filterItems(moodGenreItems, filter);
  const moodCounts = mediaCounts(moodGenreItems);
  const featured = filter === 'movie' ? films[0] || null : series[0] || films[0] || null;
  const counts = { all: genreSource.length, tv: series.length, movie: films.length };
  const initialLoading = loading && mode === 'browse' && catalog.length === 0;
  const listLoading = loading && mode === 'search';
  const feedTitle =
    filter === 'tv' ? 'Tüm diziler' : filter === 'movie' ? 'Tüm filmler' : 'Keşif akışı';
  const moodDetails = getMood(mood);
  const recommendationCandidates = useMemo(
    () => dedupe([...catalog, ...moodItems, ...results]),
    [catalog, moodItems, results]
  );
  const recommendationItems = useMemo(
    () => filterByGenre(recommendationCandidates, genreFilter),
    [genreFilter, recommendationCandidates]
  );
  const suggestionCandidates = useMemo(
    () =>
      dedupe([
        ...catalog,
        ...results,
        ...moodItems,
        ...history.map((entry) => entry.item),
        ...favoriteEntries.map((entry) => entry.item),
      ]),
    [catalog, favoriteEntries, history, moodItems, results]
  );
  const filteredSuggestionCandidates = useMemo(
    () => filterByGenre(filterItems(suggestionCandidates, filter), genreFilter),
    [filter, genreFilter, suggestionCandidates]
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

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    if (!scrollTarget || mode !== 'browse' || view !== 'discover' || loading) return undefined;

    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(scrollTarget);
      if (!target) return;
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      setScrollTarget('');
    });
    return () => window.cancelAnimationFrame(frame);
  }, [catalog.length, filter, genreFilter, loading, mode, mood, scrollTarget, view]);

  return (
    <div className="app" style={{ '--mood-tint': moodDetails.tint }}>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <button type="button" className="brand" onClick={backToShowcase}>
            <Mark />
            <span>
              <strong>MOODFLIX</strong>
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
            <button type="submit" className="btn btn-red">
              Ara
            </button>
            {mode === 'search' && view === 'discover' && (
              <button type="button" className="btn btn-ghost" onClick={backToShowcase}>
                Vitrine dön
              </button>
            )}
          </form>

          <div className="nav-actions">
            {user?.role === 'admin' && (
              <button
                type="button"
                className={`btn ${view === 'admin' ? 'btn-red' : 'btn-ghost'} admin-nav-button`}
                aria-current={view === 'admin' ? 'page' : undefined}
                onClick={() => navigateFromDrawer('admin')}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4" />
                </svg>
                <span>Admin Paneli</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost menu-toggle"
              ref={drawerTriggerRef}
              aria-expanded={drawerOpen}
              aria-controls="app-drawer"
              aria-label={drawerOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              onClick={() => setDrawerOpen((open) => !open)}
            >
              <span className="menu-toggle-icon" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span className="menu-toggle-label">Menü</span>
            </button>
          </div>
        </div>
      </header>

      <AppDrawer
        open={drawerOpen}
        activeView={view}
        authLoading={authLoading}
        user={user}
        onClose={closeDrawer}
        onNavigate={navigateFromDrawer}
        onLogin={() => {
          setDrawerOpen(false);
          setAuthOpen(true);
        }}
        onLogout={() => {
          handleLogout();
          setDrawerOpen(false);
        }}
        onReset={resetPageState}
        triggerRef={drawerTriggerRef}
      />

      <main>
        {view === 'admin' ? (
          <AdminPanel
            user={user}
            token={token}
            authLoading={authLoading}
            onRequireAuth={requireAuth}
          />
        ) : view === 'monthly-summary' ? (
          <MonthlyWatchSummary
            history={history}
            favoriteEntries={favoriteEntries}
            knownItems={monthlyKnownItems}
            periodStart={monthlyPeriod?.periodStart}
            loading={monthlySummaryLoading}
            authenticated={Boolean(user && token)}
            userId={user?.id}
            error={monthlySummaryError}
            onSignIn={requireAuth}
          />
        ) : view === 'notes' ? (
          <PersonalNotes
            history={history}
            loading={authLoading || Boolean(user && historyLoading)}
            error={authError || authActionError || historyError}
            authenticated={Boolean(user && token)}
            userId={user?.id}
            onRequireAuth={requireAuth}
            onRetry={reload}
          />
        ) : view === 'favorites' ? (
          <div className="wrap flow history-page favorites-page">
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
                  className="btn btn-red"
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
                  className="btn btn-red"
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
                      className="btn btn-red surprise-button"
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
                <GenreFilter value={genreFilter} onChange={setGenreFilter} />
              </div>
            )}
            {mode === 'browse' && <SourceNotice source={catalogSource} />}

            {(authError || authActionError || historyError || favoritesError) && (
              <div className="wrap history-error" role="alert">
                <span>{authError || authActionError || historyError || favoritesError}</span>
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
                      moodMatch={getMoodMatch(featured)}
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
                        message={
                          activeGenreLabel
                            ? `${activeGenreLabel} türünde bu ruh hâline uygun içerik bulunamadı.`
                            : 'Başka bir ruh hâli seçebilir veya daha sonra yeniden deneyebilirsin.'
                        }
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
                    onSignIn={requireAuth}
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

                      {filter !== 'movie' && popularSeries.length > 0 && (
                        <Section
                          kicker="Favorilerden ve yüksek puanlardan"
                          title="En Çok Favorilenen Diziler & Popüler"
                          count={popularSeries.length}
                        >
                          <Rail
                            items={popularSeries}
                            onSelect={setSelected}
                            label="En çok favorilenen ve popüler diziler"
                            size="feature"
                            watchedItems={watchedItems}
                            onToggleWatched={handleToggleWatched}
                            historyBusy={historyBusy}
                            favoriteItems={favoriteItems}
                            onToggleFavorite={handleToggleFavorite}
                            favoritesBusy={favoritesBusy}
                            getMatchNote={getMatchNote}
                          />
                        </Section>
                      )}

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
                        id="weekly-trending"
                        kicker={filter === 'all' ? 'Bu haftanın trendi' : 'Liste'}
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
                            message={
                              activeGenreLabel
                                ? `${activeGenreLabel} türü için bu listede içerik bulunamadı.`
                                : 'Bu filtrede gösterilecek içerik bulunamadı.'
                            }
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
                <GenreFilter value={genreFilter} onChange={setGenreFilter} />
                <FilterTabs value={filter} onChange={setFilter} counts={counts} />

                {listLoading && <SkeletonGrid />}
                {!listLoading && error && <ErrorState message={error} onRetry={retry} />}
                {!listLoading && !error && visible.length === 0 && (
                  <EmptyState
                    title="Eşleşme bulunamadı"
                    message={
                      titleSuggestions.length
                        ? 'Yakın başlıklardan birini seçerek yeniden arayabilirsiniz.'
                        : activeGenreLabel
                          ? `“${activeQuery}” için ${activeGenreLabel} türünde sonuç yok. Başka bir kelime deneyin veya tür filtresini temizleyin.`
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
          <span>MOODFLIX</span>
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
          moodMatch={getMoodMatch(selected)}
          user={user}
          token={token}
          authLoading={authLoading}
          onRequireAuth={requireAuth}
        />
      )}
      {monthlySurpriseOpen && (
        <MonthlyWatchSummary
          history={history}
          favoriteEntries={favoriteEntries}
          knownItems={monthlyKnownItems}
          periodStart={monthlyPeriod?.periodStart}
          loading={monthlySummaryLoading}
          authenticated={Boolean(user && token)}
          userId={user?.id}
          error={monthlySummaryError}
          onSignIn={requireAuth}
          isModal
          onClose={closeMonthlySurprise}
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
