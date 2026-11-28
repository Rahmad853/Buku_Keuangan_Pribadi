# KeuanganKu — Buku Laporan Keuangan Pribadi, 10 Grafik LiveGap & Bot Telegram

Aplikasi web pencatatan keuangan pribadi (*Personal Finance Ledger*) berbasis **HTML, CSS, dan Vanilla JavaScript murni** yang dilengkapi **Dashboard Full 10 Jenis Grafik (Referensi LiveGap Charts)**, **Buku Besar 4 Kolom**, serta **Integrasi Bot Telegram**.

## Fitur Utama
- **100% Pribadi (Tanpa Role / Multi-User RBAC)**
  - Dirancang khusus untuk pencatatan keuangan pribadi tanpa pembatasan role.
- **Dashboard Full Grafik (10 Jenis Grafik Referensi LiveGap Charts)** (`pages/dashboard.html`)
  1. **Line Chart (Grafik Garis)** — Tren Pemasukan, Pengeluaran & Surplus Tabungan
  2. **Area Chart (Grafik Area)** — Pertumbuhan Akumulasi Saldo Kekayaan
  3. **Bar / Column Chart (Grafik Batang)** — Perbandingan Bulanan Pemasukan vs Pengeluaran
  4. **Stacked Bar Chart (Batang Bertumpuk)** — Komposisi Pengeluaran Bulanan
  5. **Doughnut Chart (Grafik Donat)** — Proporsi Pengeluaran per Kategori
  6. **Pie Chart (Grafik Lingkaran)** — Struktur Alokasi Penghasilan & Tabungan
  7. **Radar Chart (Grafik Spider)** — Indeks Kesehatan Finansial Pribadi 6 Dimensi
  8. **Polar Area Chart (Grafik Area Polar)** — Skala Radius Pos Akun & Budgeting
  9. **Horizontal Bar Chart (Batang Mendatar)** — Peringkat Volume Nominal per Kategori
  10. **Step Chart (Grafik Tangga)** — Mutasi Saldo Kas Bertahap per Transaksi
  - Dilengkapi **Pemilih Palet Warna**, **Filter Kategori Grafik**, dan tombol **Unduh SVG** di setiap grafik.
- **Integrasi Bot Telegram & Live Chat Simulator** (`pages/telegram.html`)
  - Koneksi langsung ke API Telegram (`api.telegram.org`) menggunakan Bot Token dari `@BotFather`.
  - Mendukung perintah `/masuk [nominal] [ket] #[kategori]`, `/keluar [nominal] [ket] #[kategori]`, `/saldo`, dan `/laporan`.
  - Dilengkapi **Simulator Chat Bot Telegram Interaktif** langsung di browser.
- **Catatan Transaksi, Multi-Dompet & Kontrol Budget** (`pages/transaksi.html`)
  - Pencatatan pemasukan & pengeluaran dengan pilihan dompet (`Rekening Utama`, `Tabungan & Investasi`, `Dompet Tunai / E-Wallet`), progress bar batas anggaran bulanan, serta Impor/Ekspor CSV.
- **Laporan Keuangan & Buku Besar 4 Kolom** (`pages/laporan.html`)
  - Ringkasan Surplus/Defisit, Jurnal Umum, Buku Besar 4 Kolom per Pos Akun, dan Laporan Arus Kas siap cetak PDF/Excel.
- **Mode Gelap & Terang (Dark / Light Theme)** di seluruh halaman.

## Struktur Proyek
```text
laporan-keuangan/
├── index.html              # Halaman depan (Landing Page Pribadi)
├── pages/                  # Halaman-halaman aplikasi
│   ├── dashboard.html      # Dashboard Full 10 Grafik (LiveGap Reference)
│   ├── transaksi.html      # Catatan transaksi, multi-dompet & progress budget
│   ├── laporan.html        # Surplus/Defisit, Jurnal, Buku Besar 4 Kolom & Arus Kas
│   ├── telegram.html       # Studio koneksi Bot Telegram & Live Chat Simulator
│   ├── profile.html        # Pengaturan target anggaran, tabungan & backup JSON
│   ├── login.html          # Kunci akses buku pribadi
│   └── register.html       # Setup awal buku keuangan pribadi
├── css/                    # Desain sistem CSS modern (Light & Dark Mode)
│   ├── style.css           # Entry point CSS
│   ├── base.css            # Variabel tema, tipografi, tombol, form, modal & toast
│   ├── layout.css          # Sidebar gelap eksekutif, topbar, grid, tabel & print
│   └── pages.css           # Styling dashboard grafik, studio Telegram & halaman
├── js/                     # Modul Vanilla JavaScript
│   ├── icons.js            # Pustaka ikon SVG
│   ├── store.js            # State LocalStorage pribadi, parser perintah Telegram & CSV
│   ├── components.js       # Engine 10 grafik SVG LiveGap, sidebar & pengatur tema
│   └── app.js              # Controller setiap halaman & sinkronisasi API Telegram
└── docs/                   # Dokumentasi arsitektur & rencana fitur
    ├── ARCHITECTURE.md
    └── RENCANA.md
```
