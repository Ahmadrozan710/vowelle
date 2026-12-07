import { deleteMessageFromCloudinary } from './_cloudinary.js';
import { getSupabaseAdmin } from './admin/_supabaseAdmin.js';

/**
 * Menghapus satu pesan tamu beserta berkas medianya di Cloudinary.
 * Diizinkan bagi Super Admin atau akun pasangan pemilik `wedding_id` terkait.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({
      error: 'SUPABASE_URL atau SUPABASE_SECRET_KEY belum diatur di server (.env / Vercel).',
      code: 'NO_SECRET_KEY',
    });
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData?.user) {
    return res.status(401).json({ error: 'Sesi sudah berakhir. Silakan muat ulang halaman dan masuk kembali.' });
  }

  const { data: callerProfile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, role, wedding_id')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileError || !callerProfile) {
    return res.status(403).json({ error: 'Profil pengguna tidak ditemukan.' });
  }

  const { messageId } = req.body || {};
  if (!messageId) {
    return res.status(400).json({ error: 'ID pesan wajib diisi.' });
  }

  const { data: message, error: msgError } = await supabaseAdmin
    .from('messages')
    .select('id, wedding_id, message_type, cloudinary_public_id, file_url')
    .eq('id', messageId)
    .maybeSingle();

  if (msgError) {
    return res.status(500).json({ error: 'Gagal membaca data pesan: ' + msgError.message });
  }

  if (!message) {
    return res.status(404).json({ error: 'Pesan sudah tidak ditemukan.' });
  }

  const isAdmin = callerProfile.role === 'admin';
  const isOwningCouple =
    callerProfile.role === 'couple' &&
    Boolean(callerProfile.wedding_id) &&
    callerProfile.wedding_id === message.wedding_id;

  if (!isAdmin && !isOwningCouple) {
    return res.status(403).json({ error: 'Akses ditolak. Anda tidak berhak menghapus pesan ini.' });
  }

  try {
    // Hapus aset di Cloudinary terlebih dahulu agar tidak meninggalkan berkas yatim (orphan) bila gagal
    const cloudinaryStatus = await deleteMessageFromCloudinary(message);

    const { error: deleteErr } = await supabaseAdmin
      .from('messages')
      .delete()
      .eq('id', message.id);

    if (deleteErr) {
      return res.status(500).json({
        error: 'Berkas media terhapus, namun gagal menghapus catatan database: ' + deleteErr.message,
      });
    }

    return res.status(200).json({
      success: true,
      cloudinary: cloudinaryStatus,
    });
  } catch (err) {
    const statusCode = err?.code === 'NO_CLOUDINARY_KEYS' ? 503 : 500;
    return res.status(statusCode).json({
      error: err?.message || 'Gagal menghapus pesan dari Cloudinary.',
      code: err?.code,
    });
  }
}
