# IKPM Connect

IKPM Gontor Cabang Wonosobo · Silaturahmi • Sinergi • Kolaborasi

Dokumen acuan tahap pertama. Rancangan ini menunggu persetujuan pemilik proyek.

## Tujuan dan ruang lingkup

IKPM Connect mendukung pendataan internal alumni, silaturahmi, pemetaan potensi, serta jejaring profesi dan usaha. Anggota yang pernah menempuh pendidikan di Gontor dapat bergabung tanpa pembedaan kampus, tahun masuk, atau status tamat. Direktori potensi mendukung pencarian informasi dan kolaborasi tanpa transaksi jual beli.

| Menu | Kebutuhan |
| --- | --- |
| Beranda | Titik masuk anggota ke menu utama. Isi beranda ditentukan saat pembahasan modul. |
| Struktur Organisasi | Tampilkan kepengurusan menurut periode. Hierarki, jabatan, dan pengelolaannya dibahas sebelum implementasi. |
| Data Anggota | Direktori profil anggota di MEMBERS, termasuk profil lama yang belum tertaut ke akun. Anggota yang login dan telah menyimpan profil dapat mencari berdasarkan nama atau tahun alumni dan memfilter kecamatan. Nama, tahun alumni, dan kecamatan tampil di setiap kartu. Foto dan kategori profesi utama tampil jika pemilik mengaktifkan pilihannya di Edit Profil. |
| Silaturahmi Bulanan | Anggota mengajukan bulan dan alamat kegiatan. Pengurus dengan role ADMIN menyetujui atau menolak lewat akun yang sama. Jadwal anggota hanya memuat pengajuan yang disetujui. |
| Potensi Anggota | Petakan profesi, jabatan, bidang usaha, keahlian, instansi dan lembaga, persebaran wilayah, serta jejaring profesional dan usaha. |
| Profil Saya | Lihat dan edit profil sendiri, termasuk beberapa aktivitas dan pilihan privasi sesuai kebijakan yang disepakati. |

Role awal adalah `ADMIN` dan `ANGGOTA`. Registrasi mandiri membuat akun `ANGGOTA` aktif yang langsung dapat masuk dengan username dan password tanpa verifikasi admin. Backend menentukan role dan status. Matriks izin, pemberian role admin, dan penanganan penyalahgunaan dibahas pada tahap berikutnya. Status aktif tidak membuktikan identitas atau riwayat pendidikan pendaftar.

## Kebutuhan data

| Kelompok | Field |
| --- | --- |
| Identitas | Nama lengkap, nama panggilan, jenis kelamin, tempat lahir, tanggal lahir, foto profil. |
| Pendidikan | Alumni tahun, sampai kelas. |
| Domisili dan kontak | Kabupaten/kota, kecamatan, desa/kelurahan, alamat lengkap, nomor WhatsApp, email, tautan Google Maps. |
| Aktivitas dan potensi | Bidang profesi, pekerjaan/profesi, jabatan, nama instansi/usaha, bidang keahlian, deskripsi aktivitas. |
| Media sosial | Tautan Facebook, Instagram, TikTok, YouTube, LinkedIn, dan situs web. Semua opsional. |
| Akun | Username unik dan password. Penyimpanan akun hanya memuat hasil hashing beserta metadata yang diperlukan untuk verifikasi. |
| Sistem | ID anggota, role, status akun, waktu dibuat, dan waktu diperbarui. Backend mengelola seluruh field ini. |

Pengisian profil dan pembuatan akun memakai dua formulir. Profil meminta nama lengkap, jenis kelamin, alumni tahun, sampai kelas, kabupaten/kota, kecamatan, desa/kelurahan, dan nomor WhatsApp. Data profil tambahan, aktivitas, dan tautan bersifat opsional. Buat Akun meminta username, password, dan konfirmasi password. Setelah masuk, anggota memperbarui data lewat Edit Profil pada menu Profil Saya. Satu anggota dapat mempunyai beberapa aktivitas mandiri, misalnya sebagai ketua yayasan, ustaz, dan pemilik usaha perdagangan. Setiap aktivitas terkait ke ID anggota yang sama.

Model konseptual memisahkan akun, profil, aktivitas, preferensi privasi, dan sesi. Frontend mengatur dropdown kabupaten/kota dan kecamatan menggunakan referensi aktif dari tab REGIONS. Desa/kelurahan diisi sebagai teks, dengan saran berdasarkan kecamatan bila tersedia. Backend memeriksa hubungan kode kabupaten dan kecamatan saat menyimpan profil. Data referensi profesi dikelola di backend. Periode dan entri kepengurusan, jadwal, serta pengajuan ketempatan dirancang lebih rinci bersama modulnya.

