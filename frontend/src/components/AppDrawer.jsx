import { useEffect, useRef } from 'react';

const NAV_ITEMS = [
  { id: 'trending', label: 'Bu Haftanın Trendi', icon: 'M4 16l5-5 4 3 7-8M14 6h6v6' },
  { id: 'favorites', label: 'Favoriler', icon: 'M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z' },
  { id: 'history', label: 'İzleme Geçmişi', icon: 'M12 7v5l3 2M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5' },
  { id: 'monthly-summary', label: 'Aylık Özetim', icon: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5' },
  { id: 'notes', label: 'Kendime Notlar', icon: 'M5 4h10l4 4v12H5zM15 4v5h5M8 13h8M8 17h5' },
];

const ADMIN_ITEM = {
  id: 'admin',
  label: 'Admin Paneli',
  icon: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4',
};

export default function AppDrawer({
  open,
  activeView,
  authLoading,
  user,
  onClose,
  onNavigate,
  onLogin,
  onLogout,
  onReset,
  triggerRef,
}) {
  const closeRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    const triggerElement = triggerRef.current;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const buttons = panelRef.current?.querySelectorAll('button:not(:disabled)');
      if (!buttons?.length) {
        event.preventDefault();
        return;
      }
      const firstButton = buttons[0];
      const lastButton = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === firstButton) {
        event.preventDefault();
        lastButton.focus();
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault();
        firstButton.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      triggerElement?.focus({ preventScroll: true });
    };
  }, [onClose, open, triggerRef]);

  if (!open) return null;

  return (
    <div className="app-drawer-layer">
      <button
        type="button"
        className="app-drawer-backdrop"
        aria-label="Menüyü kapat"
        onClick={onClose}
      />
      <aside
        className="app-drawer"
        id="app-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-drawer-title"
        ref={panelRef}
      >
        <div className="app-drawer-heading">
          <div>
            <p className="kicker">MOODFLIX</p>
            <h2 id="app-drawer-title">Menü</h2>
          </div>
          <button
            type="button"
            className="app-drawer-close"
            onClick={onClose}
            ref={closeRef}
            aria-label="Menüyü kapat"
          >
            ×
          </button>
        </div>

        <nav className="app-drawer-nav" aria-label="Ana menü">
          {(user?.role === 'admin' ? [...NAV_ITEMS, ADMIN_ITEM] : NAV_ITEMS).map((item) => {
            const active = activeView === item.id;
            return (
              <button
                type="button"
                className="app-drawer-item"
                key={item.id}
                data-drawer-item={item.id}
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={item.icon} />
                </svg>
                <span>{item.label}</span>
                <span className="app-drawer-chevron" aria-hidden="true">›</span>
              </button>
            );
          })}
        </nav>

        <div className="app-drawer-bottom">
          <button
            type="button"
            className="app-drawer-item"
            disabled={authLoading}
            onClick={user ? onLogout : onLogin}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
            </svg>
            <span>
              {authLoading ? 'Oturum kontrol ediliyor…' : user ? 'Çıkış Yap' : 'Giriş Yap'}
            </span>
          </button>
          <button
            type="button"
            className="app-drawer-item app-drawer-item--danger"
            onClick={onReset}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
            </svg>
            <span>Sayfayı Sil</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
