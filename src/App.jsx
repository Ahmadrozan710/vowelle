import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './App.css';
import './styles/dashboard.css';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import ProtectedRoute from './components/ProtectedRoute';
import GuestBook from './GuestBook';
import LoginPage from './pages/LoginPage';
import CoupleDashboard from './pages/CoupleDashboard';
import AdminDashboard from './pages/AdminDashboard';

const LEGACY_THEME_ROUTES = ['green', 'blue', 'red', 'orange', 'white'];

/**
 * Mengarahkan rute akar (`/`): tautan QR dengan `?wedding=...` langsung membuka
 * buku tamu, sementara pengunjung tanpa parameter diarahkan ke portal login/dashboard.
 */
function RootEntry() {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);

  if (searchParams.get('wedding')) {
    return <GuestBook />;
  }

  if (loading) {
    return (
      <div className="dash-shell dash-login-shell">
        <div className="dash-card dash-center-card">
          <p className="dash-muted">Memuat aplikasi...</p>
        </div>
      </div>
    );
  }

  if (session && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  return <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootEntry />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/guest" element={<GuestBook />} />
          {LEGACY_THEME_ROUTES.map((themePath) => (
            <Route key={themePath} path={`/${themePath}`} element={<GuestBook />} />
          ))}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['couple', 'admin']}>
                <CoupleDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
