# SIPADES — Sistem Informasi Pelayanan Administrasi Desa Berbasis Web

Aplikasi web layanan administrasi persuratan desa tertutup untuk aparat desa, dibangun tanpa framework server (HTML5, CSS3, JavaScript ES6) dengan database online **Supabase (PostgreSQL + Auth + Realtime)** sehingga siap dijalankan di **GitHub Pages** dan tersinkron di 3 browser/perangkat berbeda sekaligus.

## Fitur Utama
1. **Portal Tertutup Aparat Desa & Alur Persetujuan 3 Peran Berjenjang**:
   - **Operator / Staf Pelayanan** (`operator` / `operator123`): Mengajukan permohonan surat, pencarian penduduk, isi data otomatis dari NIK, cek berkas per dokumen, dan revisi berkas.
   - **Sekretaris Desa** (`sekdes` / `sekdes123`): Memverifikasi kelengkapan berkas, memberi catatan, meneruskan ke Kepala Desa atau mengembalikan untuk revisi.
   - **Kepala Desa** (`kades` / `kades123`): Memberikan persetujuan akhir dan menerbitkan surat resmi dengan nomor surat otomatis.
2. **6 Jenis Layanan Surat**:
   - Surat Pengantar KTP (`474.4`)
   - Surat Keterangan Domisili (`470`)
   - Surat Keterangan Tidak Mampu / SKTM (`401`)
   - Surat Keterangan Usaha (`503`)
   - Surat Pengantar SKCK (`331`)
   - Surat Keterangan Kelahiran (`472.11`)
3. **Data Penduduk Berbasis NIK & Pencarian Teks**:
   - Pencarian penduduk berdasarkan Nama atau NIK (`pencarian teks biasa`).
   - Pengisian data pemohon otomatis (`auto-fill`) dari NIK saat membuat pengajuan surat.
   - Manajemen CRUD data penduduk.
4. **Cek Berkas per Dokumen**:
   - Daftar syarat dokumen khusus untuk masing-masing dari 6 jenis surat.
5. **Nomor Surat Otomatis & Surat Elektronik**:
   - Nomor surat otomatis terbentuk saat Kepala Desa menyetujui permohonan (`[Kode]/[Urut]/[KodeDesa]/[BulanRomawi]/[Tahun]`).
   - Pratinjau surat resmi berkop desa dengan tombol **Salin Teks Surat** dan **Cetak Surat**.
6. **Rekap Pelayanan (Harian / Bulanan / Tahunan)**:
   - Rekapitulasi jumlah permohonan per jenis surat dan status berdasarkan periode harian, bulanan, atau tahunan, dilengkapi ekspor CSV dan cetak laporan.
7. **Desain Responsif**:
   - Mendukung tampilan desktop maupun ponsel (mobile drawer).

## Cara Menjalankan Lokal
- **Cara Langsung**: Buka file `index.html` langsung di browser.
- **Atau via Server Lokal**:
  ```powershell
  python -m http.server 8080
  ```
  Lalu buka `http://localhost:8080`.

## Cara Deploy ke GitHub Pages
Aplikasi ini sudah dilengkapi `.nojekyll` dan workflow otomatis `.github/workflows/deploy.yml` dengan path aset relatif sehingga siap di-deploy ke GitHub Pages:

1. Buat repository baru di GitHub (misalnya `sipades-web`).
2. Hubungkan repository lokal ini ke GitHub dan push ke branch `main`:
   ```powershell
   git remote add origin https://github.com/<username-github>/<nama-repo>.git
   git push -u origin main
   ```
3. Buka repository di GitHub → **Settings** → **Pages**.
4. Pada bagian **Build and deployment** → **Source**, pilih **GitHub Actions** (atau **Deploy from a branch** → pilih `main` dan `/ (root)`).
5. Tunggu proses deploy selesai (1–2 menit), lalu akses aplikasi di `https://<username-github>.github.io/<nama-repo>/`.
