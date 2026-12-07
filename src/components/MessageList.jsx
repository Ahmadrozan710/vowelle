import { useMemo, useRef, useState } from 'react';
import { Download, MessageSquare, Mic, Pause, Play, Search, Trash2 } from 'lucide-react';

function formatDateTime(isoString) {
  if (!isoString) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

function formatDuration(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null;
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60).toString().padStart(2, '0');
  const secs = (total % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

// Format waktu pemutar: m:ss
function formatClock(seconds) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
}

// Pemutar suara. Rekaman browser (webm) sering tanpa metadata durasi sehingga pemutar
// bawaan menampilkan 0:00 / 0:00. Di sini durasi diambil dari data tersimpan sebagai cadangan.
function AudioPlayer({ src, fallbackDuration }) {
  const audioRef = useRef(null);
  const fixingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(
    Number.isFinite(fallbackDuration) && fallbackDuration > 0 ? fallbackDuration : 0
  );

  const syncDuration = (audio) => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
  };

  // Jika durasi tidak terbaca (Infinity), paksa browser menghitungnya lalu kembali ke awal
  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      syncDuration(audio);
      return;
    }
    fixingRef.current = true;
    const finish = () => {
      audio.removeEventListener('timeupdate', finish);
      syncDuration(audio);
      audio.currentTime = 0;
      fixingRef.current = false;
      setCurrent(0);
    };
    audio.addEventListener('timeupdate', finish);
    audio.currentTime = 1e101;
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      // Hanya satu rekaman yang diputar pada satu waktu
      document.querySelectorAll('audio').forEach((el) => {
        if (el !== audio) el.pause();
      });
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    const value = Number(e.target.value);
    if (audio) audio.currentTime = value;
    setCurrent(value);
  };

  const max = duration || 0;
  const progress = max ? Math.min(100, (current / max) * 100) : 0;

  return (
    <div className="dash-player">
      <button
        type="button"
        className="dash-player-btn"
        onClick={togglePlay}
        aria-label={playing ? 'Jeda' : 'Putar'}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <input
        type="range"
        className="dash-player-range"
        min={0}
        max={max || 1}
        step="0.05"
        value={Math.min(current, max || 1)}
        onChange={handleSeek}
        aria-label="Posisi putar"
        style={{ '--p': `${progress}%` }}
      />
      <span className="dash-player-time">
        {formatClock(current)} / {formatClock(max)}
      </span>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={(e) => syncDuration(e.currentTarget)}
        onTimeUpdate={(e) => {
          if (!fixingRef.current) setCurrent(e.currentTarget.currentTime);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
      />
    </div>
  );
}

export default function MessageList({ messages, loading, onDeleteMessage, emptyHint }) {
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const stats = useMemo(() => {
    const audioCount = messages.filter((m) => m.message_type === 'audio').length;
    const textCount = messages.filter((m) => m.message_type === 'text').length;
    return { total: messages.length, audio: audioCount, text: textCount };
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (filterType !== 'all' && msg.message_type !== filterType) return false;
      if (!q) return true;
      const matchName = msg.guest_name?.toLowerCase().includes(q);
      const matchText = msg.text_content?.toLowerCase().includes(q);
      return matchName || matchText;
    });
  }, [messages, filterType, searchQuery]);

  const handleDelete = async (msg) => {
    if (!onDeleteMessage) return;
    setDeletingId(msg.id);
    try {
      await onDeleteMessage(msg.id);
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  };

  // Hasilkan berkas .txt langsung dari teks di memori tanpa perlu request ulang ke Cloudinary
  const handleDownloadText = (msg) => {
    const content = `Dari: ${msg.guest_name}\nTanggal: ${formatDateTime(msg.created_at)}\n\n${msg.text_content || ''}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${msg.guest_name.replace(/\s+/g, '_')}_wish.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="dash-messages-wrap">
      <div className="dash-stats-grid">
        <div className="dash-stat-card">
          <span className="dash-stat-label">Total Ucapan</span>
          <strong className="dash-stat-value">{stats.total}</strong>
        </div>
        <div className="dash-stat-card">
          <span className="dash-stat-label">Voice Note</span>
          <strong className="dash-stat-value">{stats.audio}</strong>
        </div>
        <div className="dash-stat-card">
          <span className="dash-stat-label">Pesan Teks</span>
          <strong className="dash-stat-value">{stats.text}</strong>
        </div>
      </div>

      <div className="dash-toolbar">
        <div className="dash-tabs">
          <button
            type="button"
            className={`dash-tab ${filterType === 'all' ? 'active' : ''}`}
            onClick={() => setFilterType('all')}
          >
            Semua ({stats.total})
          </button>
          <button
            type="button"
            className={`dash-tab ${filterType === 'audio' ? 'active' : ''}`}
            onClick={() => setFilterType('audio')}
          >
            <Mic size={14} /> Audio ({stats.audio})
          </button>
          <button
            type="button"
            className={`dash-tab ${filterType === 'text' ? 'active' : ''}`}
            onClick={() => setFilterType('text')}
          >
            <MessageSquare size={14} /> Teks ({stats.text})
          </button>
        </div>

        <div className="dash-search-box">
          <Search size={16} className="dash-search-icon" />
          <input
            type="text"
            className="dash-input dash-search-input"
            placeholder="Cari nama tamu atau isi pesan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="dash-card dash-empty-state">
          <p className="dash-muted">Memuat pesan tamu...</p>
        </div>
      ) : filteredMessages.length === 0 ? (
        <div className="dash-card dash-empty-state dash-empty-rich">
          <span className="dash-empty-icon">
            {messages.length === 0 ? <MessageSquare size={26} /> : <Search size={26} />}
          </span>
          <strong className="dash-empty-title">
            {messages.length === 0 ? 'Belum ada ucapan' : 'Tidak ada yang cocok'}
          </strong>
          <p className="dash-muted">
            {messages.length === 0
              ? emptyHint || 'Ucapan tamu akan muncul di sini setelah mereka mengirimnya lewat buku tamu.'
              : 'Coba kata kunci lain atau ganti filter di atas.'}
          </p>
          {messages.length > 0 && (
            <button
              type="button"
              className="dash-btn dash-btn-secondary dash-btn-sm"
              onClick={() => {
                setSearchQuery('');
                setFilterType('all');
              }}
            >
              Reset pencarian
            </button>
          )}
        </div>
      ) : (
        <div className="dash-messages-grid">
          {filteredMessages.map((msg) => {
            const duration = formatDuration(msg.duration_seconds);
            return (
              <article key={msg.id} className="dash-card dash-message-card">
                <div className="dash-message-header">
                  <div className="dash-message-who">
                    <span className="dash-avatar" aria-hidden="true">
                      {(msg.guest_name || '?').trim().charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <h4 className="dash-guest-name">{msg.guest_name}</h4>
                      <span className="dash-message-date">{formatDateTime(msg.created_at)}</span>
                    </div>
                  </div>
                  <span className={`dash-badge ${msg.message_type === 'audio' ? 'badge-audio' : 'badge-text'}`}>
                    {msg.message_type === 'audio' ? (
                      <>
                        <Mic size={12} /> Audio{duration ? ` • ${duration}` : ''}
                      </>
                    ) : (
                      <>
                        <MessageSquare size={12} /> Teks
                      </>
                    )}
                  </span>
                </div>

                {msg.message_type === 'audio' ? (
                  <AudioPlayer src={msg.file_url} fallbackDuration={msg.duration_seconds} />
                ) : (
                  <div className="dash-text-wrap">
                    <p className="dash-text-body">
                      {msg.text_content || 'Pesan tersimpan sebagai berkas teks.'}
                    </p>
                  </div>
                )}

                <div className="dash-message-footer">
                  {msg.message_type === 'audio' ? (
                    <a
                      href={msg.file_url}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="dash-btn dash-btn-secondary dash-btn-sm"
                    >
                      <Download size={14} /> Unduh Audio
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="dash-btn dash-btn-secondary dash-btn-sm"
                      onClick={() => handleDownloadText(msg)}
                    >
                      <Download size={14} /> Unduh Teks
                    </button>
                  )}

                  {onDeleteMessage &&
                    (confirmId === msg.id ? (
                      <span className="dash-confirm-inline" role="group" aria-label="Konfirmasi hapus">
                        <span className="dash-confirm-text">Hapus pesan ini?</span>
                        <button
                          type="button"
                          className="dash-btn dash-btn-danger dash-btn-sm"
                          onClick={() => handleDelete(msg)}
                          disabled={deletingId === msg.id}
                        >
                          {deletingId === msg.id ? 'Menghapus...' : 'Ya, hapus'}
                        </button>
                        <button
                          type="button"
                          className="dash-btn dash-btn-ghost dash-btn-sm"
                          onClick={() => setConfirmId(null)}
                          disabled={deletingId === msg.id}
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="dash-btn dash-btn-danger dash-btn-sm"
                        onClick={() => setConfirmId(msg.id)}
                      >
                        <Trash2 size={14} /> Hapus
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}