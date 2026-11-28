/**
 * Modul State Pribadi, Smart Adaptive Formatter & Universal Telegram Financial Engine
 * Mendukung SEMUA jenis input keuangan dari Telegram:
 * - Chat bahasa sehari-hari ("Makan siang 45rb", "Gaji cair 8,5jt ke BCA")
 * - Catatan multi-baris sekaligus (Batch Input dalam 1 pesan)
 * - Foto Struk, Screenshot Transfer/QRIS, Dokumen PDF Invoice, File CSV, dan Voice/Caption
 * - Pengaturan Saldo Awal (/saldoawal), Target Budget (/budget), & Batal (/hapus)
 * 100% Data Asli Pengguna — Dimulai dari Rp0 tanpa data template.
 */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'LAPORAN_KEUANGAN_PERSONAL_CLEAN_V3';
  const OLD_KEYS = ['LAPORAN_KEUANGAN_STATE_V1', 'LAPORAN_KEUANGAN_PERSONAL_V2'];
  const THEME_KEY = 'LAPORAN_KEUANGAN_THEME';
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function getDefaultState() {
    return {
      owner: {
        name: 'Pemilik Buku',
        email: '',
        bookName: 'Buku Keuangan Pribadi',
        initialBalance: 0,
        monthlyBudgetLimit: 0,
        monthlySavingsTarget: 0,
        bio: 'Catatan keuangan pribadi otomatis yang terhubung penuh dengan Bot Telegram.'
      },
      telegram: {
        botToken: '',
        chatId: '',
        botUsername: '',
        connected: false,
        lastUpdateId: 0,
        autoSync: true,
        chatHistory: [
          {
            sender: 'bot',
            text:
              'Halo! Saya *Asisten Bot Keuangan Pribadi* Anda (Status buku: *Rp0 / Bersih*).\n\n' +
              'Anda bisa mengirimkan *APA SAJA* untuk dicatat otomatis ke Laporan & 10 Grafik:\n' +
              '1️⃣ *Chat Bebas*: `Makan siang 45rb` atau `Gaji masuk 8,5jt ke BCA`\n' +
              '2️⃣ *Banyak Catatan Sekaligus*: Kirim beberapa baris transaksi dalam 1 pesan\n' +
              '3️⃣ *Foto & Dokumen*: Foto Struk, Screenshot QRIS/Transfer, PDF Invoice, atau File CSV\n' +
              '4️⃣ *Perintah Cepat*: `/saldoawal 10jt`, `/budget 5jt`, `/hapus`, `/laporan`',
            time: 'Baru saja'
          }
        ]
      },
      wallets: [
        { id: 'W-01', name: 'Rekening Utama' },
        { id: 'W-02', name: 'Tabungan & Investasi' },
        { id: 'W-03', name: 'Dompet Tunai / E-Wallet' }
      ],
      accounts: [
        { code: '101', name: 'Kas & Rekening Pribadi', type: 'ASSET' },
        { code: '401', name: 'Gaji & Penghasilan Utama', type: 'REVENUE' },
        { code: '402', name: 'Pendapatan Jasa / Freelance', type: 'REVENUE' },
        { code: '501', name: 'Konsumsi & Kebutuhan Harian', type: 'EXPENSE' },
        { code: '502', name: 'Transportasi & BBM', type: 'EXPENSE' },
        { code: '503', name: 'Internet & Langganan Digital', type: 'EXPENSE' },
        { code: '504', name: 'Tempat Tinggal & Utilitas', type: 'EXPENSE' }
      ],
      transactions: [],
      activityLogs: []
    };
  }

  function loadState() {
    try {
      OLD_KEYS.forEach(k => localStorage.removeItem(k));
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const def = getDefaultState();
        saveState(def);
        return def;
      }
      const parsed = JSON.parse(raw);
      const def = getDefaultState();
      return Object.assign({}, def, parsed, {
        owner: Object.assign({}, def.owner, parsed.owner || {}),
        telegram: Object.assign({}, def.telegram, parsed.telegram || {}),
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
      });
    } catch (e) {
      return getDefaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed saving state:', e);
    }
  }

  function addActivityLog(state, action, detail) {
    const now = new Date();
    const formatted = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' ' + now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    state.activityLogs = state.activityLogs || [];
    state.activityLogs.unshift({
      id: 'ACT-' + String(state.activityLogs.length + 1).padStart(3, '0'),
      action,
      detail,
      time: formatted
    });
    if (state.activityLogs.length > 40) state.activityLogs.pop();
  }

  function formatMoney(n) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number(n) || 0);
  }

  // Adaptive compact formatter: otomatis memilih Rp, rb (ribuan), atau jt (jutaan)
  function formatCompactIDR(n) {
    const num = Number(n) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs === 0) return 'Rp0';
    if (abs >= 1000000) {
      const jt = abs / 1000000;
      return sign + 'Rp' + jt.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' jt';
    }
    if (abs >= 1000) {
      const rb = abs / 1000;
      return sign + 'Rp' + rb.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + ' rb';
    }
    return formatMoney(num);
  }

  function formatShortMillions(n) {
    return formatCompactIDR(n);
  }

  function formatDateID(isoDate) {
    if (!isoDate) return '-';
    if (isoDate.includes(' ')) return isoDate;
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function calculateSummary(transactions, initialBalance = 0) {
    let pendapatan = 0;
    let pengeluaran = 0;
    (transactions || []).forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'INCOME') pendapatan += amt;
      else pengeluaran += amt;
    });
    const laba = pendapatan - pengeluaran;
    const saldo = (Number(initialBalance) || 0) + laba;
    return { saldo, pendapatan, pengeluaran, laba };
  }

  // Adaptive Timeline / Monthly Series Builder (Menyesuaikan data yang masuk)
  function buildMonthlySeries(transactions) {
    const txList = transactions || [];
    // Jika semua transaksi berada di 1-2 bulan yang sama tapi memiliki beberapa tanggal/catatan,
    // tetap tampilkan 6 titik waktu terakhir (atau per-transaksi/tanggal jika baru sedikit bulan)
    const uniqueMonths = new Set();
    txList.forEach(t => {
      const d = new Date((t.date || '') + 'T00:00:00');
      if (!isNaN(d.getTime())) uniqueMonths.add(d.getMonth());
    });

    // Jika transaksi baru ada di 1 bulan saja dan jumlah transaksi >= 2,
    // kelompokkan berdasarkan Tanggal/Catatan agar grafik Line, Area, Bar, Stacked langsung hidup & informatif!
    if (txList.length > 0 && uniqueMonths.size <= 1) {
      const byDateOrItem = [];
      const chronological = [...txList].reverse().slice(-8);
      chronological.forEach((t, idx) => {
        const label = t.date ? formatDateID(t.date).slice(0, 6) : `#${idx + 1}`;
        const existing = byDateOrItem.find(x => x.name === label);
        const amt = Number(t.amount) || 0;
        if (existing && chronological.length > 4) {
          if (t.type === 'INCOME') existing.income += amt;
          else existing.expense += amt;
        } else {
          const itemLabel = existing ? `${label} (${idx + 1})` : label;
          byDateOrItem.push({
            name: itemLabel,
            income: t.type === 'INCOME' ? amt : 0,
            expense: t.type === 'EXPENSE' ? amt : 0
          });
        }
      });
      return byDateOrItem;
    }

    const buckets = {};
    MONTH_NAMES.forEach((m) => {
      buckets[m] = { name: m, income: 0, expense: 0 };
    });

    txList.forEach((t) => {
      const d = new Date((t.date || '') + 'T00:00:00');
      const mIdx = !isNaN(d.getTime()) ? d.getMonth() : new Date().getMonth();
      const mName = MONTH_NAMES[mIdx] || 'Nov';
      const amt = Number(t.amount) || 0;
      if (t.type === 'INCOME') {
        buckets[mName].income += amt;
      } else {
        buckets[mName].expense += amt;
      }
    });

    const currentMonthIdx = new Date().getMonth();
    const activeMonths = [];
    for (let i = 5; i >= 0; i--) {
      const idx = (currentMonthIdx - i + 12) % 12;
      activeMonths.push(buckets[MONTH_NAMES[idx]]);
    }
    return activeMonths;
  }

  function exportTransactionsCSV(transactions, filename = 'catatan-keuangan-pribadi.csv', onComplete) {
    const headers = ['ID', 'Tanggal', 'Deskripsi', 'Kategori', 'Dompet', 'Kode Akun', 'Jenis', 'Sumber', 'Nominal (IDR)'];
    const rows = (transactions || []).map(t => [
      t.id,
      formatDateID(t.date),
      `"${(t.description || '').replace(/"/g, '""')}"`,
      `"${(t.category || '').replace(/"/g, '""')}"`,
      `"${(t.wallet || 'Rekening Utama').replace(/"/g, '""')}"`,
      t.accountCode || '-',
      t.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran',
      t.source || 'Web',
      t.amount
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    if (typeof onComplete === 'function') onComplete(filename);
  }

  // --- SMART INDONESIAN CURRENCY PARSER ("45rb", "2,5jt", "150.000", "35k") ---
  function parseSmartAmount(rawText) {
    const str = String(rawText || '').toLowerCase();
    // Cari pola angka dengan satuan jt / juta / rb / ribu / k
    const unitRegex = /(?:rp\.?\s*)?([0-9]+(?:[.,][0-9]+)?)\s*(jt|juta|rb|ribu|k)\b/i;
    const unitMatch = str.match(unitRegex);
    if (unitMatch) {
      const numPart = parseFloat(unitMatch[1].replace(',', '.'));
      const unit = unitMatch[2].toLowerCase();
      if (!isNaN(numPart)) {
        if (unit === 'jt' || unit === 'juta') return { amount: Math.round(numPart * 1000000), matchedToken: unitMatch[0] };
        if (unit === 'rb' || unit === 'ribu' || unit === 'k') return { amount: Math.round(numPart * 1000), matchedToken: unitMatch[0] };
      }
    }

    // Cari angka ribuan/jutaan standar seperti 1.500.000 atau 150000 atau 45.000
    const stdRegex = /(?:rp\.?\s*)?([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{3,})\b/i;
    const stdMatch = str.match(stdRegex);
    if (stdMatch) {
      const cleaned = stdMatch[1].replace(/[^0-9]/g, '');
      const val = Number(cleaned);
      if (val > 0) return { amount: val, matchedToken: stdMatch[0] };
    }

    return { amount: 0, matchedToken: '' };
  }

  // --- KLASIFIKASI CERDAS OTOMATIS (JENIS, KATEGORI, DOMPET, TANGGAL) ---
  function classifyRecordText(rawLine, defaultType = null) {
    let line = String(rawLine || '').trim();
    const lower = line.toLowerCase();

    // 1. Deteksi hashtag kategori kustom (#Kategori)
    let customCategory = '';
    const hashMatch = line.match(/#([^#]+)$/);
    if (hashMatch) {
      customCategory = hashMatch[1].trim();
      line = line.replace(/#([^#]+)$/, '').trim();
    }

    // 2. Deteksi Jenis (INCOME vs EXPENSE)
    let type = defaultType;
    if (/^(\/masuk|\/in|\+)\b/i.test(line)) {
      type = 'INCOME';
      line = line.replace(/^(\/masuk|\/in|\+)\s*/i, '').trim();
    } else if (/^(\/keluar|\/out|-)\b/i.test(line)) {
      type = 'EXPENSE';
      line = line.replace(/^(\/keluar|\/out|-)\s*/i, '').trim();
    } else if (!type) {
      const incomeWords = /\b(gaji|honor|bonus|dividen|cair|terima|masuk|penjualan|komisi|freelance|klien|invoice|thr|uang saku|refund|bayaran|pendapatan|pemasukan)\b/i;
      type = incomeWords.test(lower) ? 'INCOME' : 'EXPENSE';
    }

    // 3. Ekstrak Nominal
    const { amount, matchedToken } = parseSmartAmount(line);

    // 4. Bersihkan Deskripsi
    let description = line;
    if (matchedToken) {
      description = description.replace(matchedToken, ' ').replace(/\s+/g, ' ').trim();
    }
    description = description.replace(/^[:\-–—•+]+|[:\-–—•+]+$/g, '').trim();
    if (!description) {
      description = type === 'INCOME' ? 'Pemasukan Keuangan' : 'Pengeluaran Keuangan';
    }

    // 5. Deteksi Dompet / Rekening
    let wallet = 'Rekening Utama';
    if (/\b(tabungan|investasi|deposito|reksadana|emas|bibit)\b/i.test(lower)) {
      wallet = 'Tabungan & Investasi';
    } else if (/\b(tunai|cash|dompet|gopay|ovo|dana|shopeepay|qris|linkaja|ewallet)\b/i.test(lower)) {
      wallet = 'Dompet Tunai / E-Wallet';
    } else if (/\b(bca|mandiri|bri|bni|bsi|bank|rekening|transfer)\b/i.test(lower)) {
      wallet = 'Rekening Utama';
    } else if (type === 'EXPENSE' && amount <= 300000) {
      wallet = 'Dompet Tunai / E-Wallet';
    }

    // 6. Deteksi Kategori Otomatis
    let category = customCategory;
    if (!category) {
      if (type === 'INCOME') {
        if (/\b(freelance|proyek|klien|jasa|desain|web|konsultasi|bonus|komisi|honor)\b/i.test(lower)) {
          category = 'Pendapatan Jasa / Freelance';
        } else {
          category = 'Gaji & Penghasilan Utama';
        }
      } else {
        if (/\b(bensin|bbm|pertamina|pertamax|pertalite|parkir|tol|grab|gojek|ojol|servis|oli|transport|tiket|kereta|bus)\b/i.test(lower)) {
          category = 'Transportasi & BBM';
        } else if (/\b(wifi|indihome|internet|kuota|pulsa|listrik|pln|token|netflix|spotify|langganan|cloud|game)\b/i.test(lower)) {
          category = 'Internet & Langganan Digital';
        } else if (/\b(kos|kontrakan|sewa|cicilan|kpr|air|pdam|iuran|rumah|apartemen)\b/i.test(lower)) {
          category = 'Tempat Tinggal & Utilitas';
        } else {
          category = 'Konsumsi & Kebutuhan Harian';
        }
      }
    }

    return {
      type,
      amount,
      description,
      category,
      wallet,
      date: new Date().toISOString().slice(0, 10)
    };
  }

  // --- ENGINE PEMROSES LAMPIRAN (FOTO STRUK, SCREENSHOT TRANSFER, PDF INVOICE, CSV) ---
  function processTelegramReceiptPhoto(state, payload = {}) {
    const rawCaption = String(payload.caption || payload.fileName || '').trim();
    const fileName = String(payload.fileName || 'Lampiran Telegram').trim();
    const isPdf = fileName.toLowerCase().endsWith('.pdf');
    const parsed = classifyRecordText(rawCaption || fileName);

    const kindLabel = isPdf ? 'Dokumen PDF' : 'Foto / Bukti Transaksi';
    const merchant = parsed.description || fileName || kindLabel;
    const amount = parsed.amount;
    const category = parsed.category;
    const wallet = parsed.wallet;
    const type = parsed.type;

    const matchedAcc = state.accounts.find(a => a.name.toLowerCase() === category.toLowerCase());
    const accountCode = matchedAcc ? matchedAcc.code : (type === 'INCOME' ? '402' : '501');

    const newId = 'TRX-' + String(state.transactions.length + 1).padStart(3, '0');
    const description = `[Telegram] ${merchant}`;
    const date = parsed.date;

    const trx = {
      id: newId,
      date,
      description,
      category,
      wallet,
      accountCode,
      type,
      amount,
      source: 'Telegram',
      receipt: {
        merchant,
        items: [{ name: merchant, price: amount }],
        imageUrl: payload.imageUrl || null,
        caption: rawCaption
      }
    };

    state.transactions.unshift(trx);
    addActivityLog(state, 'TELEGRAM_MEDIA', `Mencatat ${kindLabel}: ${merchant} (${formatMoney(amount)}) -> ${newId}`);
    const updatedSum = calculateSummary(state.transactions, state.owner.initialBalance);

    const reply =
      `🧾 *${kindLabel} Berhasil Dicatat ke Laporan (${newId})*\n` +
      `• Keterangan: *${merchant}*\n` +
      `• Jenis: ${type === 'INCOME' ? '🟢 Pemasukan' : '🔴 Pengeluaran'}\n` +
      `• Kategori: ${category}\n` +
      `• Dompet: ${wallet}\n` +
      `• Nominal: *${formatMoney(amount)}*\n` +
      (amount === 0 ? `💡 _Tips: Sertakan nominal pada caption (misal: "Indomaret 85rb" atau "Transfer Klien 2,5jt")._\n` : '') +
      `\n📊 *Update Otomatis 10 Grafik & Buku Besar:*\n` +
      `• Saldo Kas: *${formatMoney(updatedSum.saldo)}*\n` +
      `• Total Masuk: *${formatMoney(updatedSum.pendapatan)}* | Keluar: *${formatMoney(updatedSum.pengeluaran)}*`;

    return { reply, addedTrx: trx };
  }

  // --- UNIVERSAL TELEGRAM TEXT & BATCH MESSAGE ENGINE ---
  function processTelegramCommand(state, rawText, sourceLabel = 'Telegram') {
    const text = String(rawText || '').trim();
    if (!text) return { reply: 'Kirimkan catatan transaksi, foto struk, bukti transfer, atau ketik `/bantuan`.', addedTrx: null };

    const lower = text.toLowerCase();
    const sum = calculateSummary(state.transactions, state.owner.initialBalance);

    // 1. Panduan Bantuan Lengkap
    if (lower === '/start' || lower === '/bantuan' || lower === '/help') {
      return {
        reply:
          '📘 *Panduan Lengkap Bot Keuangan Pribadi*\n\n' +
          'Anda bisa mengirim *apa saja* untuk dicatat ke laporan & grafik:\n' +
          '1️⃣ *Chat Bahasa Sehari-hari*:\n' +
          '• `Makan siang & kopi 45rb`\n' +
          '• `Isi bensin Pertamax 150 ribu`\n' +
          '• `Gaji bulanan cair 8,5jt ke BCA`\n' +
          '• `Terima honor desain 1.2jt #Freelance`\n\n' +
          '2️⃣ *Banyak Catatan Sekaligus (Multi-Baris)*:\n' +
          'Kirim daftar pengeluaran/pemasukan dalam beberapa baris sekaligus, bot akan mencatat semuanya!\n\n' +
          '3️⃣ *Foto Struk, Bukti Transfer, PDF & CSV*:\n' +
          'Unggah gambar/dokumen dengan caption keterangan & nominal.\n\n' +
          '4️⃣ *Pengaturan & Kontrol Cepat*:\n' +
          '• `/saldoawal 10jt` — Atur saldo kas awal\n' +
          '• `/budget 5jt` — Atur batas anggaran bulanan\n' +
          '• `/hapus` — Batalkan transaksi terakhir\n' +
          '• `/laporan` — Lihat laporan & analisis grafik',
        addedTrx: null
      };
    }

    // 2. Perintah Atur Saldo Awal (/saldoawal 10jt atau "saldo awal 10jt")
    if (/^(\/saldoawal|saldo\s+awal)\b/i.test(lower)) {
      const { amount } = parseSmartAmount(text);
      state.owner.initialBalance = amount;
      addActivityLog(state, 'SET_INITIAL_BALANCE', `Mengatur saldo awal via Telegram: ${formatMoney(amount)}`);
      const newSum = calculateSummary(state.transactions, state.owner.initialBalance);
      return {
        reply:
          `🏦 *Saldo Kas Awal Diperbarui!*\n` +
          `• Saldo Awal: *${formatMoney(amount)}*\n` +
          `• Total Saldo Kas Saat Ini: *${formatMoney(newSum.saldo)}*`,
        addedTrx: { id: 'SALDO-AWAL', amount }
      };
    }

    // 3. Perintah Atur Budget Bulanan (/budget 5jt atau "set budget 5jt")
    if (/^(\/budget|set\s+budget|batas\s+budget)\b/i.test(lower)) {
      const { amount } = parseSmartAmount(text);
      state.owner.monthlyBudgetLimit = amount;
      addActivityLog(state, 'SET_BUDGET', `Mengatur batas budget bulanan via Telegram: ${formatMoney(amount)}`);
      return {
        reply:
          `🎯 *Batas Anggaran Bulanan Diperbarui!*\n` +
          `• Batas Budget Baru: *${formatMoney(amount)}*\n` +
          `• Terpakai Saat Ini: *${formatMoney(sum.pengeluaran)}*`,
        addedTrx: { id: 'SET-BUDGET', amount }
      };
    }

    // 4. Perintah Hapus / Undo Transaksi Terakhir (/hapus atau /batal)
    if (lower === '/hapus' || lower === '/batal' || lower === '/undo') {
      if (state.transactions.length === 0) {
        return { reply: '⚠️ Belum ada transaksi untuk dihapus.', addedTrx: null };
      }
      const removed = state.transactions.shift();
      addActivityLog(state, 'UNDO_TRX', `Membatalkan transaksi ${removed.id} via Telegram`);
      const newSum = calculateSummary(state.transactions, state.owner.initialBalance);
      return {
        reply:
          `🗑️ *Transaksi Terakhir Dibatalkan (${removed.id})*\n` +
          `• Dihapus: ${removed.description} (${formatMoney(removed.amount)})\n` +
          `• Saldo Kas Sekarang: *${formatMoney(newSum.saldo)}*`,
        addedTrx: removed
      };
    }

    // 5. Perintah Cek Laporan & Analisis Otomatis (/laporan, /saldo, /rekap, /grafik)
    if (lower === '/saldo' || lower === '/laporan' || lower === '/rekap' || lower === '/grafik') {
      const groupedExp = {};
      state.transactions.filter(t => t.type === 'EXPENSE').forEach(t => {
        groupedExp[t.category] = (groupedExp[t.category] || 0) + Number(t.amount);
      });
      const topExp = Object.entries(groupedExp).sort((a, b) => b[1] - a[1])[0];
      const topInsight = topExp
        ? `• Pengeluaran Terbesar: *${topExp[0]}* (${formatMoney(topExp[1])})`
        : `• Belum ada pengeluaran tercatat.`;

      return {
        reply:
          `📊 *Laporan & Insight Otomatis Website*\n` +
          `• Jumlah Catatan: *${state.transactions.length} transaksi*\n` +
          `• Saldo Awal: *${formatMoney(state.owner.initialBalance || 0)}*\n` +
          `• Total Pemasukan: *${formatMoney(sum.pendapatan)}*\n` +
          `• Total Pengeluaran: *${formatMoney(sum.pengeluaran)}*\n` +
          `• Surplus / Tabungan: *${formatMoney(sum.laba)}*\n` +
          `• *Total Saldo Kas Akhir: ${formatMoney(sum.saldo)}*\n\n` +
          `💡 *Kesimpulan Grafik:*\n${topInsight}`,
        addedTrx: null
      };
    }

    // 6. Proses Catatan Transaksi (Mendukung 1 Baris maupun Multi-Baris / Batch!)
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const addedList = [];

    lines.forEach(line => {
      const parsed = classifyRecordText(line);
      if (parsed.amount > 0) {
        const matchedAcc = state.accounts.find(a => a.name.toLowerCase() === parsed.category.toLowerCase());
        const accountCode = matchedAcc ? matchedAcc.code : (parsed.type === 'INCOME' ? '402' : '501');
        const newId = 'TRX-' + String(state.transactions.length + 1).padStart(3, '0');
        const trx = {
          id: newId,
          date: parsed.date,
          description: parsed.description,
          category: parsed.category,
          wallet: parsed.wallet,
          accountCode,
          type: parsed.type,
          amount: parsed.amount,
          source: sourceLabel
        };
        state.transactions.unshift(trx);
        addedList.push(trx);
        addActivityLog(state, 'TELEGRAM_TRX', `${newId}: ${trx.description} (${formatMoney(trx.amount)})`);
      }
    });

    if (addedList.length === 0) {
      return {
        reply:
          '💡 Saya belum menemukan nominal rupiah di pesan Anda.\n' +
          'Contoh penulisan yang langsung tercatat otomatis:\n' +
          '• `Makan siang 45rb`\n' +
          '• `Gaji bulanan 8,5jt ke BCA`\n' +
          '• `Beli bensin 100.000 #Transportasi`\n' +
          'Atau lampirkan foto struk/dokumen Anda!',
        addedTrx: null
      };
    }

    const updatedSum = calculateSummary(state.transactions, state.owner.initialBalance);

    if (addedList.length === 1) {
      const t = addedList[0];
      return {
        reply:
          `✅ *Tercatat Otomatis ke Laporan & 10 Grafik (${t.id})*\n` +
          `• Jenis: ${t.type === 'INCOME' ? '🟢 Pemasukan' : '🔴 Pengeluaran'}\n` +
          `• Keterangan: *${t.description}*\n` +
          `• Nominal: *${formatMoney(t.amount)}*\n` +
          `• Kategori: ${t.category}\n` +
          `• Dompet: ${t.wallet}\n\n` +
          `📊 *Posisi Saldo Kas Sekarang: ${formatMoney(updatedSum.saldo)}*`,
        addedTrx: t
      };
    }

    // Jika Multi-Baris (Batch Input)
    const batchLines = addedList.map(t =>
      `• *${t.id}* (${t.type === 'INCOME' ? '+' : '-'}${formatCompactIDR(t.amount)}) — ${t.description} _[${t.category}]_`
    ).join('\n');

    return {
      reply:
        `✅ *${addedList.length} Catatan Sekaligus Berhasil Masuk ke Laporan & Grafik!*\n` +
        `${batchLines}\n\n` +
        `📊 *Ringkasan Terbaru:*\n` +
        `• Total Pemasukan: *${formatMoney(updatedSum.pendapatan)}*\n` +
        `• Total Pengeluaran: *${formatMoney(updatedSum.pengeluaran)}*\n` +
        `• *Saldo Kas Akhir: ${formatMoney(updatedSum.saldo)}*`,
      addedTrx: addedList[0]
    };
  }

  window.AppStore = {
    STORAGE_KEY,
    THEME_KEY,
    getDefaultState,
    loadState,
    saveState,
    addActivityLog,
    formatMoney,
    formatCompactIDR,
    formatShortMillions,
    formatDateID,
    calculateSummary,
    buildMonthlySeries,
    parseSmartAmount,
    classifyRecordText,
    exportTransactionsCSV,
    processTelegramCommand,
    processTelegramReceiptPhoto
  };
})(window);
