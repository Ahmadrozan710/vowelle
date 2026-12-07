import { verifyAdminRequest } from './_supabaseAdmin.js';

/**
 * Menghapus akun pasangan dari Supabase Auth beserta baris profilnya.
 * Menolak penghapusan akun yang sedang aktif maupun sesama Super Admin.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const verified = await verifyAdminRequest(req, res);
  if (!verified) return;

  const { supabaseAdmin, caller } = verified;
  const { userId } = req.body || {};

  if (!userId) {
    return res.status(400).json({ error: 'userId wajib diisi.' });
  }

  if (userId === caller.id) {
    return res.status(400).json({ error: 'Anda tidak dapat menghapus akun yang sedang digunakan.' });
  }

  const { data: target } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (target?.role === 'admin') {
    return res.status(400).json({ error: 'Akun Super Admin tidak dapat dihapus dari sini.' });
  }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error && !/not found/i.test(error.message)) {
    return res.status(400).json({ error: error.message });
  }

  await supabaseAdmin.from('profiles').delete().eq('id', userId);

  return res.status(200).json({ success: true });
}
