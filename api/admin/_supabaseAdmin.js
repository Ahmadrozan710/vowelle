import { createClient } from '@supabase/supabase-js';

export function getSupabaseAdmin() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !secretKey) {
    return null;
  }

  return createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Memvalidasi JWT Bearer token pemanggil langsung ke Supabase Auth dan memastikan
 * akun memiliki peran `'admin'` di tabel `profiles`. Mengembalikan `null` jika
 * respons error HTTP sudah dikirim.
 */
export async function verifyAdminRequest(req, res) {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi di server.',
      code: 'NO_SECRET_KEY',
    });
    return null;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Token otorisasi tidak ditemukan.' });
    return null;
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData?.user) {
    res.status(401).json({ error: 'Sesi tidak valid atau sudah kedaluwarsa. Silakan login ulang.' });
    return null;
  }

  const { data: callerProfile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, role')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileError || callerProfile?.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Hanya Super Admin yang diizinkan.' });
    return null;
  }

  return { supabaseAdmin, caller: userData.user };
}

export async function findAuthUserByEmail(supabaseAdmin, email) {
  const target = email.trim().toLowerCase();
  const perPage = 1000;

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;

    const users = data?.users || [];
    const found = users.find((u) => (u.email || '').toLowerCase() === target);
    if (found) return found;
    if (users.length < perPage) break;
  }

  return null;
}
