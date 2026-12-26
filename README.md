# Absensi Personil PPPK — versi tanpa PIN personil

## Isi folder
- `index.html` — tampilan/form personil dan panel admin.
- `style.css` — gaya tampilan.
- `app.js` — koneksi Supabase, pengiriman absensi, login dan pemeriksaan role admin.
- `roster.json` — salinan data master 49 nama untuk referensi/backup. Form mengambil daftar nama dari view `roster_public` di Supabase, bukan membaca JSON dari browser.
- `supabase_setup.sql` — skrip penyesuaian database dari versi awal.

## A. Perbarui Supabase yang sudah dipakai
1. Buka Supabase project yang sama → SQL Editor.
2. Jalankan seluruh isi `supabase_setup.sql`.
3. Periksa hasil query terakhir: `total_personil` harus `49`.
4. Skrip ini tidak menghapus tabel atau data absensi lama. Skrip menghapus fungsi RPC lama yang meminta PIN lalu membuat fungsi baru tanpa PIN.

## B. Buat dan daftarkan admin
1. Supabase → Authentication → Users → Add user.
2. Buat user dengan email dan password admin.
3. Salin UID user tersebut.
4. Di SQL Editor jalankan:

```sql
insert into public.admin_users (user_id)
values ('PASTE-UID-USER-DI-SINI')
on conflict (user_id) do nothing;
```

Hanya user yang UID-nya tercatat di `admin_users` yang bisa melihat dashboard. Akun Auth lain yang tidak tercatat sebagai admin akan ditolak.

## C. Masukkan URL dan public key
Buka `app.js`, ganti dua nilai di bagian paling atas:

```js
const SUPABASE_URL = "https://PROJECT-ID.supabase.co";
const SUPABASE_ANON_KEY = "PASTE_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE";
```

Ambil dari Supabase → Project Settings → API (Project URL dan publishable/anon key). Jangan masukkan `service_role` atau secret key ke file frontend.

## D. Unggah ke GitHub
Unggah lima file aplikasi (`index.html`, `style.css`, `app.js`, `roster.json`, `README.md`) ke root repository/branch yang dipakai GitHub Pages. `supabase_setup.sql` boleh disimpan juga sebagai dokumentasi. Pastikan semua file berada satu folder dan nama file tidak berubah.

## E. Tes
1. Buka website dan pastikan dropdown menampilkan 49 nama.
2. Pilih nama, pilih keterangan, lalu kirim. Tidak ada PIN/login personil.
3. Buka tombol Admin, login dengan email/password yang UID-nya sudah didaftarkan.
4. Coba login menggunakan akun Auth lain yang tidak didaftarkan; dashboard harus ditolak.
5. Coba buat laporan setelah pukul 20.00 WIB untuk memeriksa hitungan Hadir.

## Catatan keamanan dan operasional
- Karena formulir personil tidak memakai login/PIN, siapa pun yang memiliki tautan dapat memilih nama siapa pun. Sistem tidak dapat memastikan identitas orang yang mengirim. Sampaikan kepada personil agar hanya melapor atas nama sendiri.
- Untuk mencegah laporan ganda, pengiriman publik hanya menerima satu laporan per nama per tanggal. Jika perlu koreksi, admin memperbaiki data melalui dashboard/database.
- Hadir adalah hitungan otomatis dari total 49 dikurangi laporan kurang setelah pukul 20.00 WIB. Tidak ada cron job; tampilan menghitung status saat dashboard dibuka/dimuat ulang.
- Jangan mengaktifkan akses publik untuk membaca tabel `absences` atau `admin_users`. RLS harus tetap aktif.
