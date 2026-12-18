import { personalizedRecommendations, suggestedMoods } from '../lib/recommendations';
import Rail from './Rail';

export default function PersonalRecommendations({
  items,
  history,
  historyLoading,
  authenticated,
  onSignIn,
  mood,
  onMoodChange,
  onSelect,
  watchedItems,
  onToggleWatched,
  historyBusy,
  favoriteItems,
  onToggleFavorite,
  favoritesBusy,
  getMatchNote,
}) {
  const recommendations = personalizedRecommendations(items, history, mood);
  const moods = suggestedMoods(history);

  if (historyLoading) {
    return (
      <section className="personal-recommendations" aria-busy="true">
        <div className="skeleton skeleton-line" />
      </section>
    );
  }

  if (!authenticated) {
    return (
      <section className="personal-recommendations">
        <p className="kicker">Sana özel</p>
        <h2>İzlediklerin sıradaki hikâyene ilham versin.</h2>
        <p className="muted-copy">
          Geçmişini hesabına kaydet ve sana uygun önerileri gör.
        </p>
        <button type="button" className="btn btn-ghost auth-cta" onClick={onSignIn}>
          Giriş yap veya hesap oluştur
        </button>
      </section>
    );
  }

  if (!history.length) {
    return (
      <section className="personal-recommendations">
        <p className="kicker">Sana özel</p>
        <h2>İzlediklerin sıradaki hikâyene ilham versin.</h2>
        <p className="muted-copy">
          Bir yapımda “İzledim”e dokun; zevkine uygun öneriler burada belirecek.
        </p>
      </section>
    );
  }

  return (
    <section className="personal-recommendations" aria-label="Kişisel öneriler">
      <div className="personal-heading">
        <div>
          <p className="kicker">{history.length} izlenen yapımdan ilhamla</p>
          <h2>Senin için seçtik</h2>
        </div>
        {moods.length > 0 && (
          <div className="suggested-moods" aria-label="Geçmişine göre ruh hâlleri">
            {moods.map(({ mood: suggested }) => (
              <button
                key={suggested.id}
                type="button"
                className="suggested-mood"
                aria-pressed={mood === suggested.id}
                onClick={() => onMoodChange(suggested.id)}
              >
                <span aria-hidden="true">{suggested.emoji}</span>
                {suggested.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {recommendations.length > 0 ? (
        <Rail
          items={recommendations}
          label="Sana özel öneriler"
          onSelect={onSelect}
          watchedItems={watchedItems}
          onToggleWatched={onToggleWatched}
          historyBusy={historyBusy}
          favoriteItems={favoriteItems}
          onToggleFavorite={onToggleFavorite}
          favoritesBusy={favoritesBusy}
          getMatchNote={getMatchNote}
        />
      ) : (
        <p className="muted-copy">
          Bu ruh hâlinde geçmişine uygun yeni bir yapım bulunamadı.
        </p>
      )}
    </section>
  );
}
