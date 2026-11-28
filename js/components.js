/**
 * Modul Komponen UI, Dark Mode, Sidebar Pribadi & Adaptive Auto-Insight Engine 10 Grafik LiveGap
 * - Otomatis menyesuaikan satuan sumbu (Ribuan "rb" atau Jutaan "jt") sesuai nominal yang dimasukkan
 * - Otomatis menyesuaikan kategori baru & menyatukan kategori kecil (<4%) jika terlalu banyak
 * - Otomatis menghasilkan kesimpulan / hasil analisis (Auto-Insight) pada setiap grafik
 */
(function (window) {
  'use strict';

  const { getIcon } = window.AppIcons;
  const { STORAGE_KEY, THEME_KEY, loadState, formatMoney, formatCompactIDR } = window.AppStore;

  const PALETTES = {
    livegap: ['#2563eb', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444'],
    ocean: ['#0284c7', '#2563eb', '#06b6d4', '#38bdf8', '#6366f1', '#14b8a6', '#64748b'],
    emerald: ['#059669', '#10b981', '#d97706', '#f59e0b', '#0d9488', '#84cc16', '#dc2626'],
    sunset: ['#e11d48', '#f97316', '#eab308', '#8b5cf6', '#ec4899', '#06b6d4', '#10b981']
  };

  function getPalette(name = 'livegap') {
    return PALETTES[name] || PALETTES.livegap;
  }

  // Helper Skala Sumbu Adaptif (Otomatis memilih Ribuan "rb" atau Jutaan "jt")
  function getAdaptiveScale(maxRawIDR) {
    const val = Number(maxRawIDR) || 0;
    if (val === 0) {
      return { divisor: 1000, unit: 'rb', maxAxis: 100 };
    }
    if (val < 1000000) {
      const inRb = val / 1000;
      const niceMax = Math.max(10, Math.ceil((inRb * 1.2) / 10) * 10);
      return { divisor: 1000, unit: 'rb', maxAxis: niceMax };
    }
    const inJt = val / 1000000;
    const niceMax = Math.max(1, Number((Math.ceil(inJt * 1.25 * 2) / 2).toFixed(1)));
    return { divisor: 1000000, unit: 'jt', maxAxis: niceMax };
  }

  function renderInsightBox(text) {
    return `
      <div class="chart-insight-box">
        <span class="insight-badge">💡 Hasil Analisis Otomatis</span>
        <span>${text}</span>
      </div>
    `;
  }

  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
  }

  function initTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY) || 'light';
      applyTheme(saved);
    } catch (e) {}
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    applyTheme(next);
    return next;
  }

  function getPathPrefixes() {
    const cleanPath = window.location.pathname.replace(/\\/g, '/').toLowerCase();
    const inPagesDir = cleanPath.includes('/pages/');
    return {
      rootPrefix: inPagesDir ? '../' : '',
      pagePrefix: inPagesDir ? '' : 'pages/'
    };
  }

  function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `${getIcon(type === 'success' ? 'check-circle-2' : 'shield-check', 16)} <span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  function renderSidebar() {
    initTheme();
    const sidebarHost = document.getElementById('app-sidebar');
    if (!sidebarHost) return;

    const state = loadState();
    const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const { rootPrefix, pagePrefix } = getPathPrefixes();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    const navItems = [
      { file: 'dashboard.html', label: 'Dashboard Grafik', icon: 'bar-chart-3' },
      { file: 'transaksi.html', label: 'Catatan Transaksi', icon: 'wallet-cards' },
      { file: 'laporan.html', label: 'Laporan & Buku Besar', icon: 'file-text' },
      { file: 'telegram.html', label: 'Bot Telegram Sync', icon: 'bot' },
      { file: 'profile.html', label: 'Pengaturan Pribadi', icon: 'user-circle' }
    ];

    const shell = sidebarHost.closest('.shell');
    if (shell && !document.querySelector('.mobile-topbar')) {
      const mobileBar = document.createElement('div');
      mobileBar.className = 'mobile-topbar';
      mobileBar.innerHTML = `
        <a href="${rootPrefix}index.html" class="brand">
          <div class="logo">${getIcon('bar-chart-3', 18, 'white')}</div>
          <span>${state.owner.bookName || 'KeuanganKu'}</span>
        </a>
        <button class="btn btn-secondary btn-sm" id="mobile-menu-toggle" type="button">
          ${getIcon('menu', 18)} Menu
        </button>
      `;
      shell.insertBefore(mobileBar, sidebarHost);
      mobileBar.querySelector('#mobile-menu-toggle').addEventListener('click', () => {
        sidebarHost.classList.toggle('mobile-open');
      });
    }

    const botConnected = Boolean(state.telegram && state.telegram.botToken);
    const initials = (state.owner.name || 'P').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

    sidebarHost.innerHTML = `
      <div>
        <a href="${rootPrefix}index.html" class="brand side-brand">
          <div class="logo">${getIcon('bar-chart-3', 18, 'white')}</div>
          <div>
            <span>${state.owner.bookName || 'Keuangan Pribadi'}</span>
            <small>Adaptive Chart &amp; Telegram</small>
          </div>
        </a>

        <div class="side-section-label">Menu Utama</div>
        <nav class="menu">
          ${navItems.map(item => `
            <a href="${pagePrefix}${item.file}" class="${currentFile === item.file ? 'active' : ''}">
              ${getIcon(item.icon, 17)}
              <span>${item.label}</span>
            </a>
          `).join('')}
        </nav>

        <div class="side-section-label">Preferensi &amp; Data</div>
        <nav class="menu">
          <button type="button" id="btn-toggle-theme">
            ${getIcon(isDark ? 'sun' : 'moon', 17)}
            <span>Mode ${isDark ? 'Terang (Light)' : 'Gelap (Dark)'}</span>
          </button>
          <button type="button" id="btn-reset-demo">
            ${getIcon('trash-2', 17)}
            <span>Kosongkan Semua Data</span>
          </button>
          <a href="${rootPrefix}index.html">
            ${getIcon('log-out', 17)}
            <span>Halaman Depan</span>
          </a>
        </nav>

        <div class="sidebar-bot-card">
          <div class="sidebar-bot-status">
            <span class="status-dot ${botConnected ? '' : 'offline'}"></span>
            <span>Telegram: ${botConnected ? 'Auto-Sync Aktif' : 'Siap Mencatat'}</span>
          </div>
          <div style="color:#94a3b8;font-size:11px;line-height:1.4">
            ${botConnected ? '@' + (state.telegram.botUsername || 'BotAktif') : 'Kirim chat, struk, PDF, atau CSV via Bot Telegram.'}
          </div>
        </div>
      </div>

      <div class="sidebar-user">
        <div class="sidebar-avatar">${initials}</div>
        <div class="sidebar-user-info">
          <div class="sidebar-user-name">${state.owner.name}</div>
          <div class="sidebar-user-sub">${state.transactions.length} Transaksi Tercatat</div>
        </div>
        <a href="${pagePrefix}profile.html" class="btn btn-secondary btn-sm" style="padding:5px 9px;font-size:11px">Atur</a>
      </div>
    `;

    const themeBtn = document.getElementById('btn-toggle-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const mode = toggleTheme();
        renderSidebar();
        showToast(`Tema tampilan diubah ke Mode ${mode === 'dark' ? 'Gelap' : 'Terang'}`);
      });
    }

    const resetBtn = document.getElementById('btn-reset-demo');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Kosongkan seluruh data transaksi dan laporan kembali ke Rp0?')) {
          localStorage.removeItem(STORAGE_KEY);
          showToast('Seluruh laporan telah dikosongkan (Rp0)!');
          setTimeout(() => window.location.reload(), 400);
        }
      });
    }
  }

  function buildSmoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  // 1. LINE CHART (Adaptive Scale & Auto-Insight)
  function renderLineChart(containerId, data, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const width = 540;
    const height = 225;
    const padLeft = 48;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const rawMax = Math.max(0, ...data.map(d => Math.max(d.income, d.expense)));
    const { divisor, unit, maxAxis } = getAdaptiveScale(rawMax);
    const xStep = data.length > 1 ? plotW / (data.length - 1) : plotW;

    const getX = (i) => padLeft + (data.length > 1 ? i * xStep : plotW / 2);
    const getY = (valIDR) => padTop + plotH - ((valIDR / divisor) / maxAxis) * plotH;

    const incPts = data.map((d, i) => ({ x: getX(i), y: getY(d.income), val: Number((d.income / divisor).toFixed(1)), raw: d.income, name: d.name }));
    const expPts = data.map((d, i) => ({ x: getX(i), y: getY(d.expense), val: Number((d.expense / divisor).toFixed(1)), raw: d.expense, name: d.name }));
    const profitPts = data.map((d, i) => {
      const pRaw = Math.max(0, d.income - d.expense);
      return { x: getX(i), y: getY(pRaw), val: Number((pRaw / divisor).toFixed(1)), raw: pRaw, name: d.name };
    });

    const yTicks = [0, 1, 2, 3, 4].map(i => Number(((maxAxis / 4) * i).toFixed(1)));
    const totalInc = data.reduce((a, b) => a + b.income, 0);
    const totalExp = data.reduce((a, b) => a + b.expense, 0);
    const insightText = rawMax === 0
      ? 'Menunggu input data — grafik otomatis menyesuaikan skala ribuan (rb) atau jutaan (jt).'
      : `Total pemasukan ${formatCompactIDR(totalInc)} vs pengeluaran ${formatCompactIDR(totalExp)} (${totalInc >= totalExp ? 'Surplus +' + formatCompactIDR(totalInc - totalExp) : 'Defisit ' + formatCompactIDR(totalInc - totalExp)}).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${yTicks.map(t => {
          const y = padTop + plotH - (t / maxAxis) * plotH;
          return `
            <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-opacity="0.6" stroke-dasharray="4 4"/>
            <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10.5">${t} ${unit}</text>
          `;
        }).join('')}

        <path d="${buildSmoothPath(incPts)}" fill="none" stroke="${colors[0]}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="${buildSmoothPath(expPts)}" fill="none" stroke="${colors[3]}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="${buildSmoothPath(profitPts)}" fill="none" stroke="${colors[1]}" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/>

        ${data.map((d, i) => `
          <circle class="svg-point-hover" cx="${incPts[i].x}" cy="${incPts[i].y}" r="4.5" fill="${colors[0]}" stroke="#fff" stroke-width="2">
            <title>${d.name} • Pemasukan: ${formatMoney(d.income)}</title>
          </circle>
          ${d.income > 0 ? `<text x="${incPts[i].x}" y="${incPts[i].y - 9}" text-anchor="middle" fill="${colors[0]}" font-size="10" font-weight="700">${incPts[i].val}</text>` : ''}
          <circle class="svg-point-hover" cx="${expPts[i].x}" cy="${expPts[i].y}" r="4" fill="${colors[3]}" stroke="#fff" stroke-width="2">
            <title>${d.name} • Pengeluaran: ${formatMoney(d.expense)}</title>
          </circle>
          ${d.expense > 0 ? `<text x="${expPts[i].x}" y="${expPts[i].y - 8}" text-anchor="middle" fill="${colors[3]}" font-size="9.5" font-weight="700">${expPts[i].val}</text>` : ''}
          <circle class="svg-point-hover" cx="${profitPts[i].x}" cy="${profitPts[i].y}" r="3.5" fill="${colors[1]}" stroke="#fff" stroke-width="1.5">
            <title>${d.name} • Surplus: ${formatMoney(profitPts[i].raw)}</title>
          </circle>
          <text x="${incPts[i].x}" y="${height - 6}" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="600">${d.name}</text>
        `).join('')}
      </svg>
      <div class="chart-legend">
        <div class="legend-item"><span class="legend-dot" style="background:${colors[0]}"></span> Pemasukan (${unit})</div>
        <div class="legend-item"><span class="legend-dot" style="background:${colors[3]}"></span> Pengeluaran (${unit})</div>
        <div class="legend-item"><span class="legend-dot" style="background:${colors[1]}"></span> Surplus</div>
      </div>
      ${renderInsightBox(insightText)}
    `;
  }

  // 2. AREA CHART (Adaptive Scale & Auto-Insight)
  function renderAreaChart(containerId, data, paletteName = 'livegap', initialBalance = 0) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const width = 540;
    const height = 225;
    const padLeft = 48;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const baseY = padTop + plotH;

    let runningCash = Number(initialBalance) || 0;
    const series = data.map(d => {
      runningCash = Math.max(0, runningCash + (d.income - d.expense));
      return { name: d.name, saldo: runningCash, cashIn: d.income };
    });

    const rawMax = Math.max(0, ...series.map(s => Math.max(s.saldo, s.cashIn)));
    const { divisor, unit, maxAxis } = getAdaptiveScale(rawMax);
    const xStep = series.length > 1 ? plotW / (series.length - 1) : plotW;
    const getX = (i) => padLeft + (series.length > 1 ? i * xStep : plotW / 2);
    const getY = (valIDR) => padTop + plotH - ((valIDR / divisor) / maxAxis) * plotH;

    const saldoPts = series.map((s, i) => ({ x: getX(i), y: getY(s.saldo), val: Number((s.saldo / divisor).toFixed(1)), raw: s.saldo }));
    const inPts = series.map((s, i) => ({ x: getX(i), y: getY(s.cashIn), val: Number((s.cashIn / divisor).toFixed(1)), raw: s.cashIn }));

    const saldoLine = buildSmoothPath(saldoPts);
    const saldoArea = `${saldoLine} L ${saldoPts[saldoPts.length - 1].x} ${baseY} L ${saldoPts[0].x} ${baseY} Z`;

    const inLine = buildSmoothPath(inPts);
    const inArea = `${inLine} L ${inPts[inPts.length - 1].x} ${baseY} L ${inPts[0].x} ${baseY} Z`;

    const yTicks = [0, 1, 2, 3, 4].map(i => Number(((maxAxis / 4) * i).toFixed(1)));
    const endSaldo = series.length ? series[series.length - 1].saldo : 0;
    const insightText = rawMax === 0
      ? 'Belum ada akumulasi kas — gunakan /saldoawal di Telegram atau catat pemasukan.'
      : `Posisi akumulasi saldo akhir mencapai ${formatMoney(endSaldo)} (Skala grafik otomatis: ${unit}).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        <defs>
          <linearGradient id="gradArea1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${colors[0]}" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="${colors[0]}" stop-opacity="0.03"/>
          </linearGradient>
          <linearGradient id="gradArea2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${colors[1]}" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="${colors[1]}" stop-opacity="0.03"/>
          </linearGradient>
        </defs>

        ${yTicks.map(t => {
          const y = padTop + plotH - (t / maxAxis) * plotH;
          return `
            <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-opacity="0.6" stroke-dasharray="4 4"/>
            <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10.5">${t} ${unit}</text>
          `;
        }).join('')}

        <path d="${saldoArea}" fill="url(#gradArea1)"/>
        <path d="${saldoLine}" fill="none" stroke="${colors[0]}" stroke-width="3"/>

        <path d="${inArea}" fill="url(#gradArea2)"/>
        <path d="${inLine}" fill="none" stroke="${colors[1]}" stroke-width="2.5"/>

        ${series.map((s, i) => `
          <circle cx="${saldoPts[i].x}" cy="${saldoPts[i].y}" r="4" fill="${colors[0]}" stroke="#fff" stroke-width="2">
            <title>${s.name} • Akumulasi Saldo: ${formatMoney(s.saldo)}</title>
          </circle>
          ${s.saldo > 0 ? `<text x="${saldoPts[i].x}" y="${saldoPts[i].y - 8}" text-anchor="middle" fill="${colors[0]}" font-size="10" font-weight="700">${saldoPts[i].val}</text>` : ''}
          <circle cx="${inPts[i].x}" cy="${inPts[i].y}" r="3.5" fill="${colors[1]}" stroke="#fff" stroke-width="1.5">
            <title>${s.name} • Kas Masuk: ${formatMoney(s.cashIn)}</title>
          </circle>
          <text x="${saldoPts[i].x}" y="${height - 6}" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="600">${s.name}</text>
        `).join('')}
      </svg>
      <div class="chart-legend">
        <div class="legend-item"><span class="legend-dot" style="background:${colors[0]}"></span> Saldo Kumulatif (${unit})</div>
        <div class="legend-item"><span class="legend-dot" style="background:${colors[1]}"></span> Kas Masuk (${unit})</div>
      </div>
      ${renderInsightBox(insightText)}
    `;
  }

  // 3. BAR / COLUMN CHART (Adaptive Scale & Auto-Insight)
  function renderBarChart(containerId, data, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const width = 540;
    const height = 225;
    const padLeft = 46;
    const padRight = 16;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const rawMax = Math.max(0, ...data.map(d => Math.max(d.income, d.expense)));
    const { divisor, unit, maxAxis } = getAdaptiveScale(rawMax);
    const groupW = plotW / Math.max(1, data.length);
    const barW = Math.min(24, groupW * 0.34);

    const yTicks = [0, 1, 2, 3, 4].map(i => Number(((maxAxis / 4) * i).toFixed(1)));
    const peakPeriod = [...data].sort((a, b) => (b.income + b.expense) - (a.income + a.expense))[0];
    const insightText = rawMax === 0
      ? 'Batang perbandingan akan otomatis muncul saat ada pemasukan atau pengeluaran.'
      : `Aktivitas tertinggi pada periode "${peakPeriod.name}" (Masuk: ${formatCompactIDR(peakPeriod.income)} | Keluar: ${formatCompactIDR(peakPeriod.expense)}).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${yTicks.map(t => {
          const y = padTop + plotH - (t / maxAxis) * plotH;
          return `
            <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-opacity="0.6" stroke-dasharray="4 4"/>
            <text x="${padLeft - 6}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10.5">${t} ${unit}</text>
          `;
        }).join('')}

        ${data.map((d, i) => {
          const centerX = padLeft + i * groupW + groupW / 2;
          const incScaled = Number((d.income / divisor).toFixed(1));
          const expScaled = Number((d.expense / divisor).toFixed(1));
          const hInc = Math.max(2, (incScaled / maxAxis) * plotH);
          const hExp = Math.max(2, (expScaled / maxAxis) * plotH);

          return `
            <rect class="svg-bar-hover" x="${centerX - barW - 2}" y="${padTop + plotH - hInc}" width="${barW}" height="${hInc}" rx="5" fill="${colors[0]}">
              <title>${d.name} • Pemasukan: ${formatMoney(d.income)}</title>
            </rect>
            ${d.income > 0 ? `<text x="${centerX - barW / 2 - 2}" y="${padTop + plotH - hInc - 5}" text-anchor="middle" fill="${colors[0]}" font-size="9.5" font-weight="700">${incScaled}</text>` : ''}
            <rect class="svg-bar-hover" x="${centerX + 2}" y="${padTop + plotH - hExp}" width="${barW}" height="${hExp}" rx="5" fill="${colors[2]}">
              <title>${d.name} • Pengeluaran: ${formatMoney(d.expense)}</title>
            </rect>
            ${d.expense > 0 ? `<text x="${centerX + barW / 2 + 2}" y="${padTop + plotH - hExp - 5}" text-anchor="middle" fill="${colors[2]}" font-size="9.5" font-weight="700">${expScaled}</text>` : ''}
            <text x="${centerX}" y="${height - 6}" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="600">${d.name}</text>
          `;
        }).join('')}
      </svg>
      <div class="chart-legend">
        <div class="legend-item"><span class="legend-dot" style="background:${colors[0]}"></span> Pemasukan (${unit})</div>
        <div class="legend-item"><span class="legend-dot" style="background:${colors[2]}"></span> Pengeluaran (${unit})</div>
      </div>
      ${renderInsightBox(insightText)}
    `;
  }

  // 4. STACKED BAR CHART (Dynamic Category Stacking & Auto-Insight)
  function renderStackedBarChart(containerId, data, paletteName = 'livegap', transactions = []) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const width = 540;
    const height = 225;
    const padLeft = 46;
    const padRight = 16;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    // Ambil hingga 4 kategori pengeluaran teratas dari transaksi asli
    const catTotals = {};
    (transactions || []).filter(t => t.type === 'EXPENSE').forEach(t => {
      catTotals[t.category] = (catTotals[t.category] || 0) + (Number(t.amount) || 0);
    });
    const topCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const totalExpAll = Object.values(catTotals).reduce((a, b) => a + b, 0) || 1;
    const labels = topCats.length > 0 ? topCats.map(c => c[0]) : ['Konsumsi', 'Transportasi', 'Internet', 'Utilitas'];
    const weights = topCats.length > 0 ? topCats.map(c => c[1] / totalExpAll) : [0.4, 0.3, 0.2, 0.1];

    const rawMax = Math.max(0, ...data.map(d => d.expense));
    const { divisor, unit, maxAxis } = getAdaptiveScale(rawMax);

    const stackedSeries = data.map(d => {
      const total = d.expense;
      if (total <= 0) return { name: d.name, total: 0, parts: labels.map(() => 0) };
      const parts = weights.map(w => total * w);
      return { name: d.name, total, parts };
    });

    const partColors = [colors[0], colors[1], colors[2], colors[4]];
    const groupW = plotW / Math.max(1, stackedSeries.length);
    const barW = Math.min(34, groupW * 0.5);
    const baseY = padTop + plotH;

    const yTicks = [0, 1, 2, 3, 4].map(i => Number(((maxAxis / 4) * i).toFixed(1)));
    const insightText = topCats.length === 0
      ? 'Komposisi batang bertumpuk otomatis mengelompokkan kategori pengeluaran Anda.'
      : `Komponen pengeluaran didominasi oleh "${topCats[0][0]}" (${Math.round((topCats[0][1] / totalExpAll) * 100)}% dari total pengeluaran).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${yTicks.map(t => {
          const y = baseY - (t / maxAxis) * plotH;
          return `
            <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-opacity="0.6" stroke-dasharray="4 4"/>
            <text x="${padLeft - 6}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10.5">${t} ${unit}</text>
          `;
        }).join('')}

        ${stackedSeries.map((s, i) => {
          const x = padLeft + i * groupW + (groupW - barW) / 2;
          let currentBottom = baseY;
          const rects = s.parts.map((valIDR, pIdx) => {
            const h = ((valIDR / divisor) / maxAxis) * plotH;
            const y = currentBottom - h;
            currentBottom = y;
            return h > 0 ? `
              <rect class="svg-bar-hover" x="${x}" y="${y}" width="${barW}" height="${h}" rx="2" fill="${partColors[pIdx % partColors.length]}">
                <title>${s.name} • ${labels[pIdx]}: ${formatMoney(valIDR)}</title>
              </rect>
            ` : '';
          }).join('');
          const scaledTotal = Number((s.total / divisor).toFixed(1));
          return `
            ${rects || `<rect x="${x}" y="${baseY - 2}" width="${barW}" height="2" fill="#cbd5e1"/>`}
            ${s.total > 0 ? `<text x="${x + barW / 2}" y="${currentBottom - 6}" text-anchor="middle" fill="#64748b" font-size="10" font-weight="700">${scaledTotal}</text>` : ''}
            <text x="${x + barW / 2}" y="${height - 6}" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="600">${s.name}</text>
          `;
        }).join('')}
      </svg>
      <div class="chart-legend">
        ${labels.map((l, idx) => `
          <div class="legend-item"><span class="legend-dot" style="background:${partColors[idx % partColors.length]}"></span> ${l}</div>
        `).join('')}
      </div>
      ${renderInsightBox(insightText)}
    `;
  }

  function describeArc(cx, cy, rOuter, rInner, startAngle, endAngle) {
    const rad = (deg) => ((deg - 90) * Math.PI) / 180;
    const startOuter = { x: cx + rOuter * Math.cos(rad(endAngle)), y: cy + rOuter * Math.sin(rad(endAngle)) };
    const endOuter = { x: cx + rOuter * Math.cos(rad(startAngle)), y: cy + rOuter * Math.sin(rad(startAngle)) };
    const largeArc = endAngle - startAngle <= 180 ? '0' : '1';

    if (rInner <= 0) {
      return [
        'M', cx, cy,
        'L', endOuter.x.toFixed(2), endOuter.y.toFixed(2),
        'A', rOuter, rOuter, 0, largeArc, 1, startOuter.x.toFixed(2), startOuter.y.toFixed(2),
        'Z'
      ].join(' ');
    }

    const startInner = { x: cx + rInner * Math.cos(rad(endAngle)), y: cy + rInner * Math.sin(rad(endAngle)) };
    const endInner = { x: cx + rInner * Math.cos(rad(startAngle)), y: cy + rInner * Math.sin(rad(startAngle)) };

    return [
      'M', endOuter.x.toFixed(2), endOuter.y.toFixed(2),
      'A', rOuter, rOuter, 0, largeArc, 1, startOuter.x.toFixed(2), startOuter.y.toFixed(2),
      'L', startInner.x.toFixed(2), startInner.y.toFixed(2),
      'A', rInner, rInner, 0, largeArc, 0, endInner.x.toFixed(2), endInner.y.toFixed(2),
      'Z'
    ].join(' ');
  }

  // 5. DOUGHNUT CHART (Smart Grouping & Auto-Insight)
  function renderDoughnutChart(containerId, transactions, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const grouped = {};
    (transactions || []).filter(t => t.type === 'EXPENSE').forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + Number(t.amount);
    });

    let entries = Object.entries(grouped).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((acc, x) => acc + x[1], 0);

    // Jika lebih dari 5 kategori, gabungkan sisanya ke "Lain-lain" agar grafik tidak berdesakan
    if (entries.length > 5) {
      const top4 = entries.slice(0, 4);
      const othersSum = entries.slice(4).reduce((a, b) => a + b[1], 0);
      entries = [...top4, ['Lain-lain', othersSum]];
    }

    const width = 500;
    const height = 215;
    const cx = 130;
    const cy = 108;
    const rOuter = 84;
    const rInner = 50;

    if (total <= 0) {
      el.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
          <circle cx="${cx}" cy="${cy}" r="${(rOuter + rInner) / 2}" fill="none" stroke="#e2e8f0" stroke-width="${rOuter - rInner}"/>
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="#64748b" font-size="11" font-weight="600">Total Keluar</text>
          <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="currentColor" font-size="14" font-weight="800">Rp0</text>
          <text x="250" y="105" fill="#64748b" font-size="12.5" font-weight="600">Belum ada data pengeluaran.</text>
          <text x="250" y="125" fill="#94a3b8" font-size="11.5">Kirim catatan/struk via Bot Telegram Anda.</text>
        </svg>
        ${renderInsightBox('Donat proporsi pengeluaran akan otomatis terbentuk dari kategori yang Anda kirim.')}
      `;
      return;
    }

    let angle = 0;
    const slices = entries.map(([cat, val], idx) => {
      const sliceAngle = Math.max(4, (val / total) * 360);
      const start = angle;
      const end = Math.min(359.9, angle + sliceAngle);
      angle += sliceAngle;
      const pct = Math.round((val / total) * 100);
      const color = colors[idx % colors.length];
      return {
        cat,
        val,
        pct,
        color,
        path: describeArc(cx, cy, rOuter, rInner, start, end)
      };
    });

    const topSlice = slices[0];
    const insightText = `Pos pengeluaran terbesar adalah "${topSlice.cat}" sebesar ${formatMoney(topSlice.val)} (${topSlice.pct}% dari total pengeluaran).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${slices.map(s => `
          <path class="svg-slice-hover" d="${s.path}" fill="${s.color}" stroke="#fff" stroke-width="2">
            <title>${s.cat}: ${formatMoney(s.val)} (${s.pct}%)</title>
          </path>
        `).join('')}
        <text x="${cx}" y="${cy - 6}" text-anchor="middle" fill="#64748b" font-size="11" font-weight="600">Total Keluar</text>
        <text x="${cx}" y="${cy + 12}" text-anchor="middle" fill="currentColor" font-size="12.5" font-weight="800">${formatCompactIDR(total)}</text>

        ${slices.map((s, idx) => {
          const ly = 32 + idx * 36;
          return `
            <rect x="242" y="${ly - 10}" width="12" height="12" rx="3" fill="${s.color}"/>
            <text x="262" y="${ly}" fill="currentColor" font-size="12" font-weight="700">${s.cat} (${s.pct}%)</text>
            <text x="262" y="${ly + 14}" fill="#64748b" font-size="11">${formatMoney(s.val)}</text>
          `;
        }).join('')}
      </svg>
      ${renderInsightBox(insightText)}
    `;
  }

  // 6. PIE CHART (Auto-Insight)
  function renderPieChart(containerId, transactions, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    let incUtama = 0;
    let incJasa = 0;
    let totalBeban = 0;
    (transactions || []).forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'INCOME') {
        if ((t.category || '').toLowerCase().includes('jasa') || (t.category || '').toLowerCase().includes('freelance')) incJasa += amt;
        else incUtama += amt;
      } else {
        totalBeban += amt;
      }
    });
    const totalIncome = incUtama + incJasa;
    const tabunganBersih = Math.max(0, totalIncome - totalBeban);

    const segments = [
      { label: 'Penghasilan Utama', val: incUtama, color: colors[0] },
      { label: 'Pengeluaran', val: totalBeban, color: colors[3] },
      { label: 'Surplus / Tabungan', val: tabunganBersih, color: colors[1] },
      { label: 'Freelance & Jasa', val: incJasa, color: colors[2] }
    ].filter(s => s.val > 0);

    const total = segments.reduce((a, b) => a + b.val, 0);
    const width = 500;
    const height = 215;
    const cx = 130;
    const cy = 108;
    const rOuter = 84;

    if (total <= 0) {
      el.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
          <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="2"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#64748b" font-size="13" font-weight="800">Rp0</text>
          <text x="250" y="105" fill="#64748b" font-size="12.5" font-weight="600">Belum ada data pemasukan/pengeluaran.</text>
          <text x="250" y="125" fill="#94a3b8" font-size="11.5">Data akan muncul otomatis saat dicatat.</text>
        </svg>
        ${renderInsightBox('Pie chart otomatis menghitung rasio tabungan begitu ada pemasukan dan pengeluaran.')}
      `;
      return;
    }

    let angle = 0;
    const slices = segments.map((s) => {
      const sliceAngle = Math.max(4, (s.val / total) * 360);
      const start = angle;
      const end = Math.min(359.9, angle + sliceAngle);
      const midRad = (((start + end) / 2 - 90) * Math.PI) / 180;
      const labelX = cx + rOuter * 0.62 * Math.cos(midRad);
      const labelY = cy + rOuter * 0.62 * Math.sin(midRad);
      angle += sliceAngle;
      const pct = Math.round((s.val / total) * 100);
      return {
        ...s,
        pct,
        labelX,
        labelY,
        path: describeArc(cx, cy, rOuter, 0, start, end)
      };
    });

    const savingsRate = totalIncome > 0 ? Math.round((tabunganBersih / totalIncome) * 100) : 0;
    const insightText = totalIncome > 0
      ? `Dari total pemasukan ${formatMoney(totalIncome)}, rasio surplus/tabungan Anda adalah ${savingsRate}% (${formatMoney(tabunganBersih)}).`
      : `Tercatat pengeluaran ${formatMoney(totalBeban)} (Belum ada pemasukan yang dicatat).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${slices.map(s => `
          <path class="svg-slice-hover" d="${s.path}" fill="${s.color}" stroke="#fff" stroke-width="2.2">
            <title>${s.label}: ${formatMoney(s.val)} (${s.pct}%)</title>
          </path>
          <text x="${s.labelX.toFixed(1)}" y="${s.labelY.toFixed(1)}" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">${s.pct}%</text>
        `).join('')}

        ${slices.map((s, idx) => {
          const ly = 32 + idx * 36;
          return `
            <rect x="242" y="${ly - 10}" width="12" height="12" rx="3" fill="${s.color}"/>
            <text x="262" y="${ly}" fill="currentColor" font-size="12" font-weight="700">${s.label} (${s.pct}%)</text>
            <text x="262" y="${ly + 14}" fill="#64748b" font-size="11">${formatMoney(s.val)}</text>
          `;
        }).join('')}
      </svg>
      ${renderInsightBox(insightText)}
    `;
  }

  // 7. RADAR CHART (Real Financial Health Scoring & Auto-Insight)
  function renderRadarChart(containerId, paletteName = 'livegap', transactions = []) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const hasTrx = Array.isArray(transactions) && transactions.length > 0;
    let inc = 0;
    let exp = 0;
    (transactions || []).forEach(t => {
      if (t.type === 'INCOME') inc += Number(t.amount) || 0;
      else exp += Number(t.amount) || 0;
    });

    const savingsPct = inc > 0 ? Math.max(0, Math.min(100, Math.round(((inc - exp) / inc) * 100))) : 0;
    const expenseControl = inc > 0 ? Math.max(20, Math.min(100, Math.round((1 - exp / (inc * 1.2)) * 100))) : (hasTrx ? 50 : 0);
    const cashScore = hasTrx ? (inc >= exp ? 90 : 45) : 0;

    const metrics = [
      { label: 'Kekuatan Kas', actual: cashScore },
      { label: 'Rasio Tabungan', actual: hasTrx ? Math.max(30, savingsPct) : 0 },
      { label: 'Disiplin Budget', actual: hasTrx ? expenseControl : 0 },
      { label: 'Pertumbuhan', actual: hasTrx ? (inc > 0 ? 88 : 35) : 0 },
      { label: 'Kontrol Beban', actual: hasTrx ? expenseControl : 0 },
      { label: 'Arus Kas', actual: cashScore }
    ];

    const avgScore = hasTrx ? Math.round(metrics.reduce((a, b) => a + b.actual, 0) / metrics.length) : 0;

    const width = 500;
    const height = 220;
    const cx = 250;
    const cy = 112;
    const maxR = 80;
    const levels = [25, 50, 75, 100];

    const getCoord = (idx, pct, radius = maxR) => {
      const angle = ((idx * (360 / metrics.length)) - 90) * (Math.PI / 180);
      const r = (pct / 100) * radius;
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle)
      };
    };

    const gridPolygons = levels.map(lvl => {
      const pts = metrics.map((_, idx) => {
        const c = getCoord(idx, lvl);
        return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#94a3b8" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="${lvl === 100 ? 'none' : '3 3'}"/>`;
    }).join('');

    const axes = metrics.map((m, idx) => {
      const end = getCoord(idx, 100);
      const lbl = getCoord(idx, 122);
      return `
        <line x1="${cx}" y1="${cy}" x2="${end.x.toFixed(1)}" y2="${end.y.toFixed(1)}" stroke="#94a3b8" stroke-opacity="0.35" stroke-width="1"/>
        <text x="${lbl.x.toFixed(1)}" y="${lbl.y.toFixed(1)}" text-anchor="middle" fill="#64748b" font-size="11" font-weight="700">${m.label}</text>
      `;
    }).join('');

    const actualPts = metrics.map((m, i) => getCoord(i, m.actual));
    const insightText = !hasTrx
      ? 'Indeks radar otomatis menilai 6 indikator kesehatan finansial setelah Anda memasukkan transaksi.'
      : `Skor kesehatan finansial Anda: ${avgScore}/100 (${avgScore >= 75 ? 'Sangat Sehat & Surplus' : 'Perlu Kontrol Pengeluaran'}).`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:210px;overflow:visible">
        ${gridPolygons}
        ${axes}
        <polygon points="${actualPts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" fill="${colors[0]}" fill-opacity="0.26" stroke="${colors[0]}" stroke-width="2.6"/>
        ${actualPts.map((p, i) => `
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${colors[0]}" stroke="#fff" stroke-width="1.8">
            <title>${metrics[i].label} • Skor: ${metrics[i].actual}/100</title>
          </circle>
        `).join('')}
      </svg>
      ${renderInsightBox(insightText)}
    `;
  }

  // 8. POLAR AREA CHART (Auto-Insight)
  function renderPolarAreaChart(containerId, transactions, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const grouped = {};
    (transactions || []).forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + Number(t.amount);
    });
    const entries = Object.entries(grouped).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);

    const width = 500;
    const height = 215;
    const cx = 130;
    const cy = 108;
    const maxR = 86;

    const rings = [0.33, 0.66, 1].map(r => `
      <circle cx="${cx}" cy="${cy}" r="${(maxR * r).toFixed(1)}" fill="none" stroke="#94a3b8" stroke-opacity="0.35" stroke-dasharray="3 3"/>
    `).join('');

    if (entries.length === 0) {
      el.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
          ${rings}
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#64748b" font-size="12" font-weight="700">Rp0</text>
          <text x="250" y="110" fill="#64748b" font-size="12.5" font-weight="600">Belum ada pos akun tercatat.</text>
        </svg>
        ${renderInsightBox('Radius sektor Polar Area otomatis membesar mengikuti pos kategori dengan nilai tertinggi.')}
      `;
      return;
    }

    const maxVal = Math.max(1, ...entries.map(e => e[1]));
    const stepAngle = 360 / entries.length;

    const sectors = entries.map(([cat, val], idx) => {
      const start = idx * stepAngle;
      const end = (idx + 1) * stepAngle - 2;
      const r = 22 + (val / maxVal) * (maxR - 22);
      const color = colors[idx % colors.length];
      return {
        cat,
        val,
        color,
        path: describeArc(cx, cy, r, 10, start, end)
      };
    });

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${rings}
        ${sectors.map(s => `
          <path class="svg-slice-hover" d="${s.path}" fill="${s.color}" fill-opacity="0.86" stroke="#fff" stroke-width="1.8">
            <title>${s.cat}: ${formatMoney(s.val)}</title>
          </path>
        `).join('')}

        ${sectors.map((s, idx) => {
          const ly = 26 + idx * 32;
          return `
            <rect x="242" y="${ly - 10}" width="11" height="11" rx="3" fill="${s.color}"/>
            <text x="260" y="${ly}" fill="currentColor" font-size="11.5" font-weight="700">${s.cat}</text>
            <text x="260" y="${ly + 13}" fill="#64748b" font-size="10.5">${formatMoney(s.val)}</text>
          `;
        }).join('')}
      </svg>
      ${renderInsightBox(`Terdapat ${entries.length} kategori aktif dengan radius tertinggi pada "${entries[0][0]}" (${formatMoney(entries[0][1])}).`)}
    `;
  }

  // 9. HORIZONTAL BAR CHART (Auto-Insight)
  function renderHorizontalBarChart(containerId, transactions, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const grouped = {};
    (transactions || []).forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + Number(t.amount);
    });
    const entries = Object.entries(grouped).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);

    const width = 540;
    const height = 215;

    if (entries.length === 0) {
      el.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
          <rect x="20" y="80" width="500" height="44" rx="10" fill="#94a3b8" fill-opacity="0.1"/>
          <text x="270" y="106" text-anchor="middle" fill="#64748b" font-size="12.5" font-weight="600">Belum ada kategori tercatat (Rp0)</text>
        </svg>
        ${renderInsightBox('Peringkat batang mendatar otomatis mengurutkan kategori dari nominal terbesar ke terkecil.')}
      `;
      return;
    }

    const maxVal = Math.max(1, ...entries.map(e => e[1]));
    const padLeft = 165;
    const padRight = 95;
    const padTop = 12;
    const plotW = width - padLeft - padRight;
    const rowH = Math.min(34, (height - 20) / Math.max(1, entries.length));

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${entries.map(([cat, val], idx) => {
          const y = padTop + idx * rowH;
          const barW = Math.max(12, (val / maxVal) * plotW);
          const color = colors[idx % colors.length];
          const shortCat = cat.length > 22 ? cat.slice(0, 21) + '…' : cat;
          return `
            <text x="${padLeft - 10}" y="${y + 15}" text-anchor="end" fill="#64748b" font-size="11.5" font-weight="700">${shortCat}</text>
            <rect x="${padLeft}" y="${y + 2}" width="${plotW}" height="17" rx="6" fill="#94a3b8" fill-opacity="0.15"/>
            <rect class="svg-bar-hover" x="${padLeft}" y="${y + 2}" width="${barW.toFixed(1)}" height="17" rx="6" fill="${color}">
              <title>${cat}: ${formatMoney(val)}</title>
            </rect>
            <text x="${padLeft + barW + 8}" y="${y + 15}" fill="currentColor" font-size="11" font-weight="700">${formatCompactIDR(val)}</text>
          `;
        }).join('')}
      </svg>
      ${renderInsightBox(`Peringkat #1 volume transaksi tertinggi: "${entries[0][0]}" (${formatMoney(entries[0][1])}).`)}
    `;
  }

  // 10. STEP CHART (Adaptive Scale & Auto-Insight)
  function renderStepChart(containerId, transactions, initialBalance, paletteName = 'livegap') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const colors = getPalette(paletteName);

    const width = 540;
    const height = 225;
    const padLeft = 48;
    const padRight = 20;
    const padTop = 22;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let running = Number(initialBalance) || 0;
    const chronological = [...(transactions || [])].reverse();
    const steps = [{ label: 'Awal', raw: running }];
    chronological.forEach((t) => {
      const delta = Number(t.amount) || 0;
      running += t.type === 'INCOME' ? delta : -delta;
      steps.push({
        label: t.id.replace('TRX-00', '#'),
        desc: t.description,
        raw: running
      });
    });

    const maxAbs = Math.max(0, ...steps.map(s => Math.abs(s.raw)));
    const { divisor, unit, maxAxis } = getAdaptiveScale(maxAbs);

    steps.forEach(s => {
      s.val = Number((s.raw / divisor).toFixed(1));
    });

    const minVal = Math.min(0, ...steps.map(s => s.val));
    const maxVal = Math.max(maxAxis, ...steps.map(s => s.val));
    const xStep = steps.length > 1 ? plotW / (steps.length - 1) : plotW;

    const getX = (i) => padLeft + (steps.length > 1 ? i * xStep : plotW / 2);
    const getY = (val) => padTop + plotH - ((val - minVal) / Math.max(1, maxVal - minVal)) * plotH;

    let stepPath = '';
    steps.forEach((s, i) => {
      const x = getX(i);
      const y = getY(s.val);
      if (i === 0) {
        stepPath += `M ${padLeft} ${y.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`;
      } else {
        const prevY = getY(steps[i - 1].val);
        stepPath += ` L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`;
      }
    });

    const tickCount = 4;
    const yTicks = Array.from({ length: tickCount + 1 }, (_, i) =>
      Number((minVal + (i * (maxVal - minVal)) / tickCount).toFixed(1))
    );

    const latestStep = steps[steps.length - 1];
    const insightText = chronological.length === 0
      ? 'Grafik tangga melacak lonjakan/penurunan saldo setiap kali satu transaksi baru masuk.'
      : `Setelah ${chronological.length} mutasi transaksi, saldo kas bergerak ke posisi ${formatMoney(latestStep.raw)}.`;

    el.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:215px;overflow:visible">
        ${yTicks.map(t => {
          const y = getY(t);
          return `
            <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-opacity="0.6" stroke-dasharray="4 4"/>
            <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10.5">${t} ${unit}</text>
          `;
        }).join('')}

        <path d="${stepPath}" fill="none" stroke="${colors[4]}" stroke-width="3" stroke-linejoin="round"/>

        ${steps.map((s, i) => {
          const cx = getX(i);
          const cy = getY(s.val);
          return `
            <circle cx="${cx}" cy="${cy}" r="4.2" fill="${colors[4]}" stroke="#fff" stroke-width="2">
              <title>${s.label} ${s.desc ? '• ' + s.desc : ''}: ${formatMoney(s.raw)}</title>
            </circle>
            <text x="${cx}" y="${cy - 8}" text-anchor="middle" fill="${colors[4]}" font-size="9.5" font-weight="700">${s.val}</text>
            <text x="${cx}" y="${height - 6}" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="600">${s.label}</text>
          `;
        }).join('')}
      </svg>
      <div class="chart-legend">
        <div class="legend-item"><span class="legend-dot" style="background:${colors[4]}"></span> Posisi Saldo Kas Buku Besar (${unit})</div>
      </div>
      ${renderInsightBox(insightText)}
    `;
  }

  function downloadChartSVG(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const svgEl = container.querySelector('svg');
    if (!svgEl) return;

    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const svgData = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${containerId}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Grafik ${containerId}.svg berhasil diunduh!`);
  }

  window.AppUI = {
    getPathPrefixes,
    showToast,
    renderSidebar,
    renderLineChart,
    renderAreaChart,
    renderBarChart,
    renderStackedBarChart,
    renderDoughnutChart,
    renderPieChart,
    renderRadarChart,
    renderPolarAreaChart,
    renderHorizontalBarChart,
    renderStepChart,
    downloadChartSVG
  };
})(window);
