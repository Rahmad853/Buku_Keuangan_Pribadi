# Arsitektur Aplikasi (Buku Keuangan Pribadi & Bot Telegram)

Pemilik Buku → HTML5 Pages (`index.html`, `pages/dashboard.html`, `pages/transaksi.html`, `pages/laporan.html`, `pages/telegram.html`, `pages/profile.html`)
             → Modular Vanilla JS (`js/icons.js`, `js/store.js`, `js/components.js`, `js/app.js`)
             → Telegram Bot HTTP API (`https://api.telegram.org/bot<TOKEN>/getUpdates` & `sendMessage`)
             → LocalStorage Personal State (`LAPORAN_KEUANGAN_PERSONAL_V2`)

## Prinsip Desain
- **100% Personal Finance**: Tanpa sistem role (`ADMIN`/`ACCOUNTANT`/`VIEWER`) dan tanpa manajemen multi-user.
- **Full Chart Visual Dashboard**: Halaman Dashboard menampilkan 10 jenis grafik referensi LiveGap Charts secara penuh.
- **Telegram Bot Sync**: Mendukung pencatatan transaksi lewat perintah chat Telegram (`/masuk`, `/keluar`, `/saldo`, `/laporan`) baik melalui API Bot Telegram asli maupun simulator interaktif di dalam web.
