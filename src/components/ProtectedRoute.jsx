import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { session, profile, loading, isConfigured } = useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return (
      <div className="dash-shell">
        <div className="dash-card dash-center-card">
          <h2>Konfigurasi Supabase Diperlukan</h2>
          <p className="dash-muted">
            Variabel <code>SUPABASE_URL</code> dan <code>SUPABASE_PUBLISHABLE_KEY</code> belum diatur
            pada berkas <code>.env</code>.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="dash-shell">
        <div className="dash-card dash-center-card">
          <p className="dash-muted">Memuat sesi...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!profile) {
    return (
      <div className="dash-shell">
        <div className="dash-card dash-center-card">
          <h2>Profil Tidak Ditemukan</h2>
          <p className="dash-muted">
            Akun Anda belum terhubung ke profil pengguna. Silakan hubungi Super Admin Vowelle.
          </p>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    const fallbackPath = profile.role === 'admin' ? '/admin' : '/dashboard';
    return <Navigate to={fallbackPath} replace />;
  }

  return children;
}
