import { deleteMessagesBatchFromCloudinary } from '../_cloudinary.js';
import { verifyAdminRequest } from './_supabaseAdmin.js';

/**
 * Menghapus data pernikahan secara menyeluruh: membersihkan berkas media di Cloudinary,
 * menghapus seluruh akun pasangan terkait di Supabase Auth, lalu menghapus data pernikahan.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const verified = await verifyAdminRequest(req, res);
  if (!verified) return;

  const { supabaseAdmin } = verified;
  const { weddingId } = req.body || {};

  if (!weddingId) {
    return res.status(400).json({ error: 'weddingId wajib diisi.' });
  }

  const { data: weddingMessages, error: msgErr } = await supabaseAdmin
    .from('messages')
    .select('id, message_type, cloudinary_public_id, file_url')
    .eq('wedding_id', weddingId);

  if (msgErr) {
    return res.status(500).json({ error: msgErr.message });
  }

  try {
    await deleteMessagesBatchFromCloudinary(weddingMessages || []);
  } catch (err) {
    const statusCode = err?.code === 'NO_CLOUDINARY_KEYS' ? 503 : 500;
    return res.status(statusCode).json({
      error: err?.message || 'Gagal menghapus berkas ucapan di Cloudinary.',
    });
  }

  const { data: couples, error: couplesErr } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .eq('wedding_id', weddingId)
    .eq('role', 'couple');

  if (couplesErr) {
    return res.status(500).json({ error: couplesErr.message });
  }

  const failed = [];
  for (const couple of couples || []) {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(couple.id);
    if (error && !/not found/i.test(error.message)) {
      failed.push(error.message);
    }
  }

  if (failed.length > 0) {
    return res.status(400).json({ error: 'Gagal menghapus akun pasangan: ' + failed.join(', ') });
  }

  await supabaseAdmin.from('messages').delete().eq('wedding_id', weddingId);

  const { error: weddingErr } = await supabaseAdmin.from('weddings').delete().eq('id', weddingId);
  if (weddingErr) {
    return res.status(500).json({ error: weddingErr.message });
  }

  return res.status(200).json({
    success: true,
    deletedAccounts: (couples || []).length,
    deletedMedia: (weddingMessages || []).length,
  });
}
