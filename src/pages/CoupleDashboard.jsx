import { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Copy, ExternalLink, Heart, QrCode, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { buildGuestUrl, deleteMessageWithMedia, supabase, WEDDING_THEMES } from '../lib/supabase';
import MessageList from '../components/MessageList';
import QrCodeModal from '../components/QrCodeModal';
import ChangePasswordModal from '../components/ChangePasswordModal';
import AccountMenu from '../components/AccountMenu';

async function queryWeddingMessages(weddingId) {
  if (!supabase || !weddingId) {
    return { data: [], error: null };
  }
  return supabase
    .from('messages')
    .select('*')
    .eq('wedding_id', weddingId)
    .order('created_at', { ascending: false });
}

export default function CoupleDashboard() {
  const { session, profile, wedding, signOut, refreshProfile } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const weddingId = profile?.wedding_id;

  const fetchMessages = useCallback(async () => {
    setLoadingMessages(true);
    setErrorMsg('');
    const { data, error } = await queryWeddingMessages(weddingId);
    if (error) {
      setErrorMsg('Gagal memuat ucapan tamu: ' + error.message);
    } else {
      setMessages(data || []);
    }
    setLoadingMessages(false);
  }, [weddingId]);

  useEffect(() => {
    let active = true;
    queryWeddingMessages(weddingId).then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setErrorMsg('Gagal memuat ucapan tamu: ' + error.message);
      } else {
        setMessages(data || []);
      }
      setLoadingMessages(false);
    });
    return () => {
      active = false;
    };
  }, [weddingId]);

  const handleDeleteMessage = async (messageId) => {
    setErrorMsg('');
    try {
      await deleteMessageWithMedia(messageId, session?.access_token);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch (err) {
      setErrorMsg('Gagal menghapus pesan: ' + err.message);
    }
  };

  const handleCopyGuestLink = async () => {
    if (!wedding) return;
    const url = buildGuestUrl(wedding.slug, wedding.default_theme);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      alert('Salin link tamu: ' + url);
    }
  };

  const themeInfo = WEDDING_THEMES.find((t) => t.id === wedding?.default_theme);

  return (
    <div className="dash-shell">
      <header className="dash-topbar">
        <div className="dash-brand">
          <Heart size={20} className="dash-gold-icon" />
          <span className="dash-brand-name">Vowelle</span>
        </div>

        <div className="dash-topbar-actions">
          <AccountMenu
            email={profile?.email}
            role="Couple Portal"
            onChangePassword={() => setShowPasswordModal(true)}
            onSignOut={signOut}
          />
        </div>
      </header>

      <main className="dash-container">
        {!weddingId || !wedding ? (
          <div className="dash-card dash-empty-state">
            <h2>Pernikahan Belum Terhubung</h2>
            <p className="dash-muted">
              Akun Anda belum dihubungkan ke data pernikahan mana pun. Silakan hubungi Admin Vowelle
              untuk menghubungkan akun Anda.
            </p>
            <button
              type="button"
              className="dash-btn dash-btn-secondary"
              onClick={refreshProfile}
            >
              <RefreshCw size={15} /> Muat Ulang Profil
            </button>
          </div>
        ) : (
          <>
            <section className="dash-card dash-hero-card">
              <div>
                <span className="dash-eyebrow">Buku Tamu Digital</span>
                <h1 className="dash-couple-heading">{wedding.couple_name}</h1>
                <div className="dash-meta-row">
                  <span className={`dash-status-dot ${wedding.is_active ? 'active' : 'inactive'}`}>
                    {wedding.is_active ? 'Buku Tamu Aktif' : 'Buku Tamu Nonaktif'}
                  </span>
                  {wedding.wedding_date && (
                    <span className="dash-meta-item">
                      <Calendar size={14} /> {wedding.wedding_date}
                    </span>
                  )}
                  {themeInfo && (
                    <span className="dash-meta-item">
                      <span
                        className="dash-theme-swatch"
                        style={{ backgroundColor: themeInfo.swatch }}
                      />
                      {themeInfo.label}
                    </span>
                  )}
                </div>
              </div>

              <div className="dash-hero-actions">
                <button
                  type="button"
                  className="dash-btn dash-btn-secondary"
                  onClick={handleCopyGuestLink}
                >
                  {copiedLink ? <Check size={16} /> : <Copy size={16} />}
                  <span>{copiedLink ? 'Link Tersalin' : 'Salin Link Tamu'}</span>
                </button>
                <button
                  type="button"
                  className="dash-btn dash-btn-primary"
                  onClick={() => setShowQrModal(true)}
                >
                  <QrCode size={16} /> QR Code Tamu
                </button>
                <a
                  href={buildGuestUrl(wedding.slug, wedding.default_theme)}
                  target="_blank"
                  rel="noreferrer"
                  className="dash-btn dash-btn-secondary"
                >
                  <ExternalLink size={16} /> Lihat Halaman
                </a>
                <button
                  type="button"
                  className="dash-btn dash-btn-secondary"
                  onClick={fetchMessages}
                  title="Muat ulang pesan"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </section>

            {errorMsg && <div className="dash-alert dash-alert-error">{errorMsg}</div>}

            <MessageList
              messages={messages}
              loading={loadingMessages}
              onDeleteMessage={handleDeleteMessage}
              emptyHint="Belum ada ucapan dari tamu. Bagikan link atau QR Code buku tamu Anda di meja resepsi!"
            />
          </>
        )}
      </main>

      {showQrModal && wedding && (
        <QrCodeModal wedding={wedding} onClose={() => setShowQrModal(false)} />
      )}

      {showPasswordModal && (
        <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />
      )}
    </div>
  );
}
