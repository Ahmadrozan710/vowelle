import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || import.meta.env.SUPABASE_URL;
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Membuat instance klien tanpa penyimpanan sesi lokal agar operasi autentikasi
 * sekunder (mis. fallback pendaftaran akun pasangan) tidak menimpa sesi Super Admin aktif.
 */
export function createEphemeralClient() {
  if (!isSupabaseConfigured) return null;
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export const WEDDING_THEMES = [
  { id: 'red', label: 'Crimson Romance (Red)', swatch: '#6d1623' },
  { id: 'green', label: 'Botanical Garden (Green)', swatch: '#1b3b24' },
  { id: 'blue-night', label: 'Starry Night (Blue)', swatch: '#0e1b38' },
  { id: 'orange', label: 'Sunset Terracotta (Orange)', swatch: '#9c4221' },
  { id: 'elegant', label: 'Ivory & Gold (Elegant)', swatch: '#2b241d' },
];

export function slugifyWeddingName(name) {
  return name
    .trim()
    .replace(/&/g, ' ')
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_');
}

export function buildGuestUrl(slug, theme) {
  const baseUrl = window.location.origin;
  const params = new URLSearchParams();
  params.set('wedding', slug);
  if (theme) params.set('theme', theme);
  return `${baseUrl}/guest?${params.toString()}`;
}

/**
 * Mengambil access_token terbaru dari sesi Supabase dan menyegarkannya secara otomatis
 * apabila token sudah kedaluwarsa (mis. setelah perangkat sleep/hibernasi).
 */
export async function getFreshAccessToken(fallbackToken = '') {
  if (!supabase) return fallbackToken;

  const { data } = await supabase.auth.getSession();
  const current = data?.session;
  if (!current) return fallbackToken;

  const expiresAtMs = (current.expires_at || 0) * 1000;
  if (expiresAtMs && expiresAtMs - Date.now() < 60_000) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed?.session?.access_token) {
      return refreshed.session.access_token;
    }
  }

  return current.access_token || fallbackToken;
}

export async function deleteMessageWithMedia(messageId, accessToken) {
  if (!messageId) {
    throw new Error('ID pesan tidak valid.');
  }

  const sendDeleteRequest = async (token) => {
    try {
      return await fetch('/api/delete-message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
        body: JSON.stringify({ messageId }),
      });
    } catch {
      throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.');
    }
  };

  const token = await getFreshAccessToken(accessToken);
  let response = await sendDeleteRequest(token);

  // Jika token di memori baru saja kedaluwarsa, paksa refresh sesi satu kali sebelum gagal
  if (response.status === 401 && supabase) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed?.session?.access_token) {
      response = await sendDeleteRequest(refreshed.session.access_token);
    } else {
      await supabase.auth.signOut();
    }
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Layanan server penghapusan pesan (/api/delete-message) tidak aktif.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || 'Gagal menghapus pesan.');
  }

  return data;
}
