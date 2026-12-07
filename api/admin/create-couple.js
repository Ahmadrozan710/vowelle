import { findAuthUserByEmail, verifyAdminRequest } from './_supabaseAdmin.js';

/**
 * Membuat akun pasangan baru atau memperbarui kredensial jika email sudah terdaftar
 * pada pernikahan yang sama, lalu menautkan profilnya di tabel `profiles`.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const verified = await verifyAdminRequest(req, res);
  if (!verified) return;

  const { supabaseAdmin } = verified;
  const { email, password, fullName, weddingId } = req.body || {};

  if (!email || !password || !weddingId) {
    return res.status(400).json({ error: 'Email, password, dan pernikahan wajib diisi.' });
  }

  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Password minimal 8 karakter.' });
  }

  const { data: wedding, error: weddingErr } = await supabaseAdmin
    .from('weddings')
    .select('id, couple_name')
    .eq('id', weddingId)
    .maybeSingle();

  if (weddingErr || !wedding) {
    return res.status(404).json({ error: 'Data pernikahan tidak ditemukan.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const displayName = (fullName || wedding.couple_name || '').trim();
  const userAttributes = {
    password: String(password),
    email_confirm: true,
    user_metadata: { full_name: displayName },
    app_metadata: { role: 'couple', wedding_id: weddingId },
  };

  let userId;

  const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email: cleanEmail,
    ...userAttributes,
  });

  if (!createErr && created?.user) {
    userId = created.user.id;
  } else {
    const existing = await findAuthUserByEmail(supabaseAdmin, cleanEmail);
    if (!existing) {
      return res.status(400).json({ error: createErr?.message || 'Gagal membuat akun pasangan.' });
    }

    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('role, wedding_id')
      .eq('id', existing.id)
      .maybeSingle();

    if (existingProfile?.role === 'admin') {
      return res
        .status(400)
        .json({ error: 'Email ini milik Super Admin dan tidak bisa dijadikan akun pasangan.' });
    }

    if (existingProfile?.wedding_id && existingProfile.wedding_id !== weddingId) {
      return res.status(400).json({
        error: 'Email ini sudah dipakai oleh akun pasangan pernikahan lain. Gunakan email lain.',
      });
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
      existing.id,
      userAttributes
    );
    if (updateErr) {
      return res.status(400).json({ error: updateErr.message });
    }
    userId = existing.id;
  }

  const { data: profile, error: upsertErr } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: userId,
        email: cleanEmail,
        full_name: displayName,
        role: 'couple',
        wedding_id: weddingId,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (upsertErr) {
    return res.status(500).json({ error: upsertErr.message });
  }

  return res.status(201).json({ profile });
}
