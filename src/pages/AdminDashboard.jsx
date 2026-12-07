import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Edit3,
  Eye,
  Heart,
  Info,
  Link2,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import {
  buildGuestUrl,
  createEphemeralClient,
  deleteMessageWithMedia,
  getFreshAccessToken,
  slugifyWeddingName,
  supabase,
  WEDDING_THEMES,
} from '../lib/supabase';
import MessageList from '../components/MessageList';
import QrCodeModal from '../components/QrCodeModal';
import AccountMenu from '../components/AccountMenu';

const DRAWER_MIN = 380;
const DRAWER_DEFAULT = 480;
const DRAWER_STORAGE_KEY = 'vowelle.drawerWidth';
const clampDrawer = (w) => Math.max(DRAWER_MIN, Math.min(w, Math.round(window.innerWidth * 0.9)));

const INITIAL_WEDDING_FORM = {
  id: null,
  couple_name: '',
  slug: '',
  wedding_date: '',
  default_theme: 'red',
  is_active: true,
  createCoupleAccount: true,
  coupleEmail: '',
  couplePassword: '',
};

const INITIAL_COUPLE_FORM = {
  weddingId: '',
  fullName: '',
  email: '',
  password: '',
};

const MIN_PASSWORD_LENGTH = 8;

/**
 * Menghasilkan password acak kriptografis tanpa bias modulo (rejection sampling)
 * serta menghindari karakter ambigu seperti I/l/1 dan O/0 agar mudah diketik pasangan.
 */
function generateRandomPassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const randomIndex = (max) => {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let val;
    do {
      crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % max;
  };

  const safeLength = Math.max(MIN_PASSWORD_LENGTH, length);
  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
  ];
  while (chars.length < safeLength) {
    chars.push(all[randomIndex(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export default function AdminDashboard() {
  const { session, profile, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState('weddings');
  const [weddingQuery, setWeddingQuery] = useState('');
  const [coupleQuery, setCoupleQuery] = useState('');
  const [weddings, setWeddings] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [messageCounts, setMessageCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [showWeddingForm, setShowWeddingForm] = useState(false);
  const [drawerWidth, setDrawerWidth] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem(DRAWER_STORAGE_KEY));
      return saved ? clampDrawer(saved) : DRAWER_DEFAULT;
    } catch {
      return DRAWER_DEFAULT;
    }
  });
  const drawerDragging = useRef(false);
  const [weddingForm, setWeddingForm] = useState(INITIAL_WEDDING_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [savingWedding, setSavingWedding] = useState(false);

  const [coupleForm, setCoupleForm] = useState(INITIAL_COUPLE_FORM);
  const [creatingCouple, setCreatingCouple] = useState(false);
  const [showCoupleForm, setShowCoupleForm] = useState(false);
  const [createdCouple, setCreatedCouple] = useState(null);

  const [selectedWedding, setSelectedWedding] = useState(null);
  const [weddingMessages, setWeddingMessages] = useState([]);
  const [loadingWeddingMessages, setLoadingWeddingMessages] = useState(false);

  const [qrWedding, setQrWedding] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [createdHandover, setCreatedHandover] = useState(null);
  const [copiedHandover, setCopiedHandover] = useState(false);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
  };

  // Notifikasi sukses/peringatan ditutup otomatis; pesan error dipertahankan hingga ditindaklanjuti
  useEffect(() => {
    if (!feedback.text || feedback.type === 'error') return undefined;
    const timer = setTimeout(
      () => setFeedback({ type: '', text: '' }),
      feedback.type === 'warn' ? 10000 : 5000
    );
    return () => clearTimeout(timer);
  }, [feedback]);

  const loadAllData = useCallback(async () => {
    if (!supabase) return { weddings: [], profiles: [], counts: {}, errors: [] };

    const [weddingsRes, profilesRes, messagesMetaRes] = await Promise.all([
      supabase.from('weddings').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('messages').select('id, wedding_id'),
    ]);

    const errors = [];
    if (weddingsRes.error) errors.push('Gagal memuat daftar pernikahan: ' + weddingsRes.error.message);
    if (profilesRes.error) errors.push('Gagal memuat daftar akun: ' + profilesRes.error.message);

    const counts = {};
    if (!messagesMetaRes.error && messagesMetaRes.data) {
      for (const row of messagesMetaRes.data) {
        counts[row.wedding_id] = (counts[row.wedding_id] || 0) + 1;
      }
    }

    return {
      weddings: weddingsRes.data || [],
      profiles: profilesRes.data || [],
      counts,
      errors,
    };
  }, []);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    const result = await loadAllData();
    if (result.errors.length > 0) {
      showNotice('error', result.errors[0]);
    }
    setWeddings(result.weddings);
    setProfiles(result.profiles);
    setMessageCounts(result.counts);
    setLoading(false);
  }, [loadAllData]);

  useEffect(() => {
    let active = true;
    loadAllData().then((result) => {
      if (!active) return;
      if (result.errors.length > 0) {
        showNotice('error', result.errors[0]);
      }
      setWeddings(result.weddings);
      setProfiles(result.profiles);
      setMessageCounts(result.counts);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadAllData]);

  const coupleAccounts = useMemo(
    () => profiles.filter((p) => p.role === 'couple'),
    [profiles]
  );

  const weddingById = useMemo(() => {
    const map = {};
    for (const w of weddings) {
      map[w.id] = w;
    }
    return map;
  }, [weddings]);

  const couplesByWedding = useMemo(() => {
    const map = {};
    for (const c of coupleAccounts) {
      if (!c.wedding_id) continue;
      if (!map[c.wedding_id]) map[c.wedding_id] = [];
      map[c.wedding_id].push(c);
    }
    return map;
  }, [coupleAccounts]);

  const totalMessages = useMemo(
    () => Object.values(messageCounts).reduce((acc, n) => acc + n, 0),
    [messageCounts]
  );

  // Mengembalikan `{ available: false }` jika endpoint admin server tidak aktif agar caller dapat memakai fallback RPC/klien
  const callAdminApi = async (path, body) => {
    let response;
    try {
      const token = await getFreshAccessToken(session?.access_token);
      response = await fetch(`/api/admin/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
        body: JSON.stringify(body),
      });
    } catch {
      return { available: false };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { available: false };
    }

    const data = await response.json().catch(() => ({}));
    if (data?.code === 'NO_SECRET_KEY') {
      return { available: false };
    }
    if (!response.ok) {
      throw new Error(data?.error || 'Permintaan ke server gagal.');
    }
    return { available: true, data };
  };

  const createCoupleAccountRequest = async ({ weddingId, fullName, email, password }) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (fullName || '').trim();

    if (String(password).length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);
    }

    const apiResult = await callAdminApi('create-couple', {
      weddingId,
      fullName: cleanName,
      email: cleanEmail,
      password,
    });
    if (apiResult.available) {
      return apiResult.data.profile;
    }

    // Fallback sisi klien menggunakan ephemeral client agar sesi Super Admin saat ini tidak tergantikan
    const tempClient = createEphemeralClient();
    if (!tempClient) {
      throw new Error('Konfigurasi aplikasi belum lengkap. Hubungi developer.');
    }

    let targetUserId;
    const { data: signUpData, error: signUpError } = await tempClient.auth.signUp({
      email: cleanEmail,
      password: String(password),
      options: {
        data: { full_name: cleanName },
      },
    });

    if (signUpError) {
      const msg = (signUpError.message || '').toLowerCase();
      if (msg.includes('rate limit')) {
        throw new Error(
          'Pengiriman email sedang dibatasi sehingga akun belum bisa dibuat. Coba lagi beberapa menit lagi, atau hubungi developer.'
        );
      }
      if (!msg.includes('already registered')) {
        throw new Error(signUpError.message);
      }
    }

    if (signUpData?.user?.id && signUpData.user.identities?.length !== 0) {
      targetUserId = signUpData.user.id;
    } else {
      const { data: signInData, error: signInErr } = await tempClient.auth.signInWithPassword({
        email: cleanEmail,
        password: String(password),
      });
      if (signInErr || !signInData?.user?.id) {
        throw new Error(
          'Email ini sudah terdaftar dengan password yang berbeda. Gunakan email lain, atau minta developer menghapus akun lama tersebut.'
        );
      }
      targetUserId = signInData.user.id;
    }

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('id', targetUserId)
      .maybeSingle();

    if (existingProfile?.role === 'admin') {
      throw new Error('Email ini terdaftar sebagai Super Admin dan tidak bisa dijadikan akun pasangan.');
    }

    const { data: upsertedProfile, error: profileErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: targetUserId,
          email: cleanEmail,
          full_name: cleanName,
          role: 'couple',
          wedding_id: weddingId,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (profileErr) {
      throw new Error('User dibuat, tetapi gagal menghubungkan profil: ' + profileErr.message);
    }

    return upsertedProfile;
  };

  const openCreateWedding = () => {
    setWeddingForm({
      ...INITIAL_WEDDING_FORM,
      couplePassword: generateRandomPassword(),
    });
    setSlugTouched(false);
    setShowWeddingForm(true);
    setFeedback({ type: '', text: '' });
  };

  const openEditWedding = (wedding) => {
    setWeddingForm({
      ...INITIAL_WEDDING_FORM,
      id: wedding.id,
      couple_name: wedding.couple_name,
      slug: wedding.slug,
      wedding_date: wedding.wedding_date || '',
      default_theme: wedding.default_theme || 'red',
      is_active: wedding.is_active,
      createCoupleAccount: false,
    });
    setSlugTouched(true);
    setShowWeddingForm(true);
    setFeedback({ type: '', text: '' });
  };

  const handleCoupleNameChange = (val) => {
    setWeddingForm((prev) => ({
      ...prev,
      couple_name: val,
      slug: slugTouched ? prev.slug : slugifyWeddingName(val),
    }));
  };

  const handleSaveWedding = async (e) => {
    e.preventDefault();
    const cleanSlug = slugifyWeddingName(weddingForm.slug || weddingForm.couple_name);
    if (!weddingForm.couple_name.trim() || !cleanSlug) {
      showNotice('error', 'Nama pasangan dan link buku tamu wajib diisi.');
      return;
    }

    const shouldCreateCouple = !weddingForm.id && weddingForm.createCoupleAccount;
    if (shouldCreateCouple) {
      if (!weddingForm.coupleEmail.trim() || String(weddingForm.couplePassword).length < MIN_PASSWORD_LENGTH) {
        showNotice('error', `Email login pasangan dan password minimal ${MIN_PASSWORD_LENGTH} karakter wajib diisi.`);
        return;
      }
    }

    setSavingWedding(true);
    setFeedback({ type: '', text: '' });
    setCreatedHandover(null);

    const payload = {
      couple_name: weddingForm.couple_name.trim(),
      slug: cleanSlug,
      wedding_date: weddingForm.wedding_date || null,
      default_theme: weddingForm.default_theme,
      is_active: Boolean(weddingForm.is_active),
    };

    if (weddingForm.id) {
      const { error } = await supabase.from('weddings').update(payload).eq('id', weddingForm.id);
      if (error) {
        showNotice('error', 'Gagal memperbarui pernikahan: ' + error.message);
      } else {
        showNotice('success', `Data pernikahan "${payload.couple_name}" berhasil diperbarui.`);
        setShowWeddingForm(false);
        await fetchAllData();
      }
    } else {
      const { data: createdWedding, error } = await supabase
        .from('weddings')
        .insert(payload)
        .select('*')
        .single();

      if (error || !createdWedding) {
        showNotice('error', 'Gagal membuat pernikahan: ' + (error?.message || 'terjadi kesalahan yang tidak diketahui'));
      } else if (shouldCreateCouple) {
        try {
          await createCoupleAccountRequest({
            weddingId: createdWedding.id,
            fullName: createdWedding.couple_name,
            email: weddingForm.coupleEmail.trim(),
            password: weddingForm.couplePassword,
          });
          setCreatedHandover({
            wedding: createdWedding,
            email: weddingForm.coupleEmail.trim().toLowerCase(),
            password: weddingForm.couplePassword,
          });
          showNotice(
            'success',
            `Pernikahan "${createdWedding.couple_name}" dan akun login pasangan berhasil dibuat!`
          );
          setShowWeddingForm(false);
          await fetchAllData();
        } catch (err) {
          showNotice(
            'error',
            `Pernikahan "${createdWedding.couple_name}" tersimpan, tetapi gagal membuat akun pasangan: ${err.message}`
          );
          setShowWeddingForm(false);
          await fetchAllData();
        }
      } else {
        setCreatedHandover({
          wedding: createdWedding,
          email: null,
          password: null,
        });
        showNotice('success', `Pernikahan "${payload.couple_name}" berhasil dibuat!`);
        setShowWeddingForm(false);
        await fetchAllData();
      }
    }

    setSavingWedding(false);
  };

  const handleToggleActive = async (wedding) => {
    if (wedding.is_active) {
      const ok = window.confirm(
        `Nonaktifkan buku tamu "${wedding.couple_name}"?\n\nTamu tidak bisa mengirim ucapan lagi sampai diaktifkan kembali. Ucapan yang sudah masuk tetap aman.`
      );
      if (!ok) return;
    }
    const { error } = await supabase
      .from('weddings')
      .update({ is_active: !wedding.is_active })
      .eq('id', wedding.id);

    if (error) {
      showNotice('error', 'Gagal mengubah status pernikahan: ' + error.message);
      return;
    }
    setWeddings((prev) =>
      prev.map((w) => (w.id === wedding.id ? { ...w, is_active: !w.is_active } : w))
    );
    showNotice(
      'success',
      wedding.is_active
        ? `Buku tamu "${wedding.couple_name}" dinonaktifkan. Tamu tidak bisa mengirim ucapan.`
        : `Buku tamu "${wedding.couple_name}" aktif kembali. Tamu bisa mengirim ucapan.`
    );
  };

  const handleDeleteWedding = async (wedding) => {
    const msgCount = messageCounts[wedding.id] || 0;
    const coupleCount = (couplesByWedding[wedding.id] || []).length;
    const ok = window.confirm(
      `Hapus pernikahan "${wedding.couple_name}"?\n\nYang ikut terhapus permanen:\n- ${msgCount} ucapan tamu\n- ${coupleCount} akun pasangan yang terhubung\n\nLink dan QR Code buku tamu ini juga tidak akan berfungsi lagi. Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    const successText = `Pernikahan "${wedding.couple_name}", ucapan tamu, dan akun pasangannya berhasil dihapus.`;

    try {
      const apiResult = await callAdminApi('delete-wedding', { weddingId: wedding.id });

      if (!apiResult.available) {
        const { error: rpcError } = await supabase.rpc('admin_delete_wedding', {
          target_wedding_id: wedding.id,
        });

        if (rpcError) {
          const { error } = await supabase.from('weddings').delete().eq('id', wedding.id);
          if (error) throw new Error(error.message);
          showNotice(
            'warn',
            `Pernikahan "${wedding.couple_name}" sudah dihapus, tetapi akun login pasangannya masih aktif. Hubungi developer untuk menghapusnya.`
          );
          await fetchAllData();
          return;
        }
      }

      showNotice('success', successText);
    } catch (err) {
      showNotice('error', 'Gagal menghapus pernikahan: ' + err.message);
    }

    await fetchAllData();
  };

  const handleCopyLink = async (wedding) => {
    const url = buildGuestUrl(wedding.slug, wedding.default_theme);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(wedding.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert('Salin link tamu: ' + url);
    }
  };

  const copyCredentialsToClipboard = async ({ wedding, email, password }) => {
    const lines = [
      `Portal Pasangan Vowelle${wedding ? ` (${wedding.couple_name})` : ''}`,
      `Link Login: ${window.location.origin}/login`,
      `Email: ${email}`,
      `Password: ${password}`,
    ];
    if (wedding) {
      lines.push(`Link Buku Tamu: ${buildGuestUrl(wedding.slug, wedding.default_theme)}`);
    }
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHandover(true);
      setTimeout(() => setCopiedHandover(false), 2000);
    } catch {
      alert(text);
    }
  };

  const handleInspectWedding = async (wedding) => {
    setFeedback({ type: '', text: '' });
    setSelectedWedding(wedding);
    setLoadingWeddingMessages(true);
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('wedding_id', wedding.id)
      .order('created_at', { ascending: false });

    if (error) {
      showNotice('error', 'Gagal memuat ucapan: ' + error.message);
      setWeddingMessages([]);
    } else {
      setWeddingMessages(data || []);
    }
    setLoadingWeddingMessages(false);
  };

  const handleDeleteInspectedMessage = async (messageId) => {
    setFeedback({ type: '', text: '' });
    try {
      await deleteMessageWithMedia(messageId, session?.access_token);
      setWeddingMessages((prev) => prev.filter((m) => m.id !== messageId));
      if (selectedWedding) {
        setMessageCounts((prev) => ({
          ...prev,
          [selectedWedding.id]: Math.max(0, (prev[selectedWedding.id] || 1) - 1),
        }));
      }
    } catch (err) {
      showNotice('error', 'Gagal menghapus pesan: ' + err.message);
    }
  };

  const openCreateCouple = (wedding = null) => {
    setCoupleForm({
      weddingId: wedding ? wedding.id : '',
      fullName: wedding ? wedding.couple_name : '',
      email: '',
      password: generateRandomPassword(),
    });
    setCreatedCouple(null);
    setShowWeddingForm(false);
    setShowCoupleForm(true);
    setFeedback({ type: '', text: '' });
  };

  const closeCoupleForm = () => {
    setShowCoupleForm(false);
    setCreatedCouple(null);
  };

  const handleCreateCouple = async (e) => {
    e.preventDefault();
    if (!coupleForm.weddingId || !coupleForm.email || !coupleForm.password) {
      showNotice('error', 'Pernikahan, email, dan password wajib diisi.');
      return;
    }
    if (String(coupleForm.password).length < MIN_PASSWORD_LENGTH) {
      showNotice('error', `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);
      return;
    }

    setCreatingCouple(true);
    setFeedback({ type: '', text: '' });

    try {
      await createCoupleAccountRequest(coupleForm);

      setCreatedCouple({
        email: coupleForm.email,
        password: coupleForm.password,
        wedding: weddingById[coupleForm.weddingId] || null,
      });
      setCoupleForm(INITIAL_COUPLE_FORM);
      await fetchAllData();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setCreatingCouple(false);
    }
  };

  const handleReassignCoupleWedding = async (coupleId, nextWeddingId) => {
    if (!nextWeddingId) {
      const ok = window.confirm(
        'Lepas akun ini dari pernikahannya?\n\nPasangan tidak akan bisa melihat ucapan tamu sampai dihubungkan lagi.'
      );
      if (!ok) return;
    }
    const { error } = await supabase
      .from('profiles')
      .update({ wedding_id: nextWeddingId || null })
      .eq('id', coupleId);

    if (error) {
      showNotice('error', 'Gagal memindahkan pernikahan akun: ' + error.message);
      return;
    }
    setProfiles((prev) =>
      prev.map((p) => (p.id === coupleId ? { ...p, wedding_id: nextWeddingId || null } : p))
    );
    const movedCouple = coupleAccounts.find((c) => c.id === coupleId);
    const movedEmail = movedCouple?.email || 'Akun';
    if (!nextWeddingId) {
      showNotice('warn', `${movedEmail} tidak lagi terhubung ke pernikahan mana pun, jadi belum bisa melihat ucapan.`);
    } else {
      showNotice('success', `${movedEmail} sekarang mengelola pernikahan ${weddingById[nextWeddingId]?.couple_name || ''}.`);
    }
  };

  const handleDeleteCouple = async (couple) => {
    const ok = window.confirm(
      `Hapus akun pasangan "${couple.email}"?\n\nPasangan tidak bisa login lagi. Pernikahan dan ucapan tamu TIDAK ikut terhapus.\nTindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    try {
      const apiResult = await callAdminApi('delete-couple', { userId: couple.id });

      if (!apiResult.available) {
        const { error: rpcError } = await supabase.rpc('admin_delete_couple_user', {
          target_user_id: couple.id,
        });

        if (rpcError) {
          const { error: delErr } = await supabase.from('profiles').delete().eq('id', couple.id);
          if (delErr) throw new Error(delErr.message);
          showNotice(
            'warn',
            `Akses ${couple.email} sudah dicabut, tetapi akun login-nya belum terhapus sepenuhnya. Hubungi developer untuk menyelesaikannya.`
          );
          await fetchAllData();
          return;
        }
      }

      showNotice('success', `Akun ${couple.email} berhasil dihapus permanen.`);
      await fetchAllData();
    } catch (err) {
      showNotice('error', 'Gagal menghapus akun: ' + err.message);
    }
  };

  // Pengaturan lebar drawer yang dapat ditarik (pointer maupun aksesibilitas keyboard)
  const saveDrawerWidth = (w) => {
    try { window.localStorage.setItem(DRAWER_STORAGE_KEY, String(w)); } catch { /* abaikan */ }
  };
  const handleResizeDown = (e) => {
    drawerDragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.style.userSelect = 'none';
  };
  const handleResizeMove = (e) => {
    if (!drawerDragging.current) return;
    setDrawerWidth(clampDrawer(window.innerWidth - e.clientX));
  };
  const handleResizeUp = () => {
    if (!drawerDragging.current) return;
    drawerDragging.current = false;
    document.body.style.userSelect = '';
    setDrawerWidth((w) => { saveDrawerWidth(w); return w; });
  };
  const handleResizeKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setDrawerWidth((w) => {
      const next = clampDrawer(w + (e.key === 'ArrowLeft' ? 40 : -40));
      saveDrawerWidth(next);
      return next;
    });
  };
  const resetDrawerWidth = () => {
    setDrawerWidth(DRAWER_DEFAULT);
    saveDrawerWidth(DRAWER_DEFAULT);
  };

  const anyDrawerOpen = showWeddingForm || showCoupleForm;
  useEffect(() => {
    if (!anyDrawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setShowWeddingForm(false);
      setShowCoupleForm(false);
      setCreatedCouple(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anyDrawerOpen]);

  const resizeHandle = (
    <div
      className="dash-drawer-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="Tarik untuk mengubah lebar panel"
      tabIndex={0}
      title="Tarik untuk mengubah lebar (klik dua kali untuk reset)"
      onPointerDown={handleResizeDown}
      onPointerMove={handleResizeMove}
      onPointerUp={handleResizeUp}
      onPointerCancel={handleResizeUp}
      onKeyDown={handleResizeKey}
      onDoubleClick={resetDrawerWidth}
    />
  );

  const filteredCouples = useMemo(() => {
    const q = coupleQuery.trim().toLowerCase();
    if (!q) return coupleAccounts;
    return coupleAccounts.filter((c) => {
      const weddingName = weddingById[c.wedding_id]?.couple_name || '';
      return `${c.full_name || ''} ${c.email || ''} ${weddingName}`.toLowerCase().includes(q);
    });
  }, [coupleAccounts, coupleQuery, weddingById]);

  const filteredWeddings = useMemo(() => {
    const q = weddingQuery.trim().toLowerCase();
    if (!q) return weddings;
    return weddings.filter((w) => `${w.couple_name} ${w.slug}`.toLowerCase().includes(q));
  }, [weddings, weddingQuery]);

  const attentionItems = [];
  if (!loading) {
    const noCouple = weddings.filter((w) => !(couplesByWedding[w.id] || []).length).length;
    const inactive = weddings.filter((w) => !w.is_active).length;
    const unlinked = coupleAccounts.filter((c) => !c.wedding_id).length;
    if (noCouple > 0) attentionItems.push(`${noCouple} pernikahan belum punya akun pasangan, jadi pasangan belum bisa melihat ucapan.`);
    if (inactive > 0) attentionItems.push(`${inactive} pernikahan nonaktif, jadi tamu belum bisa mengirim ucapan.`);
    if (unlinked > 0) attentionItems.push(`${unlinked} akun pasangan belum terhubung ke pernikahan.`);
  }

  return (
    <div className="dash-shell">
      <header className="dash-topbar">
        <div className="dash-brand">
          <Heart size={20} className="dash-gold-icon" />
          <span className="dash-brand-name">Vowelle</span>
        </div>

        <div className="dash-topbar-actions">
          <AccountMenu email={profile?.email} role="Super Admin" admin onSignOut={signOut} />
        </div>
      </header>

      <main className="dash-container">
        {selectedWedding ? (
          <>
            <header className="dash-subview-head">
              <button
                type="button"
                className="dash-btn dash-btn-secondary"
                onClick={() => {
                  setFeedback({ type: '', text: '' });
                  setSelectedWedding(null);
                }}
              >
                <ArrowLeft size={16} /> Kembali ke Daftar Pernikahan
              </button>
              <div className="dash-subview-title">
                <h2>Ucapan untuk {selectedWedding.couple_name}</h2>
                <span className="dash-slug-chip" title="Link buku tamu">
                  <Link2 size={13} /> {selectedWedding.slug}
                </span>
              </div>
            </header>

            {feedback.text && (
              <div
                className={`dash-alert ${
                  feedback.type === 'error'
                    ? 'dash-alert-error'
                    : feedback.type === 'warn'
                      ? 'dash-alert-warn'
                      : 'dash-alert-success'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <MessageList
              messages={weddingMessages}
              loading={loadingWeddingMessages}
              onDeleteMessage={handleDeleteInspectedMessage}
            />
          </>
        ) : (
          <>
            <div className="dash-stats-grid dash-stats-4">
              <div className="dash-stat-card">
                <span className="dash-stat-label">Total Pernikahan</span>
                <strong className="dash-stat-value">{weddings.length}</strong>
              </div>
              <div className="dash-stat-card">
                <span className="dash-stat-label" title="Buku tamu yang masih bisa menerima ucapan dari tamu">Pernikahan Aktif</span>
                <strong className="dash-stat-value">
                  {weddings.filter((w) => w.is_active).length}
                </strong>
              </div>
              <div className="dash-stat-card">
                <span className="dash-stat-label">Akun Pasangan</span>
                <strong className="dash-stat-value">{coupleAccounts.length}</strong>
              </div>
              <div className="dash-stat-card">
                <span className="dash-stat-label">Total Ucapan Tersimpan</span>
                <strong className="dash-stat-value">{totalMessages}</strong>
              </div>
            </div>

            {!loading && (weddings.length > 0 || coupleAccounts.length > 0) && (
              <div
                className={`dash-health ${attentionItems.length === 0 ? 'ok' : 'warn'}`}
                role="status"
              >
                {attentionItems.length === 0 ? <Check size={18} /> : <Info size={18} />}
                {attentionItems.length === 0 ? (
                  <div>
                    <strong>Semua aman.</strong> Tidak ada yang perlu ditindaklanjuti.
                  </div>
                ) : (
                  <div>
                    <strong>Perlu perhatian:</strong>
                    <ul>
                      {attentionItems.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="dash-toolbar">
              <div className="dash-tabs">
                <button
                  type="button"
                  className={`dash-tab ${activeTab === 'weddings' ? 'active' : ''}`}
                  onClick={() => setActiveTab('weddings')}
                >
                  Kelola Pernikahan ({weddings.length})
                </button>
                <button
                  type="button"
                  className={`dash-tab ${activeTab === 'couples' ? 'active' : ''}`}
                  onClick={() => setActiveTab('couples')}
                >
                  Akun Pasangan ({coupleAccounts.length})
                </button>
              </div>

              <div className="dash-toolbar-right">
                {activeTab === 'weddings' && weddings.length > 0 && (
                  <div className="dash-search-box">
                    <Search size={16} className="dash-search-icon" />
                    <input
                      type="text"
                      className="dash-input dash-search-input"
                      placeholder="Cari nama atau link..."
                      aria-label="Cari pernikahan"
                      value={weddingQuery}
                      onChange={(e) => setWeddingQuery(e.target.value)}
                    />
                  </div>
                )}
                {activeTab === 'couples' && coupleAccounts.length > 0 && (
                  <div className="dash-search-box">
                    <Search size={16} className="dash-search-icon" />
                    <input
                      type="text"
                      className="dash-input dash-search-input"
                      placeholder="Cari nama, email, pernikahan..."
                      aria-label="Cari akun pasangan"
                      value={coupleQuery}
                      onChange={(e) => setCoupleQuery(e.target.value)}
                    />
                  </div>
                )}
                <button
                  type="button"
                  className="dash-btn dash-btn-secondary"
                  onClick={fetchAllData}
                  title="Muat ulang data"
                >
                  <RefreshCw size={15} /> Refresh
                </button>
                {activeTab === 'weddings' && (
                  <button type="button" className="dash-btn dash-btn-primary" onClick={openCreateWedding}>
                    <Plus size={16} /> Tambah Pernikahan
                  </button>
                )}
                {activeTab === 'couples' && (
                  <button type="button" className="dash-btn dash-btn-primary" onClick={() => openCreateCouple()}>
                    <UserPlus size={16} /> Tambah Akun
                  </button>
                )}
              </div>
            </div>

            {feedback.text && (
              <div
                className={`dash-alert ${
                  feedback.type === 'error'
                    ? 'dash-alert-error'
                    : feedback.type === 'warn'
                      ? 'dash-alert-warn'
                      : 'dash-alert-success'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {createdHandover && (
              <section className="dash-card dash-handover-card">
                <div className="dash-wedding-top">
                  <div>
                    <h3>Pernikahan Siap Digunakan: {createdHandover.wedding.couple_name}</h3>
                    <p className="dash-muted">
                      Berikan info login di bawah ke pasangan, dan bagikan QR Code ke tamu undangan.
                    </p>
                    <p className="dash-muted dash-handover-warn">
                      <strong>Salin sekarang.</strong> Password hanya tampil di sini dan tidak bisa dilihat lagi setelah kartu ini ditutup.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="dash-btn dash-btn-secondary dash-btn-sm"
                    onClick={() => setCreatedHandover(null)}
                  >
                    Tutup
                  </button>
                </div>

                <div className="dash-handover-grid">
                  {createdHandover.email && (
                    <div className="dash-handover-box">
                      <span className="dash-stat-label">Akun Login Pasangan</span>
                      <p className="dash-handover-line">
                        Alamat login: <code>{window.location.origin}/login</code>
                      </p>
                      <p className="dash-handover-line">
                        Email: <code>{createdHandover.email}</code>
                      </p>
                      <p className="dash-handover-line">
                        Password: <code>{createdHandover.password}</code>
                      </p>
                    </div>
                  )}
                  <div className="dash-handover-box">
                    <span className="dash-stat-label">Link Buku Tamu (untuk QR Code)</span>
                    <p className="dash-handover-line">
                      <code>
                        {buildGuestUrl(
                          createdHandover.wedding.slug,
                          createdHandover.wedding.default_theme
                        )}
                      </code>
                    </p>
                  </div>
                </div>

                <div className="dash-form-actions">
                  {createdHandover.email && (
                    <button
                      type="button"
                      className="dash-btn dash-btn-secondary"
                      onClick={() => copyCredentialsToClipboard(createdHandover)}
                    >
                      {copiedHandover ? <Check size={16} /> : <Copy size={16} />}
                      <span>{copiedHandover ? 'Info Login Tersalin' : 'Salin Info Login'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="dash-btn dash-btn-primary"
                    onClick={() => setQrWedding(createdHandover.wedding)}
                  >
                    <QrCode size={16} /> Generate &amp; Unduh QR Code
                  </button>
                </div>
              </section>
            )}

            {activeTab === 'weddings' && (
              <>
                {loading ? (
                  <div className="dash-card dash-empty-state">
                    <p className="dash-muted">Memuat daftar pernikahan...</p>
                  </div>
                ) : weddings.length === 0 ? (
                  <div className="dash-card dash-empty-state">
                    <p className="dash-muted">
                      Belum ada data pernikahan. Klik &quot;Tambah Pernikahan&quot; untuk memulai.
                    </p>
                  </div>
                ) : (
                  <div className="dash-weddings-grid">
                    {filteredWeddings.length === 0 && (
                      <div className="dash-card dash-empty-state" style={{ gridColumn: '1 / -1' }}>
                        <p className="dash-muted">Tidak ada pernikahan yang cocok dengan &quot;{weddingQuery}&quot;.</p>
                      </div>
                    )}
                    {filteredWeddings.map((w) => {
                      const themeObj = WEDDING_THEMES.find((t) => t.id === w.default_theme);
                      const linkedCouples = couplesByWedding[w.id] || [];
                      const msgTotal = messageCounts[w.id] || 0;

                      return (
                        <article key={w.id} className={`dash-card dash-wedding-card${showWeddingForm && weddingForm.id === w.id ? ' is-editing' : ''}`}>
                          <div className="dash-wedding-top">
                            <div>
                              <h3 className="dash-wedding-title">{w.couple_name}</h3>
                              <code className="dash-slug-code" title="Link buku tamu">?wedding={w.slug}</code>
                            </div>
                            <button
                              type="button"
                              className={`dash-status-pill ${w.is_active ? 'active' : 'inactive'}`}
                              onClick={() => handleToggleActive(w)}
                              title={
                                w.is_active
                                  ? 'Aktif: tamu bisa mengirim ucapan. Klik untuk menonaktifkan.'
                                  : 'Nonaktif: tamu tidak bisa mengirim ucapan. Klik untuk mengaktifkan.'
                              }
                            >
                              {w.is_active ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </div>

                          <div className="dash-wedding-details">
                            {w.wedding_date && (
                              <span className="dash-meta-item">
                                <Calendar size={14} /> {w.wedding_date}
                              </span>
                            )}
                            {themeObj && (
                              <span className="dash-meta-item">
                                <span
                                  className="dash-theme-swatch"
                                  style={{ backgroundColor: themeObj.swatch }}
                                />
                                {themeObj.label}
                              </span>
                            )}
                            <span className="dash-meta-item">
                              <strong>{msgTotal}</strong> ucapan
                            </span>
                          </div>

                          <div className="dash-linked-accounts">
                            <span className="dash-muted">Akun Pasangan: </span>
                            {linkedCouples.length > 0 ? (
                              linkedCouples.map((c) => (
                                <span key={c.id} className="dash-chip">
                                  {c.email}
                                </span>
                              ))
                            ) : (
                              <span className="dash-muted">Belum ada akun, pasangan belum bisa melihat ucapan</span>
                            )}
                          </div>

                          <div className="dash-wedding-actions">
                            <button
                              type="button"
                              className="dash-btn dash-btn-primary dash-btn-sm"
                              onClick={() => handleInspectWedding(w)}
                            >
                              <Eye size={14} /> Lihat Ucapan
                            </button>
                            <button
                              type="button"
                              className="dash-btn dash-btn-secondary dash-btn-sm"
                              onClick={() => handleCopyLink(w)}
                            >
                              {copiedId === w.id ? <Check size={14} /> : <Copy size={14} />}
                              <span>{copiedId === w.id ? 'Tersalin' : 'Salin Link'}</span>
                            </button>
                            <button
                              type="button"
                              className="dash-btn dash-btn-secondary dash-btn-sm"
                              onClick={() => setQrWedding(w)}
                            >
                              <QrCode size={14} /> QR Code
                            </button>
                            <button
                              type="button"
                              className="dash-btn dash-btn-secondary dash-btn-sm"
                              onClick={() => openCreateCouple(w)}
                            >
                              <UserPlus size={14} /> Tambah Akun
                            </button>
                            <button
                              type="button"
                              className="dash-btn dash-btn-secondary dash-btn-sm"
                              onClick={() => openEditWedding(w)}
                            >
                              <Edit3 size={14} /> Edit
                            </button>
                            <button
                              type="button"
                              className="dash-btn dash-btn-danger dash-btn-sm"
                              onClick={() => handleDeleteWedding(w)}
                            >
                              <Trash2 size={14} /> Hapus
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {activeTab === 'couples' && (
              <div className="dash-couples-layout">
                <section className="dash-card">
                  <h3>Daftar Akun Pasangan ({coupleAccounts.length})</h3>
                  {coupleAccounts.length === 0 ? (
                    <div className="dash-empty-state">
                      <UserPlus size={28} className="dash-gold-icon" />
                      <p className="dash-muted">Belum ada akun pasangan. Buat akun agar pasangan bisa melihat ucapan tamu.</p>
                      <button type="button" className="dash-btn dash-btn-primary" onClick={() => openCreateCouple()}>
                        <UserPlus size={16} /> Tambah Akun
                      </button>
                    </div>
                  ) : filteredCouples.length === 0 ? (
                    <p className="dash-muted" style={{ marginTop: 12 }}>
                      Tidak ada akun yang cocok dengan &quot;{coupleQuery}&quot;.
                    </p>
                  ) : (
                    <div className="dash-couple-list">
                      <p className="dash-muted dash-couple-note">
                        Untuk memindahkan akses pasangan, ganti pilihan pernikahannya. Perubahan langsung tersimpan.
                      </p>
                      <div className="dash-couple-row dash-couple-head" aria-hidden="true">
                        <span>Pasangan</span>
                        <span>Pernikahan terhubung</span>
                        <span />
                      </div>
                      {filteredCouples.map((c) => (
                        <div className="dash-couple-row" key={c.id}>
                          <div className="dash-couple-id">
                            <span className="dash-avatar" aria-hidden="true">
                              {(c.full_name || c.email || '?').trim().charAt(0).toUpperCase()}
                            </span>
                            <div className="dash-couple-text">
                              <strong>{c.full_name || '-'}</strong>
                              <small>{c.email}</small>
                            </div>
                          </div>
                          <select
                            className="dash-input dash-select-compact"
                            aria-label={`Pernikahan untuk ${c.full_name || c.email}`}
                            value={c.wedding_id || ''}
                            onChange={(e) => handleReassignCoupleWedding(c.id, e.target.value)}
                          >
                            <option value="">-- Tidak terhubung --</option>
                            {weddings.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.couple_name} ({w.slug})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="dash-btn dash-btn-danger dash-btn-sm dash-couple-delete"
                            onClick={() => handleDeleteCouple(c)}
                          >
                            <Trash2 size={14} /> Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {showWeddingForm && (
        <div
          className="dash-drawer-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowWeddingForm(false);
          }}
        >
          <aside
            className="dash-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wedding-drawer-title"
            style={{ '--drawer-w': `${drawerWidth}px` }}
          >
            {resizeHandle}
            <header className="dash-drawer-head">
              <div>
                <h3 id="wedding-drawer-title">
                  {weddingForm.id
                    ? `Edit ${weddingById[weddingForm.id]?.couple_name || 'pernikahan'}`
                    : 'Tambah Pernikahan'}
                </h3>
                <p className="dash-muted">
                  {weddingForm.id
                    ? 'Perubahan langsung tampil di buku tamu.'
                    : 'Link buku tamu dibuat otomatis dari nama pasangan.'}
                </p>
              </div>
              <button
                type="button"
                className="dash-icon-btn"
                onClick={() => setShowWeddingForm(false)}
                aria-label="Tutup panel"
              >
                <X size={18} />
              </button>
            </header>

            <div className="dash-drawer-body">
              {feedback.type === 'error' && feedback.text && (
                <div className="dash-alert dash-alert-error" role="alert">
                  {feedback.text}
                </div>
              )}
              <form id="wedding-form-el" onSubmit={handleSaveWedding} className="dash-wform">
                      <div className="dash-wform-grid">
                        <label className="dash-label dash-span-2">
                          <span>Nama pasangan</span>
                          <input
                            type="text"
                            autoFocus
                            className="dash-input"
                            placeholder="Contoh: Andi & Siti"
                            value={weddingForm.couple_name}
                            onChange={(e) => handleCoupleNameChange(e.target.value)}
                            required
                          />
                          <small className="dash-field-hint">Ditampilkan di halaman buku tamu.</small>
                        </label>

                        <label className="dash-label dash-span-2">
                          <span>Link buku tamu</span>
                          <input
                            type="text"
                            className="dash-input"
                            placeholder="Contoh: Andi_Siti"
                            value={weddingForm.slug}
                            onChange={(e) => {
                              setSlugTouched(true);
                              setWeddingForm((prev) => ({ ...prev, slug: e.target.value }));
                            }}
                            required
                          />
                          <small className="dash-link-preview">
                            /guest?wedding={slugifyWeddingName(weddingForm.slug || 'Andi_Siti')}
                          </small>
                          <small className="dash-field-hint">
                            {weddingForm.id
                              ? 'Hati-hati: kalau diubah, link dan QR Code yang sudah dibagikan tidak berlaku lagi.'
                              : 'Terisi otomatis dari nama pasangan, boleh diubah. Ini alamat yang dibuka tamu (lewat QR Code).'}
                          </small>
                        </label>

                        <label className="dash-label">
                          <span>Tanggal acara <em className="dash-optional">(opsional)</em></span>
                          <input
                            type="date"
                            className="dash-input"
                            value={weddingForm.wedding_date}
                            onChange={(e) =>
                              setWeddingForm((prev) => ({ ...prev, wedding_date: e.target.value }))
                            }
                          />
                        </label>

                        <label className="dash-label">
                          <span>Tema</span>
                          <select
                            className="dash-input"
                            value={weddingForm.default_theme}
                            onChange={(e) =>
                              setWeddingForm((prev) => ({ ...prev, default_theme: e.target.value }))
                            }
                          >
                            {WEDDING_THEMES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="dash-option-list">
                        <label className="dash-option">
                          <span className="dash-option-text">
                            <strong>Buku tamu aktif</strong>
                            <small>Tamu bisa mengirim ucapan lewat link di atas.</small>
                          </span>
                          <input
                            type="checkbox"
                            className="dash-switch"
                            checked={weddingForm.is_active}
                            onChange={(e) =>
                              setWeddingForm((prev) => ({ ...prev, is_active: e.target.checked }))
                            }
                          />
                        </label>

                        {!weddingForm.id && (
                          <label className="dash-option">
                            <span className="dash-option-text">
                              <strong>Tambahkan akun login pasangan</strong>
                              <small>Pasangan bisa masuk ke portal untuk melihat ucapan.</small>
                            </span>
                            <input
                              type="checkbox"
                              className="dash-switch"
                              checked={weddingForm.createCoupleAccount}
                              onChange={(e) =>
                                setWeddingForm((prev) => ({
                                  ...prev,
                                  createCoupleAccount: e.target.checked,
                                }))
                              }
                            />
                          </label>
                        )}
                      </div>

                      {!weddingForm.id && weddingForm.createCoupleAccount && (
                        <div className="dash-subpanel">
                          <div className="dash-wform-grid">
                            <label className="dash-label">
                              <span>Email login</span>
                              <input
                                type="email"
                                className="dash-input"
                                placeholder="andi.siti@email.com"
                                value={weddingForm.coupleEmail}
                                onChange={(e) =>
                                  setWeddingForm((prev) => ({
                                    ...prev,
                                    coupleEmail: e.target.value,
                                  }))
                                }
                                required
                              />
                            </label>

                            <label className="dash-label">
                              <span>Password awal <em className="dash-required-note">(wajib, min. {MIN_PASSWORD_LENGTH} karakter)</em></span>
                              <div className="dash-url-box">
                                <input
                                  type="text"
                                  className="dash-input"
                                  placeholder="Password awal"
                                  value={weddingForm.couplePassword}
                                  onChange={(e) =>
                                    setWeddingForm((prev) => ({
                                      ...prev,
                                      couplePassword: e.target.value,
                                    }))
                                  }
                                  minLength={MIN_PASSWORD_LENGTH}
                                  required
                                />
                                <button
                                  type="button"
                                  className="dash-btn dash-btn-secondary"
                                  onClick={() =>
                                    setWeddingForm((prev) => ({
                                      ...prev,
                                      couplePassword: generateRandomPassword(),
                                    }))
                                  }
                                >
                                  Acak
                                </button>
                              </div>
<small className="dash-field-hint">Password sengaja ditampilkan agar bisa disalin dan dikirim ke pasangan.</small>
                            </label>
                          </div>
                        </div>
                      )}
                  </form>
            </div>

            <footer className="dash-drawer-foot">
              <button
                type="button"
                className="dash-btn dash-btn-ghost"
                onClick={() => setShowWeddingForm(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                form="wedding-form-el"
                className="dash-btn dash-btn-primary"
                disabled={savingWedding}
              >
                {savingWedding
                  ? 'Menyimpan...'
                  : !weddingForm.id && weddingForm.createCoupleAccount
                    ? 'Simpan & tambah akun'
                    : 'Simpan pernikahan'}
              </button>
            </footer>
          </aside>
        </div>
      )}

      {showCoupleForm && (
        <div
          className="dash-drawer-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeCoupleForm();
          }}
        >
          <aside
            className="dash-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="couple-drawer-title"
            style={{ '--drawer-w': `${drawerWidth}px` }}
          >
            {resizeHandle}
            <header className="dash-drawer-head">
              <div>
                <h3 id="couple-drawer-title">
                  {createdCouple ? 'Akun siap digunakan' : 'Tambah Akun Pasangan'}
                </h3>
                <p className="dash-muted">
                  {createdCouple
                    ? 'Kirim info login di bawah ke pasangan.'
                    : 'Pasangan hanya bisa melihat ucapan untuk pernikahan mereka.'}
                </p>
              </div>
              <button type="button" className="dash-icon-btn" onClick={closeCoupleForm} aria-label="Tutup panel">
                <X size={18} />
              </button>
            </header>

            <div className="dash-drawer-body">
              {createdCouple ? (
                <div className="dash-success-card">
                  <span className="dash-success-icon"><Check size={22} /></span>
                  <p className="dash-muted">
                    Simpan atau salin password ini sekarang. Password tidak ditampilkan lagi setelah panel ditutup.
                  </p>
                  <dl className="dash-cred-list">
                    <div><dt>Email</dt><dd>{createdCouple.email}</dd></div>
                    <div><dt>Password</dt><dd>{createdCouple.password}</dd></div>
                    {createdCouple.wedding && (
                      <div><dt>Pernikahan</dt><dd>{createdCouple.wedding.couple_name}</dd></div>
                    )}
                    <div><dt>Link login</dt><dd>{window.location.origin}/login</dd></div>
                  </dl>
                </div>
              ) : (
                <>
                  {feedback.type === 'error' && feedback.text && (
                    <div className="dash-alert dash-alert-error" role="alert">{feedback.text}</div>
                  )}
                  {weddings.length === 0 && (
                    <div className="dash-alert dash-alert-warn">
                      Belum ada pernikahan. Buat pernikahan dulu sebelum membuat akun pasangan.
                    </div>
                  )}
                  <aside className="dash-info-panel dash-info-compact" aria-label="Cara menambah akun pasangan">
                    <div className="dash-info-head">
                      <Info size={18} />
                      <strong>Cara menambah akun</strong>
                    </div>
                    <ol className="dash-info-steps">
                      <li><span><b>Pilih pernikahan</b> yang akan dikelola pasangan.</span></li>
                      <li><span><b>Isi email dan password.</b> Klik Acak untuk password otomatis.</span></li>
                      <li><span><b>Kirim info login</b> ke pasangan agar bisa masuk ke portal.</span></li>
                    </ol>
                  </aside>

                  <form id="couple-form-el" onSubmit={handleCreateCouple} className="dash-wform">
                    <label className="dash-label">
                      <span>Pilih pernikahan</span>
                      <select
                        className="dash-input"
                        value={coupleForm.weddingId}
                        onChange={(e) => {
                          const wId = e.target.value;
                          const matched = weddingById[wId];
                          setCoupleForm((prev) => ({
                            ...prev,
                            weddingId: wId,
                            fullName: matched ? matched.couple_name : prev.fullName,
                          }));
                        }}
                        required
                      >
                        <option value="">-- Pilih Pernikahan --</option>
                        {weddings.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.couple_name} ({w.slug})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="dash-label">
                      <span>Nama tampilan pasangan</span>
                      <input
                        type="text"
                        className="dash-input"
                        placeholder="Contoh: Andi & Siti"
                        value={coupleForm.fullName}
                        onChange={(e) => setCoupleForm((prev) => ({ ...prev, fullName: e.target.value }))}
                      />
                      <small className="dash-field-hint">
                        Nama pasangan yang tampil di website. Terisi otomatis dari pernikahan yang dipilih.
                      </small>
                    </label>

                    <label className="dash-label">
                      <span>Email login</span>
                      <input
                        type="email"
                        className="dash-input"
                        placeholder="andi.siti@email.com"
                        value={coupleForm.email}
                        onChange={(e) => setCoupleForm((prev) => ({ ...prev, email: e.target.value }))}
                        required
                      />
                    </label>

                    <label className="dash-label">
                      <span>Password <em className="dash-required-note">(wajib, min. {MIN_PASSWORD_LENGTH} karakter)</em></span>
                      <div className="dash-url-box">
                        <input
                          type="text"
                          className="dash-input"
                          placeholder="Password awal"
                          value={coupleForm.password}
                          onChange={(e) => setCoupleForm((prev) => ({ ...prev, password: e.target.value }))}
                          minLength={MIN_PASSWORD_LENGTH}
                          required
                        />
                        <button
                          type="button"
                          className="dash-btn dash-btn-secondary"
                          onClick={() =>
                            setCoupleForm((prev) => ({
                              ...prev,
                              password: generateRandomPassword(),
                            }))
                          }
                        >
                          Acak
                        </button>
                      </div>
<small className="dash-field-hint">Password sengaja ditampilkan agar bisa disalin dan dikirim ke pasangan.</small>
                    </label>
                  </form>
                </>
              )}
            </div>

            <footer className="dash-drawer-foot">
              {createdCouple ? (
                <>
                  <button type="button" className="dash-btn dash-btn-ghost" onClick={() => openCreateCouple()}>
                    Tambah akun lain
                  </button>
                  <button
                    type="button"
                    className="dash-btn dash-btn-primary"
                    onClick={() => copyCredentialsToClipboard(createdCouple)}
                  >
                    {copiedHandover ? <Check size={16} /> : <Copy size={16} />}
                    {copiedHandover ? 'Info tersalin' : 'Salin info login'}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="dash-btn dash-btn-ghost" onClick={closeCoupleForm}>
                    Batal
                  </button>
                  <button
                    type="submit"
                    form="couple-form-el"
                    className="dash-btn dash-btn-primary"
                    disabled={creatingCouple || weddings.length === 0}
                  >
                    <UserPlus size={16} />
                    {creatingCouple ? 'Menambahkan akun...' : 'Tambah akun pasangan'}
                  </button>
                </>
              )}
            </footer>
          </aside>
        </div>
      )}

      {qrWedding && <QrCodeModal wedding={qrWedding} onClose={() => setQrWedding(null)} />}
    </div>
  );
}