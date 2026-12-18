import { useEffect, useState } from 'react';

export default function AuthModal({ open, busy, onClose, onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose, open]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    try {
      const credentials =
        mode === 'register' ? { username: username.trim(), email: email.trim(), password } : { email: email.trim(), password };
      if (mode === 'register') await onRegister(credentials);
      else await onLogin(credentials);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oturum işlemi tamamlanamadı.');
    }
  }

  return (
    <div className="auth-modal-root">
      <button
        type="button"
        className="auth-modal-backdrop"
        aria-label="Giriş penceresini kapat"
        onClick={() => {
          if (!busy) onClose();
        }}
      />
      <section
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
      >
        <button
          type="button"
          className="auth-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Kapat"
        >
          ×
        </button>
        <p className="kicker">MOODFLIX hesabı</p>
        <h2 id="auth-title">{mode === 'register' ? 'Hesap oluştur' : 'Tekrar hoş geldin'}</h2>
        <p className="muted-copy">
          İzleme geçmişin hesabına kaydedilir ve önerilerini kişiselleştirir.
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label>
              Kullanıcı adı
              <input
                autoComplete="username"
                required
                maxLength={50}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
          )}
          <label>
            E-posta
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Şifre
            <input
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-red" disabled={busy}>
            {busy ? 'İşleniyor…' : mode === 'register' ? 'Hesap oluştur' : 'Giriş yap'}
          </button>
        </form>
        <button
          type="button"
          className="auth-mode-toggle"
          disabled={busy}
          onClick={() => {
            setMode(mode === 'register' ? 'login' : 'register');
            setError('');
          }}
        >
          {mode === 'register' ? 'Zaten hesabın var mı? Giriş yap' : 'Yeni misin? Hesap oluştur'}
        </button>
      </section>
    </div>
  );
}
