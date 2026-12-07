import { useEffect, useState } from 'react';
import { AlertCircle, Check, Eye, EyeOff, Lock, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const MIN_PASSWORD_LENGTH = 8;

function formatPasswordChangeError(err) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      title: 'Tidak ada koneksi internet',
      detail: 'Periksa sambungan Wi-Fi atau data seluler Anda, lalu coba kembali.',
    };
  }

  const code = (err?.code || '').toLowerCase();
  const msg = (err?.message || '').toLowerCase();

  if (code === 'wrong_old_password') {
    return {
      title: 'Password lama belum sesuai',
      detail: 'Periksa kembali huruf besar/kecil pada password lama Anda menggunakan ikon mata.',
    };
  }

  if (err?.status === 429 || code.includes('rate_limit') || msg.includes('rate limit')) {
    return {
      title: 'Terlalu banyak percobaan',
      detail: 'Demi keamanan akun, tunggu sekitar 1–2 menit sebelum mencoba kembali.',
    };
  }

  if (msg.includes('same_password') || msg.includes('different from the old password')) {
    return {
      title: 'Password baru masih sama',
      detail: 'Buat password baru yang berbeda dari password lama Anda.',
    };
  }

  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return {
      title: 'Gagal terhubung ke server',
      detail: 'Koneksi internet sedang tidak stabil. Silakan coba beberapa saat lagi.',
    };
  }

  return {
    title: 'Gagal memperbarui password',
    detail: err?.message || 'Terjadi kendala saat menyimpan password baru. Silakan coba lagi.',
  };
}

export default function ChangePasswordModal({ onClose }) {
  const { changePassword } = useAuth();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorInfo(null);

    if (!oldPassword) {
      setErrorInfo({
        title: 'Password lama belum diisi',
        detail: 'Masukkan password Anda saat ini untuk verifikasi keamanan.',
      });
      return;
    }

    if (!newPassword) {
      setErrorInfo({
        title: 'Password baru belum diisi',
        detail: `Masukkan password baru minimal ${MIN_PASSWORD_LENGTH} karakter.`,
      });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrorInfo({
        title: 'Password baru terlalu pendek',
        detail: `Gunakan minimal ${MIN_PASSWORD_LENGTH} karakter agar akun Anda tetap aman.`,
      });
      return;
    }

    if (newPassword === oldPassword) {
      setErrorInfo({
        title: 'Password baru masih sama',
        detail: 'Buat password baru yang berbeda dari password lama Anda.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorInfo({
        title: 'Konfirmasi password belum cocok',
        detail: 'Pastikan password baru dan pengulangannya diketik sama persis.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(oldPassword, newPassword);
      setSucceeded(true);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorInfo(formatPasswordChangeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="dash-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        className="dash-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-pwd-title"
      >
        <div className="dash-modal-header">
          <div>
            <h3 id="change-pwd-title">Ganti Password</h3>
            <p className="dash-muted">
              {succeeded
                ? 'Kata sandi akun pasangan Anda sudah diperbarui.'
                : 'Masukkan password lama sebelum membuat password baru.'}
            </p>
          </div>
          <button
            type="button"
            className="dash-icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        {succeeded ? (
          <>
            <div className="dash-success-card">
              <span className="dash-success-icon" aria-hidden="true">
                <Check size={22} />
              </span>
              <p className="dash-muted">
                Password baru Anda sudah aktif. Gunakan password baru ini saat masuk kembali di
                perangkat lain.
              </p>
            </div>
            <div className="dash-modal-actions">
              <button type="button" className="dash-btn dash-btn-primary" onClick={onClose}>
                Selesai
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="dash-form" noValidate>
            {errorInfo && (
              <div className="dash-alert dash-alert-error dash-login-alert" role="alert">
                <AlertCircle size={18} className="dash-login-alert-icon" aria-hidden="true" />
                <div className="dash-login-alert-body">
                  <strong>{errorInfo.title}</strong>
                  <p>{errorInfo.detail}</p>
                </div>
              </div>
            )}

            <label className="dash-label">
              <span>Password lama</span>
              <div className="dash-input-icon-wrap">
                <Lock size={16} className="dash-input-icon" />
                <input
                  type={showOld ? 'text' : 'password'}
                  className="dash-input dash-input-with-icon dash-input-with-toggle"
                  placeholder="Masukkan password saat ini"
                  value={oldPassword}
                  onChange={(e) => {
                    setOldPassword(e.target.value);
                    if (errorInfo) setErrorInfo(null);
                  }}
                  autoComplete="current-password"
                  autoFocus
                  required
                />
                <button
                  type="button"
                  className="dash-pwd-toggle"
                  onClick={() => setShowOld((v) => !v)}
                  aria-label={showOld ? 'Sembunyikan password lama' : 'Lihat password lama'}
                >
                  {showOld ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <label className="dash-label">
              <span>
                Password baru <em className="dash-required-note">(min. {MIN_PASSWORD_LENGTH} karakter)</em>
              </span>
              <div className="dash-input-icon-wrap">
                <Lock size={16} className="dash-input-icon" />
                <input
                  type={showNew ? 'text' : 'password'}
                  className="dash-input dash-input-with-icon dash-input-with-toggle"
                  placeholder="Buat password baru"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (errorInfo) setErrorInfo(null);
                  }}
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  required
                />
                <button
                  type="button"
                  className="dash-pwd-toggle"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Sembunyikan password baru' : 'Lihat password baru'}
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <label className="dash-label">
              <span>Konfirmasi password baru</span>
              <div className="dash-input-icon-wrap">
                <Lock size={16} className="dash-input-icon" />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  className="dash-input dash-input-with-icon dash-input-with-toggle"
                  placeholder="Ketik ulang password baru"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errorInfo) setErrorInfo(null);
                  }}
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  required
                />
                <button
                  type="button"
                  className="dash-pwd-toggle"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={
                    showConfirm ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'
                  }
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <div className="dash-modal-actions">
              <button
                type="button"
                className="dash-btn dash-btn-ghost"
                onClick={onClose}
                disabled={submitting}
              >
                Batal
              </button>
              <button type="submit" className="dash-btn dash-btn-primary" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Simpan Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
