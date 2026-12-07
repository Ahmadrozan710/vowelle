<p align="center">
  <img src="assets/pictures/logo.jpeg" alt="Logo Vowelle" width="140" style="border-radius: 50%;" />
</p>

<h1 align="center">Vowelle</h1>

<p align="center">
  <strong>Aplikasi Buku Tamu Pernikahan Digital Berbasis Pesan Suara dan Teks</strong>
</p>

**Vowelle** merupakan aplikasi buku tamu pernikahan digital berbasis web. Melalui aplikasi ini, tamu undangan dapat memindai kode QR di lokasi acara untuk merekam pesan suara (*voice note*) atau menuliskan ucapan secara langsung melalui peramban perangkat seluler tanpa perlu mengunduh aplikasi tambahan maupun melakukan pendaftaran akun.

---

## Fitur Utama

* **Halaman Buku Tamu (`/guest`)**
  * Perekaman pesan suara langsung melalui peramban dengan durasi maksimal 60 detik, dilengkapi fitur pratinjau gelombang suara sebelum pesan dikirimkan.
  * Pengiriman ucapan tertulis hingga 300 karakter yang dilengkapi fitur saran kalimat ucapan.
  * Lima pilihan tema visual dengan iringan musik latar otomatis serta dukungan dwibahasa (Bahasa Indonesia dan Bahasa Inggris).
* **Portal Pasangan Pengantin (`/dashboard`)**
  * Memutar rekaman pesan suara, membaca ucapan teks, serta mengunduh berkas rekaman tamu.
  * Menyalin tautan buku tamu dan mengunduh kode QR beresolusi tinggi yang siap dicetak.
  * Menghapus pesan tertentu serta memperbarui kata sandi akun secara mandiri.
* **Portal Administrator (`/admin`)**
  * Mengelola berbagai acara pernikahan secara terpusat, meliputi pembuatan data acara, pengaturan tema bawaan, serta pembukaan atau penutupan akses buku tamu.
  * Membuat dan mengelola akun autentikasi bagi masing-masing pasangan pengantin.

---

## Teknologi yang Digunakan

* **Antarmuka Pengguna (*Frontend*):** React 19, Vite, React Router
* **Layanan Antarmuka Pemrograman (*Backend API*):** Node.js Serverless Functions (`/api/*`)
* **Basis Data dan Autentikasi:** Supabase (PostgreSQL dan Supabase Auth)
* **Penyimpanan Media:** Cloudinary

---

## Panduan Instalasi dan Penggunaan Lokal

### 1. Prasyarat Perangkat Lunak
Pastikan perangkat telah terpasang **Node.js** (versi 20 atau lebih baru), serta memiliki akun aktif pada layanan **Supabase** dan **Cloudinary**.

### 2. Pemasangan Dependensi
Jalankan perintah berikut pada terminal proyek untuk memasang seluruh pustaka yang dibutuhkan:
```bash
npm install
```

### 3. Konfigurasi Variabel Lingkungan
Salin berkas `.env.example` menjadi berkas baru bernama `.env`:
```bash
cp .env.example .env
```
Selanjutnya, lengkapi nilai variabel di dalam berkas `.env` sesuai dengan kredensial layanan Anda:

| Nama Variabel | Deskripsi |
| :--- | :--- |
| `VITE_SUPABASE_URL` & `SUPABASE_URL` | Alamat URL proyek pada menu *Supabase Settings > API* |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Kunci publik (*anon / publishable key*) proyek Supabase |
| `SUPABASE_SECRET_KEY` | Kunci rahasia (*service_role / secret key*) proyek Supabase |
| `VITE_CLOUDINARY_CLOUD_NAME` & `CLOUDINARY_CLOUD_NAME` | Nama *cloud* yang tertera pada dasbor akun Cloudinary |
| `CLOUDINARY_API_KEY` & `CLOUDINARY_API_SECRET` | Kredensial *API Key* dan *API Secret* pada menu *Cloudinary Settings > API Keys* |
| `CLOUDINARY_FOLDER` | Nama direktori penyimpanan berkas pada Cloudinary (opsional, contoh: `vowelle`) |
| `VITE_ADMIN_WHATSAPP` | Nomor WhatsApp pengelola untuk tautan bantuan masuk akun (opsional, contoh: `6281234567890`) |

### 4. Konfigurasi Basis Data Supabase
Buka menu **SQL Editor** pada dasbor Supabase, kemudian jalankan kedua skrip berikut secara berurutan:
1. [`supabase/schema.sql`](supabase/schema.sql) — membentuk struktur tabel, indeks, serta pemicu (*trigger*) basis data (termasuk contoh perintah SQL di bagian bawah berkas untuk menetapkan akun Super Admin pertama).
2. [`supabase/rls_policies.sql`](supabase/rls_policies.sql) — menerapkan kebijakan keamanan akses data (*Row Level Security*).

### 5. Menjalankan Server Pengembangan
Jalankan perintah berikut untuk memulai aplikasi pada lingkungan lokal:
```bash
npm run dev
```
Aplikasi dapat diakses melalui peramban pada alamat `http://localhost:5173`.

---

## Struktur Direktori Utama

```text
├── api/              # Modul layanan server (otorisasi unggah media, penghapusan berkas, dan manajemen akun)
├── assets/           # Aset identitas visual proyek (logo resmi)
├── public/           # Aset statis latar belakang tema dan ikon aplikasi
├── src/
│   ├── components/   # Komponen antarmuka pengguna (daftar pesan, jendela kode QR, dan menu akun)
│   ├── context/      # Pengelolaan sesi autentikasi pengguna
│   ├── pages/        # Halaman masuk akun, Portal Pasangan, dan Portal Administrator
│   └── GuestBook.jsx # Halaman utama buku tamu untuk perekaman suara dan penulisan pesan
└── supabase/         # Skrip SQL skema tabel dan kebijakan keamanan basis data
```
