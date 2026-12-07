import { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, LogOut, Shield } from 'lucide-react';

export default function AccountMenu({ email, role, admin = false, onChangePassword, onSignOut }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const initial = (email || '?').trim().charAt(0).toUpperCase();

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      rootRef.current?.querySelector('.dash-account-trigger')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="dash-account" ref={rootRef}>
      <button
        type="button"
        className="dash-account-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu akun"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dash-account-avatar" aria-hidden="true">{initial}</span>
        <ChevronDown size={16} className="dash-account-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="dash-account-menu" role="menu">
          <div className="dash-account-info">
            <span className="dash-account-avatar dash-account-avatar-lg" aria-hidden="true">{initial}</span>
            <div className="dash-account-text">
              <strong title={email}>{email}</strong>
              <span className="dash-role-pill pill-admin">
                {admin && <Shield size={12} />} {role}
              </span>
            </div>
          </div>

          {onChangePassword && (
            <button
              type="button"
              role="menuitem"
              className="dash-account-item dash-account-item-neutral"
              onClick={() => {
                setOpen(false);
                onChangePassword();
              }}
            >
              <span className="dash-account-item-icon"><KeyRound size={16} /></span>
              <span className="dash-account-item-text">
                <strong>Ganti Password</strong>
                <small>Ubah kata sandi akun Anda</small>
              </span>
            </button>
          )}

          <button type="button" role="menuitem" className="dash-account-item" onClick={onSignOut}>
            <span className="dash-account-item-icon"><LogOut size={16} /></span>
            <span className="dash-account-item-text">
              <strong>Keluar</strong>
              <small>Akhiri sesi di perangkat ini</small>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
