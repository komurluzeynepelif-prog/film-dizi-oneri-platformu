import { useMemo, useRef, useState } from 'react';
import { getTitle, getTypeLabel, getYear, itemKey } from '../lib/media';
import { getMoodMatch } from '../lib/moods';
import { getGenreNames } from '../lib/mediaMetadata';
import { getPersonalStorageKey, NOTE_STORAGE_PREFIX } from '../lib/personalStorage';

const QUICK_EMOJIS = ['🎬', '🔥', '😱', '🤯', '😭', '😂', '✨', '❤️', '👏', '🍿'];
const NOTE_PALETTES = [
  { accent: '#e65f76', wash: 'rgba(126, 19, 49, 0.3)' },
  { accent: '#efa64f', wash: 'rgba(157, 83, 24, 0.3)' },
  { accent: '#a58aff', wash: 'rgba(81, 57, 164, 0.3)' },
  { accent: '#56c6c2', wash: 'rgba(24, 111, 121, 0.3)' },
  { accent: '#64bd91', wash: 'rgba(29, 102, 72, 0.3)' },
  { accent: '#f0c45b', wash: 'rgba(157, 112, 22, 0.3)' },
];

const GENRE_PALETTES = [
  {
    ids: [27, 53, 80, 9648, 10752, 10768],
    terms: ['korku', 'gerilim', 'suç', 'gizem', 'savaş'],
    palette: NOTE_PALETTES[0],
  },
  {
    ids: [12, 28, 10759],
    terms: ['macera', 'aksiyon'],
    palette: NOTE_PALETTES[1],
  },
  {
    ids: [14, 878, 10765],
    terms: ['fantastik', 'bilim kurgu'],
    palette: NOTE_PALETTES[2],
  },
  {
    ids: [18, 36, 10749],
    terms: ['dram', 'tarih', 'romantik'],
    palette: NOTE_PALETTES[4],
  },
  {
    ids: [35, 16, 10751, 10402, 10762],
    terms: ['komedi', 'animasyon', 'aile', 'müzik', 'çocuk'],
    palette: NOTE_PALETTES[5],
  },
];

function getNoteStorageKey(userId, item) {
  return getPersonalStorageKey(NOTE_STORAGE_PREFIX, userId, itemKey(item));
}

function getNotePalette(item) {
  const genreNames = getGenreNames(item).toLocaleLowerCase('tr-TR');
  const genreIds = [
    ...(Array.isArray(item.genre_ids) ? item.genre_ids : []),
    ...(Array.isArray(item.genres)
      ? item.genres.map((genre) => (typeof genre === 'object' ? genre?.id : null))
      : []),
  ];
  const matchedGenre = GENRE_PALETTES.find(
    ({ ids, terms }) =>
      genreIds.some((id) => ids.includes(id)) ||
      terms.some((term) => genreNames.includes(term))
  );
  if (matchedGenre) return matchedGenre.palette;

  const mood = getMoodMatch(item);
  if (mood?.id === 'gergin') return NOTE_PALETTES[0];
  if (mood?.id === 'bilimkurgu') return NOTE_PALETTES[2];
  if (mood?.id === 'uzgun' || mood?.id === 'aglamak') return NOTE_PALETTES[4];
  if (mood?.id === 'mutlu' || mood?.id === 'keyifli' || mood?.id === 'kafa') {
    return NOTE_PALETTES[5];
  }

  const seed = `${getTitle(item)}:${item.id ?? ''}`;
  const hash = [...seed].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 7);
  return NOTE_PALETTES[hash % NOTE_PALETTES.length];
}

function formatWatchedDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default function PersonalNotes({
  history,
  loading,
  error,
  authenticated,
  userId,
  onRequireAuth,
  onRetry,
}) {
  const items = useMemo(() => {
    const seen = new Set();
    return (Array.isArray(history) ? history : [])
      .filter((entry) => entry?.item && entry.item.id != null)
      .filter((entry) => {
        const key = itemKey(entry.item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [history]);
  const [selectedKey, setSelectedKey] = useState('');
  const [savedNotes, setSavedNotes] = useState({});
  const [draftState, setDraftState] = useState({ key: '', value: '' });
  const [message, setMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const textareaRef = useRef(null);
  const { loadedNotes, storageError } = useMemo(() => {
    if (!authenticated) return { loadedNotes: {}, storageError: '' };

    const storedNotes = {};
    try {
      items.forEach((entry) => {
        const key = itemKey(entry.item);
        const note = window.localStorage.getItem(getNoteStorageKey(userId, entry.item));
        if (note !== null) storedNotes[key] = note;
      });
      return { loadedNotes: storedNotes, storageError: '' };
    } catch {
      return {
        loadedNotes: storedNotes,
        storageError: 'Notlar yüklenemedi. Tarayıcı depolama alanı kontrol edilmelidir.',
      };
    }
  }, [authenticated, items, userId]);
  const notesByKey = useMemo(
    () => ({ ...loadedNotes, ...savedNotes }),
    [loadedNotes, savedNotes]
  );
  const draft =
    draftState.key === selectedKey
      ? draftState.value
      : notesByKey[selectedKey] || '';
  const selectedEntry = items.find((entry) => itemKey(entry.item) === selectedKey);
  const selectedItem = selectedEntry?.item;

  function handleSave() {
    if (!authenticated) {
      onRequireAuth();
      return;
    }
    if (!selectedItem) return;

    try {
      window.localStorage.setItem(getNoteStorageKey(userId, selectedItem), draft);
      setSavedNotes((current) => ({ ...current, [selectedKey]: draft }));
      setSaveError('');
      setMessage('Notun bu yapım için kaydedildi.');
    } catch {
      setSaveError('Not kaydedilemedi. Tarayıcı depolama alanı kontrol edilmelidir.');
    }
  }

  function insertEmoji(emoji) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? draft.length;
    const end = textarea?.selectionEnd ?? draft.length;
    const nextDraft = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    setDraftState({ key: selectedKey, value: nextDraft });
    setMessage('');
    setSaveError('');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  return (
    <div className="wrap flow personal-notes-page">
      <header className="section-head">
        <div>
          <p className="kicker">Sahne sahne sende kalanlar</p>
          <h1>Kendime Notlar</h1>
        </div>
        {authenticated && !loading && !error && (
          <span className="count">{items.length} izlenen yapım</span>
        )}
      </header>

      {loading ? (
        <p className="personal-notes-state" role="status">İzleme geçmişin yükleniyor…</p>
      ) : error ? (
        <div className="personal-notes-state is-error" role="alert">
          <p>İzleme geçmişi yüklenemedi.</p>
          <button type="button" className="btn btn-ghost" onClick={onRetry}>Yeniden dene</button>
        </div>
      ) : !authenticated ? (
        <div className="personal-notes-empty">
          <span aria-hidden="true">✦</span>
          <h2>Hikâyelerini notlarınla biriktir.</h2>
          <p>İzleme geçmişini ve kişisel notlarını görmek için giriş yap.</p>
          <button type="button" className="btn btn-red" onClick={onRequireAuth}>Giriş Yap</button>
        </div>
      ) : items.length === 0 ? (
        <div className="personal-notes-empty">
          <span aria-hidden="true">✦</span>
          <h2>İlk hikâyen için yer hazır.</h2>
          <p>Bir film veya dizide “İzledim”e dokunduğunda burada kendine özel notlar tutabilirsin.</p>
        </div>
      ) : (
        <div className="personal-notes-layout">
          <section className="personal-notes-list" aria-label="İzlenen yapımlar">
            {items.map((entry) => {
              const { item } = entry;
              const key = itemKey(item);
              const palette = getNotePalette(item);
              const title = getTitle(item);
              const genres = getGenreNames(item);
              const hasNote = Object.prototype.hasOwnProperty.call(notesByKey, key);

              return (
                <button
                  type="button"
                  className="personal-note-card"
                  key={key}
                  style={{
                    '--note-accent': palette.accent,
                    '--note-wash': palette.wash,
                  }}
                  aria-pressed={selectedKey === key}
                  onClick={() => {
                    setSelectedKey(key);
                    setMessage('');
                    setSaveError('');
                  }}
                >
                  <span className="personal-note-card-mark" aria-hidden="true">✦</span>
                  <span className="personal-note-card-copy">
                    <strong>{title}</strong>
                    <span>
                      {[
                        getTypeLabel(item),
                        getYear(item),
                        formatWatchedDate(entry.watchedAt || entry.watched_at),
                        genres,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {hasNote && <small>Notun hazır</small>}
                  </span>
                  <span className="personal-note-card-arrow" aria-hidden="true">›</span>
                </button>
              );
            })}
          </section>

          {selectedItem ? (
            <section
              className="personal-note-editor"
              aria-labelledby="personal-note-editor-title"
              style={{
                '--note-accent': getNotePalette(selectedItem).accent,
                '--note-wash': getNotePalette(selectedItem).wash,
              }}
            >
              <div className="personal-note-editor-heading">
                <div>
                  <p className="kicker">Kendine ayırdığın alan</p>
                  <h2 id="personal-note-editor-title">{getTitle(selectedItem)}</h2>
                  <p>{getGenreNames(selectedItem) || getTypeLabel(selectedItem)}</p>
                </div>
                <span aria-hidden="true">✍️</span>
              </div>
              <label className="sr-only" htmlFor="personal-note-textarea">
                Bu yapım hakkındaki kişisel notun
              </label>
              <textarea
                ref={textareaRef}
                id="personal-note-textarea"
                value={draft}
                onChange={(event) => {
                setDraftState({ key: selectedKey, value: event.target.value });
                  setMessage('');
                setSaveError('');
                }}
                placeholder="Sende kalan sahneleri, hissettirdiklerini ya da tekrar izlemek istediğin anları yaz…"
                maxLength={10000}
              />
              <div className="personal-note-emojis" aria-label="Hızlı emoji ekle">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`${emoji} emojisini nota ekle`}
                    onClick={() => insertEmoji(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="personal-note-editor-footer">
                <span>{draft.length}/10000</span>
                <button type="button" className="btn btn-red" onClick={handleSave}>
                  Notu kaydet
                </button>
              </div>
              {(message || storageError || saveError) && (
                <p className={storageError || saveError ? 'personal-note-feedback is-error' : 'personal-note-feedback'} role="status">
                  {saveError || storageError || message}
                </p>
              )}
            </section>
          ) : (
            <div className="personal-note-editor-empty">
              <span aria-hidden="true">✧</span>
              <p>Bir yapım seç; sende bıraktığı izleri burada sakla.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
