import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Link2, X } from 'lucide-react';
import { buildGuestUrl } from '../lib/supabase';

// Komponen modal pratinjau dan unduh QR Code buku tamu
export default function QrCodeModal({ wedding, onClose }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const guestUrl = wedding ? buildGuestUrl(wedding.slug, wedding.default_theme) : '';

  // Pembuatan data gambar QR Code dari tautan tamu
  useEffect(() => {
    if (!guestUrl) return;
    let active = true;
    QRCode.toDataURL(guestUrl, {
      width: 512,
      margin: 2,
      color: {
        dark: '#0a0a0a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => console.error('QR generation error:', err));

    return () => {
      active = false;
    };
  }, [guestUrl]);

  if (!wedding) return null;

  // Penyalinan tautan tamu ke clipboard
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(guestUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert('Salin link berikut: ' + guestUrl);
    }
  };

  // Pengunduhan berkas gambar QR Code berformat PNG
  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `Vowelle-QR-${wedding.slug}.png`;
    link.click();
  };

  return (
    <div className="dash-modal-backdrop" onClick={onClose}>
      <div
        className="dash-modal dash-qr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dash-modal-header">
          <div>
            <h3 id="qr-modal-title">QR Code Buku Tamu</h3>
            <p className="dash-muted">{wedding.couple_name}</p>
          </div>
          <button type="button" className="dash-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="dash-qr-card">
          <div className="dash-qr-frame">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={`QR Code ${wedding.couple_name}`} className="dash-qr-img" />
            ) : (
              <p className="dash-qr-loading">Membuat QR Code...</p>
            )}
          </div>
          <p className="dash-qr-caption">Tamu cukup memindai kode ini untuk membuka buku tamu</p>
        </div>

        <div className="dash-link-field">
          <Link2 size={16} className="dash-link-field-icon" aria-hidden="true" />
          <input
            type="text"
            readOnly
            value={guestUrl}
            aria-label="Link buku tamu"
            onFocus={(e) => e.target.select()}
          />
          <button type="button" className="dash-link-field-copy" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? 'Tersalin' : 'Salin'}</span>
          </button>
        </div>

        <div className="dash-qr-actions">
          <a href={guestUrl} target="_blank" rel="noreferrer" className="dash-btn dash-btn-secondary">
            <ExternalLink size={16} />
            <span>Buka halaman</span>
          </a>
          <button type="button" className="dash-btn dash-btn-primary" onClick={handleDownloadQr}>
            <Download size={16} />
            <span>Unduh PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}