import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Heart, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const ADMIN_WA_NUMBER = (import.meta.env.VITE_ADMIN_WHATSAPP || '').replace(/\D/g, '');
const ADMIN_WA_TEXT = 'Halo admin Vowelle, saya lupa password / butuh bantuan masuk ke akun.';
const ADMIN_WA_URL = ADMIN_WA_NUMBER
  ? `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(ADMIN_WA_TEXT)}`
  : '';

/**
 * Memetakan error autentikasi Supabase dan kesalahan jaringan ke dalam pesan
 * berstruktur (judul + instruksi tindak lanjut) yang ramah bagi pengguna non-teknis.
 */
function getFriendlyLoginError(err) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      title: 'Tidak ada koneksi internet',
      detail: 'Periksa sambungan Wi-Fi atau data seluler Anda, lalu coba masuk kembali.',
    };
  }

  const code = (err?.code || '').toLowerCase();
  const msg = (err?.message || '').toLowerCase();
  const status = err?.status;

  if (
    code === 'invalid_credentials' ||
    msg.includes('invalid login credentials') ||
    msg.includes('invalid email or password')
  ) {
    return {
      title: 'Email atau password belum sesuai',
      detail:
        'Periksa kembali penulisan email serta huruf besar/kecil pada password Anda. Gunakan ikon mata untuk mengecek password, atau hubungi admin jika lupa.',
    };
  }

  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return {
      title: 'Email belum diverifikasi',
      detail:
        'Buka kotak masuk atau folder Spam email Anda untuk klik tautan verifikasi, atau hubungi admin Vowelle.',
    };
  }

  if (
    status === 429 ||
    code.includes('rate_limit') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests')
  ) {
    return {
      title: 'Terlalu banyak percobaan masuk',
      detail:
        'Demi keamanan akun, silakan tunggu sekitar 1–2 menit sebelum mencoba masuk kembali.',
    };
  }

  if (code === 'user_banned' || msg.includes('banned')) {
    return {
      title: 'Akun sedang dinonaktifkan',
      detail: 'Akses akun ini sedang dibatasi. Silakan hubungi admin Vowelle untuk bantuan.',
    };
  }

  if (msg.includes('invalid format') || msg.includes('unable to validate email')) {
    return {
      title: 'Format email belum benar',
      detail: 'Pastikan alamat email ditulis lengkap, misalnya nama@email.com.',
    };
  }

  if (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('network') ||
    msg.includes('timeout')
  ) {
    return {
      title: 'Gagal terhubung ke server',
      detail: 'Koneksi internet sedang tidak stabil. Periksa jaringan Anda lalu coba lagi.',
    };
  }

  if (status >= 500 || msg.includes('database error') || msg.includes('unexpected_failure')) {
    return {
      title: 'Layanan sedang mengalami gangguan',
      detail: 'Sistem belum dapat memproses login saat ini. Silakan coba beberapa saat lagi.',
    };
  }

  return {
    title: 'Belum berhasil masuk',
    detail: 'Pastikan email dan password sudah benar, lalu coba lagi. Jika masih terkendala, hubungi admin Vowelle.',
  };
}

export default function LoginPage() {
  const { signIn, signOut, session, profile, loading, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);

  useEffect(() => {
    if (!loading && session && profile) {
      navigate(profile.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    }
  }, [loading, session, profile, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorInfo(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorInfo({
        title: 'Email belum diisi',
        detail: 'Masukkan alamat email yang diberikan oleh admin Vowelle.',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorInfo({
        title: 'Format email belum benar',
        detail: 'Pastikan alamat email ditulis lengkap, misalnya nama@email.com.',
      });
      return;
    }
    if (!password) {
      setErrorInfo({
        title: 'Password belum diisi',
        detail: 'Masukkan password akun Anda terlebih dahulu.',
      });
      return;
    }

    setSubmitting(true);

    try {
      const { profile: loadedProfile } = await signIn(cleanEmail, password);
      if (!loadedProfile) {
        // Akhiri sesi Auth jika akun tidak lagi memiliki baris profil aktif
        await signOut();
        setErrorInfo({
          title: 'Akun belum aktif di portal',
          detail:
            'Email Anda belum terhubung sebagai pasangan atau pengelola Vowelle. Silakan hubungi admin lewat WhatsApp di bawah.',
        });
        return;
      }
      navigate(loadedProfile.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setErrorInfo(getFriendlyLoginError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dash-shell dash-login-shell">
      <div className="dash-login-card dash-card">
        <div className="dash-login-brand">
          <Heart size={22} className="dash-gold-icon" />
          <span className="dash-brand-name">Vowelle</span>
        </div>

        <h1 className="dash-login-title">Portal Pernikahan Vowelle</h1>
        <p className="dash-muted dash-login-sub">
          Khusus untuk pasangan pengantin dan pengelola Vowelle.
        </p>

        {!isConfigured && (
          <div className="dash-alert dash-alert-warn dash-login-alert" role="status">
            <AlertCircle size={18} className="dash-login-alert-icon" aria-hidden="true" />
            <div className="dash-login-alert-body">
              <strong>Layanan login belum siap</strong>
              <p>Sistem sedang dalam pengaturan. Silakan hubungi pengelola Vowelle.</p>
            </div>
          </div>
        )}

        {errorInfo && (
          <div className="dash-alert dash-alert-error dash-login-alert" role="alert">
            <AlertCircle size={18} className="dash-login-alert-icon" aria-hidden="true" />
            <div className="dash-login-alert-body">
              <strong>{errorInfo.title}</strong>
              <p>{errorInfo.detail}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="dash-form" noValidate>
          <label className="dash-label">
            <span>Email</span>
            <div className="dash-input-icon-wrap">
              <Mail size={16} className="dash-input-icon" />
              <input
                type="email"
                className="dash-input dash-input-with-icon"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorInfo) setErrorInfo(null);
                }}
                required
                autoComplete="email"
              />
            </div>
          </label>

          <label className="dash-label">
            <span>Password</span>
            <div className="dash-input-icon-wrap">
              <Lock size={16} className="dash-input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                className="dash-input dash-input-with-icon dash-input-with-toggle"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorInfo) setErrorInfo(null);
                }}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                className="dash-pwd-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            className="dash-btn dash-btn-primary dash-btn-full"
            disabled={submitting || !isConfigured}
          >
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <div className="dash-login-footer">
          <p className="dash-muted">
            Lupa password atau belum punya akun?{' '}
            {ADMIN_WA_URL ? (
              <a className="dash-login-link" href={ADMIN_WA_URL} target="_blank" rel="noopener noreferrer">
                Hubungi admin via WhatsApp
              </a>
            ) : (
              <span>Hubungi pengelola Vowelle</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
