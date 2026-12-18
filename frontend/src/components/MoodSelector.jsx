import { MOODS } from '../lib/moods';

export default function MoodSelector({ value, onChange, children }) {
  const activeMood = MOODS.find((mood) => mood.id === value) || MOODS[0];

  return (
    <section className="mood-section" aria-label="Ruh hâli seçimi">
      <div className="section-head">
        <div>
          <p className="kicker">Moduna göre keşfet</p>
          <h2>Bugün nasıl hissediyorsun?</h2>
        </div>
        {children || <span className="count">Bir his, binlerce hikâye</span>}
      </div>
      <div className="mood-options" role="group" aria-label="Ruh hâli">
        {MOODS.map((mood) => (
          <button
            key={mood.id}
            type="button"
            className="mood-option"
            data-active={value === mood.id}
            data-mood={mood.id}
            style={{ '--mood-tint': mood.tint }}
            aria-pressed={value === mood.id}
            onClick={() => onChange(mood.id)}
          >
            <span className="mood-emoji" aria-hidden="true">
              {mood.emoji}
            </span>
            <span className="mood-option-copy">
              <strong>{mood.label}</strong>
              <small>{mood.id === 'tumu' ? 'Tüm hikâyeler' : 'Bu hisse göre seç'}</small>
            </span>
          </button>
        ))}
      </div>
      <p className="mood-quote" style={{ '--mood-tint': activeMood.tint }} aria-live="polite">
        <span aria-hidden="true">{activeMood.emoji}</span>
        <span className="mood-quote-copy">
          <strong>Bugünün notu</strong>
          <span>{activeMood.quote}</span>
        </span>
      </p>
    </section>
  );
}