## Rancangan awal tab Google Spreadsheet

Gunakan satu Spreadsheet privat untuk pilot. Pemisahan tab membantu struktur data. Izin berbagi berlaku untuk file secara keseluruhan, sehingga akses editor perlu dibatasi ke pengelola tepercaya. Anggota mengakses data melalui aplikasi. Nama tab dan baris header berikut merupakan usulan untuk ditinjau sebelum diterapkan. Setiap baris di bawah bisa ditempel mulai sel A1 pada tab yang sesuai.

### Registrasi dan profil

**ACCOUNTS** — satu baris per akun, dengan `account_id` sebagai kunci dan `username` unik setelah normalisasi huruf kecil. `member_id` kosong saat Buat Akun hingga akun ditautkan ke profil melalui alur yang memverifikasi kepemilikan. Backend menetapkan role `ANGGOTA` dan status `ACTIVE`. `password_hash` berisi bcrypt dengan salt per akun dan cost 12. Hash tidak ikut dalam respons API, direktori, atau ekspor profil.

```tsv
account_id	member_id	username	password_hash	role	status	created_at	updated_at
```

**MEMBERS** — satu baris per profil, memakai `member_id` yang sama dengan ACCOUNTS. Simpan data profil yang diisi saat registrasi dan biarkan kolom opsional kosong jika dilewati.

```tsv
member_id	full_name	nickname	gender	birth_place	birth_date	photo_ref	alumni_year	last_grade	regency_code	district_code	village_code	address	whatsapp	email	maps_url	facebook_url	instagram_url	tiktok_url	youtube_url	linkedin_url	website_url	created_at	updated_at	village_name	photo_public	profession_public
```

