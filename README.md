<p align="center">
  <img src="assets/pictures/logo.jpeg" alt="Vowelle Logo" width="140" style="border-radius: 50%;" />
</p>

<h1 align="center">Vowelle</h1>

<p align="center">
  <strong>Buku Tamu Pernikahan Digital (Pesan Suara &amp; Ucapan Teks)</strong>
</p>

**Vowelle** adalah aplikasi buku tamu pernikahan digital berbasis web. Tamu undangan cukup scan QR Code di lokasi acara untuk merekam ucapan suara (*voice note*) atau menulis doa langsung dari HP tanpa perlu instal aplikasi atau login.

---

## Fitur Utama

* **Halaman Tamu (`/guest`)**
  * Rekam pesan suara langsung dari browser (maks. 60 detik) lengkap dengan preview gelombang suara sebelum dikirim.
  * Pilihan kirim ucapan teks (maks. 300 karakter) beserta tombol ide kalimat ucapan.
  * 5 pilihan tema visual dengan musik latar otomatis dan dukungan Bahasa Indonesia & Inggris.
* **Dashboard Pasangan (`/dashboard`)**
  * Mendengarkan rekaman suara, membaca pesan teks, dan mengunduh file rekaman.
  * Menyalin link buku tamu dan mengunduh QR Code siap cetak.
  * Menghapus pesan yang tidak diinginkan dan mengganti password akun.
* **Dashboard Super Admin (`/admin`)**
  * Mengelola banyak acara pernikahan sekaligus (membuat acara, pilih tema, buka/tutup buku tamu).
  * Membuat dan mengelola akun login untuk masing-masing pasangan pengantin.

---

## Teknologi

* **Frontend:** React 19, Vite, React Router
* **Backend API:** Vercel Serverless Functions (`/api/*`)
* **Database & Login:** Supabase (PostgreSQL + Auth)
* **Penyimpanan Audio & File:** Cloudinary

---

## Cara Menjalankan di Lokal

### 1. Persiapan
Pastikan sudah menginstal **Node.js** (versi 20 ke atas), serta memiliki akun **Supabase** dan **Cloudinary**.

### 2. Instal paket proyek
```bash
npm install
```

### 3. Atur file `.env`
Duplikat file `.env.example` lalu ubah namanya menjadi `.env`:
```bash
cp .env.example .env
```
Isi nilainya sesuai akun Supabase dan Cloudinary Anda:

| Variabel | Keterangan Singkat |
| :--- | :--- |
| `VITE_SUPABASE_URL` & `SUPABASE_URL` | URL project dari *Supabase Settings > API* |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Kunci publik (*anon / publishable key*) Supabase |
| `SUPABASE_SECRET_KEY` | Kunci rahasia (*service_role / secret key*) Supabase |
| `VITE_CLOUDINARY_CLOUD_NAME` & `CLOUDINARY_CLOUD_NAME` | Nama cloud dari dashboard Cloudinary |
| `CLOUDINARY_API_KEY` & `CLOUDINARY_API_SECRET` | API Key & Secret dari *Cloudinary Settings > API Keys* |
| `CLOUDINARY_FOLDER` | Nama folder penyimpanan di Cloudinary (opsional, misal `vowelle`) |
| `VITE_ADMIN_WHATSAPP` | Nomor WA admin untuk tombol bantuan login (opsional, misal `6281234567890`) |

### 4. Siapkan Database Supabase
Buka **Supabase Dashboard → SQL Editor**, lalu jalankan isi kedua file ini secara berurutan:
1. [`supabase/schema.sql`](supabase/schema.sql) — membuat tabel database (di bagian bawah file juga ada contoh query untuk membuat akun Super Admin pertama).
2. [`supabase/rls_policies.sql`](supabase/rls_policies.sql) — mengaktifkan aturan keamanan akses data.

### 5. Jalankan aplikasi
```bash
npm run dev
```
Buka `http://localhost:5173` di browser.

---

## Struktur Folder Utama

```text
├── api/            # Endpoint server (upload tanda tangan Cloudinary, hapus media, kelola akun)
├── assets/         # Logo proyek
├── public/         # Gambar latar tema & ikon web
├── src/
│   ├── components/ # Komponen UI (daftar pesan, modal QR, menu akun)
│   ├── context/    # Pengelolaan sesi login (Auth)
│   ├── pages/      # Halaman Login, Dashboard Pasangan, dan Dashboard Admin
│   └── GuestBook.jsx # Halaman utama buku tamu untuk rekam suara & teks
└── supabase/       # File SQL untuk membuat tabel dan keamanan database
```

---
