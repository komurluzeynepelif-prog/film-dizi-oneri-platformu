import { useMemo, useState } from 'react';
import { summarizeMonthlyHistory } from '../lib/mediaInsights';

function SummaryStat({ label, value, detail }) {
  return (
    <div className="monthly-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

export default function MonthlyWatchSummary({
  history,
  loading,
  authenticated,
  error,
  onSignIn,
}) {
  const [selectedMonth, setSelectedMonth] = useState('');
  const months = useMemo(() => summarizeMonthlyHistory(history), [history]);
  const activeMonth = months.find((month) => month.id === selectedMonth) || months[0];

  return (
    <section
      className="monthly-summary"
      id="monthly-watch-summary"
      aria-labelledby="monthly-summary-title"
    >
      <div className="monthly-summary-heading">
        <div>
          <p className="kicker">Senin izleme günlüğün</p>
          <h2 id="monthly-summary-title">Aylık İzleme Özeti</h2>
        </div>
        {activeMonth && (
          <label className="month-picker">
            <span className="sr-only">Özet ayı seç</span>
            <select
              value={activeMonth.id}
              onChange={(event) => setSelectedMonth(event.target.value)}
            >
              {months.map((month) => (
                <option key={month.id} value={month.id}>
                  {month.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {loading ? (
        <p className="monthly-summary-message" aria-live="polite">
          İzleme özetin yükleniyor…
        </p>
      ) : error ? (
        <p className="monthly-summary-message is-error" role="alert">
          İzleme özeti yüklenemedi.
        </p>
      ) : !authenticated ? (
        <div className="monthly-summary-empty">
          <p>İzlediklerin burada aylık bir hikâyeye dönüşsün.</p>
          <button type="button" className="btn btn-red" onClick={onSignIn}>
            Giriş yap
          </button>
        </div>
      ) : activeMonth ? (
        <div className="monthly-summary-content" aria-live="polite">
          <SummaryStat
            label="Bu ay izlediklerin"
            value={activeMonth.count}
            detail="izlenen yapım"
          />
          <SummaryStat
            label="Baskın ruh hâli"
            value={
              activeMonth.mood
                ? `${activeMonth.mood.emoji} ${activeMonth.mood.label}`
                : 'Henüz belirgin değil'
            }
            detail={activeMonth.mood ? 'İzlediğin başlıklardan çıkarım' : ''}
          />
          <SummaryStat
            label="Öne çıkan tür"
            value={activeMonth.genre || 'Tür bilgisi yok'}
          />
        </div>
      ) : (
        <div className="monthly-summary-empty">
          <p>
            Henüz izleme kaydın yok. Bir film veya dizide “İzledim”e dokun; aylık
            özetin burada oluşsun.
          </p>
        </div>
      )}
    </section>
  );
}