**REGIONS** — satu baris per wilayah. Gunakan kode dari sumber wilayah yang disepakati dan simpan sebagai teks. Gunakan level `REGENCY` untuk kabupaten/kota, `DISTRICT` untuk kecamatan, dan `VILLAGE` untuk saran desa/kelurahan. `parent_code` menghubungkan desa/kelurahan ke kecamatan dan kecamatan ke kabupaten/kota. Backend mengisi kode desa hanya saat nama cocok dengan tepat satu referensi aktif di kecamatan tersebut. Kabupaten Wonosobo dan 15 kecamatannya tersedia sebagai referensi bawaan untuk kode yang belum ada di REGIONS. Referensi tersebut mengikuti [Profil Kependudukan Kabupaten Wonosobo](https://disdukcapil.wonosobokab.go.id/public/index.php/buku-profil/2/unduh#page=50).

```tsv
region_code	parent_code	level	name	is_active
```

### Relasi dan aturan penulisan

| Isian formulir | Tujuan |
| --- | --- |
| Nama lengkap, jenis kelamin, alumni tahun, sampai kelas | `MEMBERS.full_name`, `gender`, `alumni_year`, `last_grade` |
| Kabupaten/kota, kecamatan, desa/kelurahan | `MEMBERS.regency_code`, `district_code`, `village_name`, dan `village_code` bila nama cocok dengan referensi |
| Nomor WhatsApp | `MEMBERS.whatsapp`, disimpan sebagai teks agar nol awal atau awalan + tetap utuh |
| Username dan password | `ACCOUNTS.username` dan hasil hashing di `ACCOUNTS.password_hash` |

Backend membuat ID anggota yang stabil, menulis waktu sistem dalam format ISO 8601 UTC, dan menyimpan tanggal lahir sebagai tanggal kalender `YYYY-MM-DD`. Simpan tahun alumni sebagai bilangan bulat dan kelas sebagai teks sampai daftar nilai yang sah disepakati. Masukkan input pengguna sebagai nilai literal agar Google Sheets tidak menafsirkannya sebagai formula.

Kunci proses cek dan tulis username dengan Lock Service. Registrasi baru dianggap berhasil setelah akun dan profil terbuat. Uji penanganan penulisan parsial dan retry sebelum membuka registrasi. Untuk pilot, detail kontak, alamat, tanggal lahir, tautan lokasi, dan foto hanya dikembalikan kepada anggota yang memiliki profil tersebut. Field direktori dan pengecualian akses admin memerlukan keputusan tersendiri.

### Tab untuk tahap berikutnya

| Tab | Hubungan dan kegunaan |
| --- | --- |
| `MEMBER_ACTIVITIES` | Banyak baris per `member_id` untuk bidang profesi, pekerjaan, jabatan, instansi/usaha, keahlian, dan deskripsi. Setiap aktivitas punya ID tersendiri. |
| `MEMBER_PRIVACY` | Preferensi visibilitas menurut `member_id` setelah pilihan berbagi disepakati. |
| `SESSIONS` | Menyimpan digest token, ID akun, dan waktu kedaluwarsa. Baris sesi dihapus saat logout atau saat sesi kedaluwarsa terdeteksi. |
| `MONTHLY_GATHERINGS` | Menyimpan pengajuan ketempatan, bulan, alamat, tautan Maps, catatan internal, dan keputusan pengurus. |
| `GATHERING_ATTENDANCE` | Menyimpan satu konfirmasi per akun dan acara yang disetujui. Mencatat jumlah hadir, perkiraan infaq opsional, dan waktu perubahan. Konfirmasi hanya dapat dilihat dan diubah oleh pemilik akun. Rekap admin mengirim total per bulan tanpa identitas atau rincian per penyumbang. |
| `GATHERING_INFAQ` | Menyimpan total uang yang dihitung, tanggal penyerahan seluruh total, dan konfirmasi penerimaan tuan rumah per acara. Pengurus mencatat total dan penyerahan. Hanya akun tuan rumah terkait yang dapat mengonfirmasi penerimaan. |

Format foto, sumber data wilayah, dan daftar nilai kelas dibahas sebelum pengisian data asli. Pengumuman, kepengurusan, dan silaturahmi dirancang saat modulnya mulai dikerjakan.

## Arsitektur dan struktur folder

HTML5, CSS3, JavaScript vanilla, dan Lucide membentuk frontend mobile-first yang responsif. GitHub Pages menyajikan aset statis. Apps Script menangani request dari browser dan menjadi satu-satunya jalur aplikasi ke Spreadsheet privat. Pengembangan backend menggunakan VS Code dan CLASP. Git dan GitHub menyimpan kode dan dokumentasi.

```text
frontend/
  index.html
  offline.html
  manifest.webmanifest
  sw.js
  assets/
    css/
    icons/
  core/           # Klien API, navigasi, dan state sesi
  modules/        # Perilaku fitur
  components/     # Komponen UI bersama
  pages/          # Tampilan per halaman
backend/
  appsscript.json
  src/
    router/       # Pemetaan aksi dan kebijakan akses
    controllers/  # Parsing request dan respons
    services/     # Validasi bisnis dan aturan akses
    repositories/ # Pembacaan dan penulisan data
database/
  schema/         # Spesifikasi dan migrasi setelah disetujui
docs/             # Keputusan teknis dan catatan pengujian
```

Router menerima aksi dari daftar yang diizinkan dan menetapkan pemeriksaan sesi untuk operasi terlindungi. Controller membaca body, memeriksa bentuk input, lalu membentuk respons terstruktur. Service menjalankan aturan bisnis, termasuk otorisasi per record dan field. Repository mengakses Spreadsheet melalui operasi yang terpusat. Frontend bertugas menampilkan UI dan mengirim input. Validasi frontend mendukung pengalaman pengguna, sedangkan backend menentukan hasil akhir.

## Integrasi dan pembuktian teknis

1. **GitHub Pages.** Publikasikan hanya isi `frontend/` sebagai artefak Pages pada tahap deployment yang disetujui. Gunakan URL relatif, manifest dengan `start_url` dan `scope` relatif ke root aplikasi, serta Service Worker di root frontend yang dipublikasikan. Uji dari URL proyek dengan subpath repositori. [Dokumentasi GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
2. **Apps Script.** Pertimbangkan Web App yang berjalan sebagai identitas deployer agar Spreadsheet tetap privat. Uji apakah kebijakan akun mengizinkan akses pengguna tanpa login Google ke endpoint `/exec`. Endpoint perlu dapat menerima registrasi dan login, sementara aplikasi tetap melakukan autentikasi sendiri untuk semua operasi data anggota. `/dev` dipakai oleh editor untuk pengujian, dan CLASP mengelola sumber backend serta versi yang akan ditinjau sebelum deployment. [Web Apps](https://developers.google.com/apps-script/guides/web), [CLASP](https://developers.google.com/apps-script/guides/clasp)
3. **Kandidat transport langsung.** Gunakan HTTPS POST dengan JSON di body berjenis `text/plain`, tanpa header khusus dan dengan `credentials: "omit"`. Kirim aksi, payload, dan token sesi bila diperlukan dalam body. Pendekatan ini menghindari preflight untuk request yang memenuhi syarat, tetapi browser tetap memerlukan respons yang lolos CORS. Content Service mengarahkan respons ke URL sementara di `script.googleusercontent.com`. Uji seluruh rantai redirect dengan `fetch` normal dari origin Pages, termasuk mode tanpa login Google, browser seluler, respons sukses dan gagal, serta timeout. Backend harus dapat mengenali request yang gagal atau terulang agar frontend tidak mengulang penulisan secara buta. [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), [Google Content Service](https://developers.google.com/apps-script/guides/content)
4. **Keputusan API.** Dokumentasikan hasil uji header CORS dan keterbacaan respons sebelum menetapkan kontrak. Bukti HTTP lewat CLASP atau terminal saja belum cukup untuk memvalidasi perilaku browser. `no-cors` menghasilkan respons opaque dan JSONP dilarang untuk autentikasi serta data anggota. Bila transport langsung gagal, ajukan opsi perantara HTTPS dengan konfigurasi CORS dan pengendalian cache yang memadai untuk persetujuan, karena opsi ini menambah komponen dan beban operasional. [MDN Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
5. **Spreadsheet.** Simpan konfigurasi Spreadsheet di backend, batasi izin editor, dan pertimbangkan pemisahan akses data akun dan profil. Gunakan pembacaan dan penulisan batch. Lindungi pemeriksaan unik dan penulisan username dalam satu bagian kritis dengan Lock Service. Karena Spreadsheet tidak menyediakan transaksi lintas tab, tetapkan cara pemulihan registrasi parsial dan penanganan retry sebelum mengaktifkannya. Ukur latensi, konkurensi, dan kuota sebelum pilot. [Lock Service](https://developers.google.com/apps-script/reference/lock/lock-service), [Kuota Apps Script](https://developers.google.com/apps-script/guides/services/quotas)

### Hasil uji integrasi sandbox

Pada 6 Desember 2026, halaman Data Anggota di Live Server berhasil mengirim POST ke Web App Apps Script dan membaca respons profil sintetis `TEST-001`. Apps Script membaca profil dari `MEMBERS` dan mencocokkan nama kabupaten, kecamatan, dan desa dari `REGIONS`. Uji dilakukan dari origin lokal. CORS dari origin GitHub Pages masih perlu diuji sebelum deployment produksi.

## Autentikasi, keamanan, dan privasi

| Risiko | Rancangan mitigasi dan pembuktian |
| --- | --- |
| Password bocor atau dapat ditebak secara offline | Pilih implementasi KDF yang ditinjau, salt unik acak per akun, dan simpan versi serta parameter bersama hasil hashing. Evaluasi Argon2id atau alternatif OWASP yang layak untuk runtime, termasuk benchmark pada beban bersamaan. Jika implementasi yang memenuhi target keamanan dan kinerja tidak tersedia di Apps Script, bawa pilihan arsitektur kembali untuk persetujuan. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) |
| Token sesi dicuri atau akun dinonaktifkan | Token opaque disimpan di penyimpanan lokal browser untuk penggunaan bulanan. Backend menyimpan digest, memeriksa status akun, dan memperpanjang masa aktif kembali ke 90 hari ketika sesi dipakai dan masa aktifnya tersisa kurang dari 60 hari. Logout mencabut token. Penyimpanan browser dapat diakses JavaScript pada origin aplikasi, sehingga pencegahan XSS tetap penting. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) |
| Spam dan percobaan masuk berulang | Normalisasi username di backend dan tentukan kebijakan percobaan login per akun serta batas global. Batasi pengulangan melalui jeda atau blokir sementara dan gunakan pesan gagal yang seragam. Ukur dampak terhadap pengguna sah dan kuota. Registrasi terbuka juga memerlukan batas laju dan prosedur pengurus untuk menangani akun palsu atau laporan. |
| Akses lintas akun dan pengungkapan data | Tentukan izin per operasi, record, dan field. Gunakan daftar field respons untuk setiap tampilan. Kontak, alamat lengkap, tanggal lahir, tautan lokasi, dan data sensitif bersifat privat secara bawaan. Tentukan field direktori, cakupan pilihan visibilitas, akses admin, retensi, dan prosedur koreksi atau penghapusan bersama pengurus sebelum pilot. |
| Input berbahaya, XSS, dan formula Spreadsheet | Validasi tipe, panjang, format URL, referensi master, dan field yang boleh diubah. Render teks anggota secara aman, batasi protokol tautan, dan tulis input sebagai nilai literal. Periksa sanitasi ekspor bila fitur ekspor kelak disetujui. CORS tidak menggantikan autentikasi atau otorisasi. |
| Kebocoran melalui penyimpanan dan log | Gunakan body HTTPS untuk password dan token. Jangan masukkan kredensial ke URL, JSONP, respons selain token sesi saat login, log, atau cache. Uji perilaku cache jalur API dan redirect. Pisahkan data operasional dari Git dan batasi akses konfigurasi, backup, dan log. |

## PWA

Manifest memuat nama, ikon aplikasi, cakupan proyek, halaman awal, dan mode `standalone`. Service Worker menyediakan fallback offline untuk navigasi aplikasi dan menyimpan hanya aset statis frontend yang tercantum dalam daftar izin. Request API, respons data anggota, token, password, foto profil anggota, dan hasil pencarian berada di luar cache. Offline hanya menyediakan shell atau halaman fallback tanpa data anggota. Uji pemasangan ke home screen, pembukaan standalone, navigasi offline, pembaruan cache, dan logout pada subpath GitHub Pages. [Panduan pemasangan PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

## Roadmap

| Tahap | Hasil dan pemeriksaan |
| --- | --- |
| 1. Analisis | Tinjau dokumen ini, README, dan panduan kerja. Mulai tahap lanjutan setelah persetujuan pemilik proyek. |
| 2. Fondasi dan uji integrasi | Uji transport, cakupan izin Google, redirect, limit Apps Script, kandidat KDF dan sumber acak dengan data sintetis. Uji shell PWA di subpath dan tetapkan kontrak transport, model data, serta kebijakan akses awal. Deployment uji memerlukan persetujuan. |
| 3. Beranda, Profil Saya, dan Data Anggota | Siapkan dan uji struktur profil dan wilayah di sandbox. Uji tampilan profil, aktivitas, dan pencarian dengan data sintetis. |
| 4. Potensi Anggota | Uji filter profesi, keahlian, usaha, instansi, dan wilayah dengan beberapa aktivitas per anggota serta aturan visibilitas yang sama dengan direktori. |
| 5. Struktur Organisasi | Sepakati periode, jabatan, hierarki, dan pengelolanya. Uji tampilan beberapa periode dan alur pengelolaan. |
| 6. Silaturahmi Bulanan | Sepakati aturan jadwal, informasi tuan rumah, dan pengajuan ketempatan. Uji alur anggota dan pengurus sesuai mekanisme yang disetujui. |
| 7. Akun dan akses | Implementasikan registrasi, login, sesi, logout, dan pemeriksaan izin sesuai rancangan yang disetujui. Uji username ganda, kegagalan penulisan, pembatasan login, sesi kedaluwarsa, serta akses per peran, record, dan field. |
| 8. Pilot dan rilis | Uji di perangkat sasaran, tinjau akses, latensi, kuota, pemasangan PWA, backup dan pemulihan. Minta persetujuan deployment produksi. |

Persetujuan tahap pertama mencakup arah arsitektur, urutan pengembangan, dan izin memulai uji integrasi. Keputusan tentang kontrak API, skema final, izin admin, pilihan privasi, serta alur modul menyusul setelah pembuktian atau diskusi terkait.

Pengisian profil melalui Profil Saya menyimpan isian ke MEMBERS dan aktivitas ke MEMBER_ACTIVITIES. Backend menentukan pemilik dari token sesi dan menautkan profil baru ke akun yang aktif. Menu anggota terbuka setelah profil tersimpan dan tertaut. Data Anggota juga memeriksa kondisi ini di backend. Profil lama tanpa tautan akun memerlukan verifikasi kepemilikan sebelum ditautkan. Buat Akun menyimpan username serta hash password ke ACCOUNTS. Password harus berisi sedikitnya 8 karakter dan paling banyak 72 byte. Login dan logout menggunakan sesi browser yang dapat digunakan kembali. Foto JPEG di bawah 100 KB disimpan dalam tab privat MEMBER_PHOTOS dan tampil bagi pengguna dengan sesi aktif dan profil tertaut. Data pribadi lainnya tetap khusus pemilik profil.
