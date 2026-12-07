-- Row Level Security (RLS) policies for Vowelle (`profiles`, `weddings`, `messages`).

BEGIN;

-- `SECURITY DEFINER` dengan `search_path` terkunci mencegah rekursi tak terbatas saat
-- policy `profiles` mengevaluasi peran pengguna serta menutup celah search_path hijacking.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- profiles: pengguna hanya dapat membaca profilnya sendiri; mutasi dibatasi khusus admin
-- untuk mencegah eskalasi hak akses pada kolom `role` maupun `wedding_id`.
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
CREATE POLICY "profiles_admin_all"
  ON public.profiles
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- weddings: metadata publik dapat dibaca untuk resolusi halaman buku tamu, mutasi khusus admin.
DROP POLICY IF EXISTS "weddings_select_public" ON public.weddings;
CREATE POLICY "weddings_select_public"
  ON public.weddings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "weddings_admin_insert" ON public.weddings;
CREATE POLICY "weddings_admin_insert"
  ON public.weddings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "weddings_admin_update" ON public.weddings;
CREATE POLICY "weddings_admin_update"
  ON public.weddings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "weddings_admin_delete" ON public.weddings;
CREATE POLICY "weddings_admin_delete"
  ON public.weddings
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- messages: tamu memiliki akses write-only ke pernikahan yang aktif; akses baca/hapus
-- diisolasi berdasarkan kepemilikan `wedding_id` pasangan atau peran admin.
DROP POLICY IF EXISTS "messages_guest_insert_active_wedding" ON public.messages;
CREATE POLICY "messages_guest_insert_active_wedding"
  ON public.messages
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(trim(coalesce(guest_name, ''))) > 0
    AND message_type IN ('audio', 'text')
    AND EXISTS (
      SELECT 1
      FROM public.weddings w
      WHERE w.id = messages.wedding_id
        AND w.is_active = true
    )
  );

DROP POLICY IF EXISTS "messages_couple_select_own_wedding" ON public.messages;
CREATE POLICY "messages_couple_select_own_wedding"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'couple'
        AND p.wedding_id = messages.wedding_id
    )
  );

DROP POLICY IF EXISTS "messages_couple_delete_own_wedding" ON public.messages;
CREATE POLICY "messages_couple_delete_own_wedding"
  ON public.messages
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'couple'
        AND p.wedding_id = messages.wedding_id
    )
  );

DROP POLICY IF EXISTS "messages_admin_update" ON public.messages;
CREATE POLICY "messages_admin_update"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

COMMIT;
