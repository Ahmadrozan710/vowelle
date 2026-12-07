-- =============================================================================
-- Vowelle Database Schema (`weddings`, `profiles`, `messages`)
-- Jalankan skrip ini terlebih dahulu di Supabase SQL Editor pada proyek baru,
-- kemudian lanjutkan dengan menjalankan `supabase/rls_policies.sql`.
-- =============================================================================

BEGIN;

-- 1. Tabel Pernikahan (`public.weddings`)
CREATE TABLE IF NOT EXISTS public.weddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  couple_name text NOT NULL,
  wedding_date date,
  default_theme text NOT NULL DEFAULT 'red'
    CHECK (default_theme IN ('red', 'green', 'blue-night', 'orange', 'elegant')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabel Profil Pengguna (`public.profiles`)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  role text NOT NULL DEFAULT 'couple'
    CHECK (role IN ('admin', 'couple')),
  wedding_id uuid REFERENCES public.weddings(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Tabel Ucapan Buku Tamu (`public.messages`)
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wedding_id uuid NOT NULL REFERENCES public.weddings(id) ON DELETE CASCADE,
  wedding_slug text NOT NULL,
  guest_name text NOT NULL,
  message_type text NOT NULL
    CHECK (message_type IN ('audio', 'text')),
  file_url text NOT NULL,
  cloudinary_public_id text,
  text_content text,
  duration_seconds integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indeks untuk mempercepat pembacaan portal pasangan & dasbor admin
CREATE INDEX IF NOT EXISTS idx_profiles_wedding_id
  ON public.profiles(wedding_id);

CREATE INDEX IF NOT EXISTS idx_messages_wedding_id_created_at
  ON public.messages(wedding_id, created_at DESC);

-- Trigger sinkronisasi otomatis saat akun baru dibuat melalui Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'couple'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

COMMIT;

-- =============================================================================
-- Inisialisasi Akun Super Admin Pertama (Opsional):
-- 1. Buat user di menu Supabase Dashboard -> Authentication -> Users -> Add User.
-- 2. Jalankan perintah berikut dengan mengganti email sesuai akun Anda:
--
-- INSERT INTO public.profiles (id, email, full_name, role)
-- SELECT id, email, 'Super Admin', 'admin'
-- FROM auth.users
-- WHERE email = 'admin@example.com'
-- ON CONFLICT (id) DO UPDATE SET role = 'admin', wedding_id = NULL;
-- =============================================================================
