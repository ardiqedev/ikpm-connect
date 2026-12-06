# Panduan kerja Codex untuk IKPM Connect

- Baca [PROJECT.md](PROJECT.md) sebelum mengubah repositori. Ikuti ruang lingkup tahap yang disetujui pemilik proyek dan catat keputusan yang mengubah dokumen acuan.
- Tahap pertama mencakup analisis dan dokumentasi. Tunggu persetujuan pemilik proyek sebelum membuat database final, autentikasi, deployment, atau modul bisnis. Kerjakan dan uji satu modul pada satu waktu sesuai urutan yang disepakati.
- Diskusikan perubahan arsitektur inti dengan pemilik proyek sebelum mengerjakannya. Pertahankan HTML, CSS, JavaScript vanilla, GitHub Pages, Google Apps Script, Google Spreadsheet, dan alur VS Code dengan CLASP. Gunakan Lucide untuk ikon dan tambahkan dependensi hanya jika dibutuhkan.
- Pertahankan pemisahan frontend, backend, rancangan data, dan dokumentasi. Tempatkan logika UI pada frontend dan validasi, autentikasi, otorisasi, serta penetapan role dan status akun pada backend. Batasi akses Spreadsheet pada repository backend.
- Ambil data master dan anggota melalui API sesuai hak akses. Gunakan data sintetis sebagai fixture pengujian. Jauhkan data anggota, kredensial, backup, dan konfigurasi akun lokal dari Git dan artefak publik.
- Kirim kredensial dan token hanya dalam body request HTTPS sesuai kontrak yang disetujui. Larang URL, JSONP, log, dan cache untuk kredensial. Batasi cache PWA pada aset frontend dalam daftar yang diizinkan.
- Gunakan respons dengan daftar field eksplisit. Periksa akses pada setiap operasi data anggota, termasuk akses per record dan field. Terapkan privasi bawaan yang membatasi pengungkapan data pribadi.
- Uji perubahan melalui alur yang relevan, termasuk penolakan akses dan kegagalan yang mungkin terjadi. Uji PWA dari subpath repositori. Laporkan hasil, batas verifikasi, dan keputusan yang masih terbuka pada akhir tahap.
