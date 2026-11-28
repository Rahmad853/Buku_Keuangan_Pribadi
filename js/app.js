/**
 * Laporan Keuangan Pribadi, Smart Adaptive 10 LiveGap Charts & Universal Telegram Bot Sync
 * Mendukung Live Background Sync di semua halaman (Dashboard, Transaksi, Laporan, Telegram)
 */
(function (window) {
  'use strict';

  const { getIcon, hydrateIcons } = window.AppIcons;
  const {
    loadState,
    saveState,
    addActivityLog,
    formatMoney,
    formatCompactIDR,
    formatDateID,
    calculateSummary,
    buildMonthlySeries,
    exportTransactionsCSV,
    processTelegramCommand,
    processTelegramReceiptPhoto
  } = window.AppStore;
  const {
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
  } = window.AppUI;

  // --- PAGE 1: DASHBOARD FULL GRAFIK (ADAPTIVE & AUTO-INSIGHT) ---
  function initDashboardPage() {
    const root = document.getElementById('page-dashboard');
    if (!root) return;

    const paletteSelect = document.getElementById('dashboard-palette');

    function refreshDashboard() {
      const state = loadState();
      const initBal = Number(state.owner.initialBalance) || 0;
      const sum = calculateSummary(state.transactions, initBal);
      const chartData = buildMonthlySeries(state.transactions);
      const palette = paletteSelect ? paletteSelect.value : 'livegap';

      const kpiLine = document.getElementById('kpi-line');
      const kpiArea = document.getElementById('kpi-area');
      const kpiBar = document.getElementById('kpi-bar');
      const kpiStacked = document.getElementById('kpi-stacked');
      const kpiRadar = document.getElementById('kpi-radar');
      const kpiStep = document.getElementById('kpi-step');

      if (kpiLine) kpiLine.textContent = `Surplus: ${formatCompactIDR(sum.laba)}`;
      if (kpiArea) kpiArea.textContent = `Saldo: ${formatCompactIDR(sum.saldo)}`;
      if (kpiBar) {
        const ratio = sum.pengeluaran > 0 ? (sum.pendapatan / sum.pengeluaran).toFixed(2) : '0.0';
        kpiBar.textContent = `Rasio: ${ratio}x`;
      }
      if (kpiStacked) kpiStacked.textContent = `Keluar: ${formatCompactIDR(sum.pengeluaran)}`;
      if (kpiRadar) kpiRadar.textContent = state.transactions.length > 0 ? 'Aktif' : 'Skor: 0/100';
      if (kpiStep) kpiStep.textContent = `${state.transactions.length} Transaksi`;

      renderLineChart('chart-line-dashboard', chartData, palette);
      renderAreaChart('chart-area-dashboard', chartData, palette, initBal);
      renderBarChart('chart-bar-dashboard', chartData, palette);
      renderStackedBarChart('chart-stacked-dashboard', chartData, palette, state.transactions);
      renderDoughnutChart('chart-donut-dashboard', state.transactions, palette);
      renderPieChart('chart-pie-dashboard', state.transactions, palette);
      renderRadarChart('chart-radar-dashboard', palette, state.transactions);
      renderPolarAreaChart('chart-polar-dashboard', state.transactions, palette);
      renderHorizontalBarChart('chart-hbar-dashboard', state.transactions, palette);
      renderStepChart('chart-step-dashboard', state.transactions, initBal, palette);
    }

    if (paletteSelect) {
      paletteSelect.addEventListener('change', () => {
        refreshDashboard();
        showToast(`Palet warna grafik diubah ke ${paletteSelect.options[paletteSelect.selectedIndex].text}`);
      });
    }

    // Quick Input Bar langsung di Dashboard untuk mencoba grafik adaptif secara instan
    const quickForm = document.getElementById('form-dashboard-quick');
    const quickInput = document.getElementById('dashboard-quick-input');
    if (quickForm && quickInput) {
      quickForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = quickInput.value.trim();
        if (!text) return;
        const state = loadState();
        const res = processTelegramCommand(state, text, 'Web Cepat');
        saveState(state);
        quickInput.value = '';
        renderSidebar();
        refreshDashboard();
        if (res.addedTrx) {
          showToast(`Data masuk! 10 Grafik otomatis menyesuaikan & memperbarui hasil analisis.`);
        } else {
          showToast(res.reply.replace(/[*_`]/g, ''));
        }
      });
    }

    document.querySelectorAll('[data-chart-group]').forEach(btn => {
      btn.addEventListener('click', () => {
        const group = btn.getAttribute('data-chart-group');
        document.querySelectorAll('[data-chart-group]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.chart-card').forEach(card => {
          if (group === 'all' || card.getAttribute('data-group') === group) {
            card.style.display = 'flex';
          } else {
            card.style.display = 'none';
          }
        });
      });
    });

    document.querySelectorAll('[data-export-svg]').forEach(btn => {
      btn.addEventListener('click', () => {
        downloadChartSVG(btn.getAttribute('data-export-svg'));
      });
    });

    window.addEventListener('storage', refreshDashboard);
    window.addEventListener('keuanganku:updated', refreshDashboard);
    refreshDashboard();
  }

  // --- PAGE 2: CATATAN TRANSAKSI PRIBADI & DETAIL STRUK TELEGRAM ---
  function initTransaksiPage() {
    const root = document.getElementById('page-transaksi');
    if (!root) return;

    let state = loadState();
    const searchInput = document.getElementById('trx-search');
    const filterType = document.getElementById('trx-filter-type');
    const filterCat = document.getElementById('trx-filter-category');
    const filterSource = document.getElementById('trx-filter-source');
    const tbody = document.getElementById('trx-table-body');

    function updateSummaryAndBudget() {
      const sum = calculateSummary(state.transactions, state.owner.initialBalance);
      const limit = Number(state.owner.monthlyBudgetLimit) || 0;
      const pct = limit > 0 ? Math.min(100, Math.round((sum.pengeluaran / limit) * 100)) : 0;

      const elSaldo = document.getElementById('trx-stat-saldo');
      const elMasuk = document.getElementById('trx-stat-masuk');
      const elKeluar = document.getElementById('trx-stat-keluar');
      const elBudgetText = document.getElementById('trx-budget-text');
      const elBudgetPct = document.getElementById('trx-budget-pct');
      const elBudgetFill = document.getElementById('trx-budget-fill');

      if (elSaldo) elSaldo.textContent = formatMoney(sum.saldo);
      if (elMasuk) elMasuk.textContent = formatMoney(sum.pendapatan);
      if (elKeluar) elKeluar.textContent = formatMoney(sum.pengeluaran);
      if (elBudgetText) {
        elBudgetText.textContent = limit > 0
          ? `${formatMoney(sum.pengeluaran)} / ${formatMoney(limit)}`
          : `${formatMoney(sum.pengeluaran)} (Batas belum diatur)`;
      }
      if (elBudgetPct) elBudgetPct.textContent = `${pct}% Terpakai`;
      if (elBudgetFill) {
        elBudgetFill.style.width = `${pct}%`;
        elBudgetFill.classList.toggle('over', pct >= 85);
      }
    }

    function populateCategories() {
      const cats = Array.from(new Set([
        ...state.accounts.filter(a => a.type !== 'ASSET').map(a => a.name),
        ...state.transactions.map(t => t.category)
      ]));
      const currentVal = filterCat.value;
      filterCat.innerHTML = `<option value="ALL">Semua kategori</option>` +
        cats.map(c => `<option value="${c}">${c}</option>`).join('');
      if (cats.includes(currentVal)) filterCat.value = currentVal;
    }

    function openReceiptViewer(id) {
      const trx = state.transactions.find(x => x.id === id);
      if (!trx || !trx.receipt) return;
      const receiptModal = document.getElementById('modal-receipt-view');
      const receiptContent = document.getElementById('receipt-modal-body');
      if (!receiptModal || !receiptContent) return;

      const items = trx.receipt.items || [{ name: trx.description, price: trx.amount }];
      receiptContent.innerHTML = `
        <div class="receipt-paper">
          <div style="text-align:center;border-bottom:1px dashed var(--border);padding-bottom:10px;margin-bottom:10px">
            <div style="font-weight:800;font-size:14px">${trx.receipt.merchant || 'LAMPIRAN BUKTI TELEGRAM'}</div>
            <div style="color:var(--muted);font-size:11px">${formatDateID(trx.date)} • Ref: ${trx.id}</div>
          </div>
          ${trx.receipt.imageUrl ? `<img src="${trx.receipt.imageUrl}" alt="Lampiran Bukti" style="width:100%;max-height:180px;object-fit:contain;border-radius:10px;margin-bottom:10px;background:#000" />` : ''}
          <div>
            ${items.map(it => `
              <div class="receipt-row">
                <span>${it.name}</span>
                <strong>${formatMoney(it.price)}</strong>
              </div>
            `).join('')}
          </div>
          <div class="receipt-row" style="border-bottom:0;padding-top:10px;font-size:14px;font-weight:800;color:var(--brand)">
            <span>TOTAL TERCATAT</span>
            <span>${formatMoney(trx.amount)}</span>
          </div>
          <div style="margin-top:8px;font-size:11px;color:var(--muted);text-align:center">
            Diproses otomatis oleh Bot Telegram → Buku Besar &amp; 10 Grafik Website
          </div>
        </div>
      `;
      receiptModal.classList.add('open');
    }

    function renderTable() {
      state = loadState();
      updateSummaryAndBudget();
      const q = (searchInput.value || '').toLowerCase().trim();
      const tVal = filterType.value;
      const cVal = filterCat.value;
      const sVal = filterSource ? filterSource.value : 'ALL';

      const filtered = state.transactions.filter(t => {
        const matchQ = !q ||
          t.id.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.wallet || '').toLowerCase().includes(q);
        const matchT = tVal === 'ALL' || t.type === tVal;
        const matchC = cVal === 'ALL' || t.category === cVal;
        const src = t.source || 'Web';
        const matchS = sVal === 'ALL' || (sVal === 'Telegram' ? src.includes('Telegram') : src === sVal);
        return matchQ && matchT && matchC && matchS;
      });

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:32px">Belum ada data transaksi. Kirim chat, foto struk, bukti transfer, PDF, atau CSV ke <strong>Bot Telegram</strong> Anda atau klik <strong>Input Manual</strong>.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered.map(t => {
        const isTg = (t.source || 'Web').includes('Telegram');
        return `
          <tr>
            <td class="mono"><strong>${t.id}</strong></td>
            <td>${formatDateID(t.date)}</td>
            <td><strong>${t.description}</strong></td>
            <td>${t.category}</td>
            <td>${t.wallet || 'Rekening Utama'}</td>
            <td>
              <span class="badge ${isTg ? 'telegram' : 'active'}">
                ${getIcon(isTg ? 'bot' : 'wallet-cards', 12)}
                ${t.source || 'Web'}
              </span>
            </td>
            <td>
              <span class="badge ${t.type === 'INCOME' ? 'income' : 'expense'}">
                ${t.type === 'INCOME' ? '+ Pemasukan' : '- Pengeluaran'}
              </span>
            </td>
            <td class="mono" style="font-weight:700">${formatMoney(t.amount)}</td>
            <td>
              <div style="display:flex;gap:6px">
                ${t.receipt ? `<button class="btn btn-secondary btn-sm" data-view-receipt="${t.id}" type="button" title="Lihat Bukti Lampiran Telegram">🧾 Bukti</button>` : ''}
                <button class="btn btn-secondary btn-sm" data-edit="${t.id}" type="button">${getIcon('edit-3', 13)} Edit</button>
                <button class="btn btn-danger btn-sm" data-delete="${t.id}" type="button">${getIcon('trash-2', 13)}</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('[data-view-receipt]').forEach(btn => {
        btn.addEventListener('click', () => openReceiptViewer(btn.getAttribute('data-view-receipt')));
      });
      tbody.querySelectorAll('[data-edit]').forEach(btn => {
        btn.addEventListener('click', () => openTrxModal(btn.getAttribute('data-edit')));
      });
      tbody.querySelectorAll('[data-delete]').forEach(btn => {
        btn.addEventListener('click', () => deleteTrx(btn.getAttribute('data-delete')));
      });
    }

    const modal = document.getElementById('modal-trx');
    const receiptModal = document.getElementById('modal-receipt-view');
    const form = document.getElementById('form-trx');
    const modalTitle = document.getElementById('modal-trx-title');

    function openTrxModal(editId = null) {
      form.reset();
      document.getElementById('trx-id').value = '';
      document.getElementById('trx-date').value = new Date().toISOString().slice(0, 10);

      if (editId) {
        const trx = state.transactions.find(x => x.id === editId);
        if (!trx) return;
        modalTitle.textContent = `Edit Catatan Transaksi (${trx.id})`;
        document.getElementById('trx-id').value = trx.id;
        document.getElementById('trx-date').value = trx.date.includes('-') ? trx.date : new Date().toISOString().slice(0, 10);
        document.getElementById('trx-desc').value = trx.description;
        document.getElementById('trx-category').value = trx.category;
        document.getElementById('trx-type').value = trx.type;
        document.getElementById('trx-amount').value = trx.amount;
        const walletEl = document.getElementById('trx-wallet');
        if (walletEl && trx.wallet) walletEl.value = trx.wallet;
      } else {
        modalTitle.textContent = 'Tambah Catatan Keuangan Manual';
      }
      modal.classList.add('open');
    }

    function deleteTrx(id) {
      if (!confirm(`Hapus catatan transaksi ${id}?`)) return;
      state.transactions = state.transactions.filter(t => t.id !== id);
      addActivityLog(state, 'DELETE_TRX', `Menghapus transaksi ${id}`);
      saveState(state);
      populateCategories();
      renderTable();
      renderSidebar();
      showToast(`Catatan ${id} berhasil dihapus.`);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('trx-id').value;
      const date = document.getElementById('trx-date').value;
      const description = document.getElementById('trx-desc').value.trim();
      const category = document.getElementById('trx-category').value.trim() || 'Konsumsi & Kebutuhan Harian';
      const walletEl = document.getElementById('trx-wallet');
      const wallet = walletEl ? walletEl.value : 'Rekening Utama';
      const type = document.getElementById('trx-type').value;
      const amount = Number(document.getElementById('trx-amount').value);

      const matchedAcc = state.accounts.find(a => a.name.toLowerCase() === category.toLowerCase());
      const accountCode = matchedAcc ? matchedAcc.code : (type === 'INCOME' ? '401' : '501');

      if (id) {
        const idx = state.transactions.findIndex(t => t.id === id);
        if (idx !== -1) {
          const prev = state.transactions[idx];
          state.transactions[idx] = Object.assign({}, prev, { id, date, description, category, wallet, accountCode, type, amount });
          addActivityLog(state, 'UPDATE_TRX', `${id} diperbarui (${formatMoney(amount)})`);
          showToast(`Catatan ${id} berhasil diperbarui!`);
        }
      } else {
        const nextNum = state.transactions.length + 1;
        const newId = 'TRX-' + String(nextNum).padStart(3, '0');
        state.transactions.unshift({ id: newId, date, description, category, wallet, accountCode, type, amount, source: 'Web' });
        addActivityLog(state, 'CREATE_TRX', `${newId} - ${description} (${formatMoney(amount)})`);
        showToast(`Catatan ${newId} berhasil disimpan!`);
      }

      saveState(state);
      modal.classList.remove('open');
      populateCategories();
      renderTable();
      renderSidebar();
    });

    const btnImport = document.getElementById('btn-import-csv');
    const fileImport = document.getElementById('input-import-csv');
    if (btnImport && fileImport) {
      btnImport.addEventListener('click', () => fileImport.click());
      fileImport.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const lines = String(ev.target.result).split(/\r?\n/).filter(Boolean);
          let count = 0;
          lines.slice(1).forEach(line => {
            const cols = line.split(',');
            if (cols.length >= 3) {
              const newId = 'TRX-' + String(state.transactions.length + 1).padStart(3, '0');
              const isInc = cols.join(' ').toLowerCase().includes('pemasukan') || cols.join(' ').toLowerCase().includes('income');
              const amount = Number(cols[cols.length - 1].replace(/[^0-9]/g, '')) || 0;
              if (amount > 0) {
                state.transactions.unshift({
                  id: newId,
                  date: new Date().toISOString().slice(0, 10),
                  description: cols[2] ? cols[2].replace(/"/g, '') : 'Transaksi Import CSV',
                  category: cols[3] ? cols[3].replace(/"/g, '') : 'Konsumsi & Kebutuhan Harian',
                  wallet: 'Rekening Utama',
                  accountCode: isInc ? '401' : '501',
                  type: isInc ? 'INCOME' : 'EXPENSE',
                  amount,
                  source: 'CSV'
                });
                count++;
              }
            }
          });
          addActivityLog(state, 'IMPORT_CSV', `Mengimpor ${count} transaksi dari ${file.name}`);
          saveState(state);
          populateCategories();
          renderTable();
          renderSidebar();
          showToast(`Berhasil mengimpor ${count} transaksi!`);
        };
        reader.readAsText(file);
      });
    }

    const btnExportCsv = document.getElementById('btn-export-csv');
    if (btnExportCsv) {
      btnExportCsv.addEventListener('click', () => {
        exportTransactionsCSV(state.transactions, 'transaksi-pribadi.csv', (fname) => {
          showToast(`File ${fname} berhasil diunduh!`);
        });
      });
    }

    document.getElementById('btn-add-trx').addEventListener('click', () => openTrxModal());
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.classList.remove('open');
        if (receiptModal) receiptModal.classList.remove('open');
      });
    });

    searchInput.addEventListener('input', renderTable);
    filterType.addEventListener('change', renderTable);
    filterCat.addEventListener('change', renderTable);
    if (filterSource) filterSource.addEventListener('change', renderTable);

    window.addEventListener('storage', renderTable);
    window.addEventListener('keuanganku:updated', renderTable);
    populateCategories();
    renderTable();
  }

  // --- PAGE 3: LAPORAN KEUANGAN & BUKU BESAR 4 KOLOM PRIBADI ---
  function initLaporanPage() {
    const root = document.getElementById('page-laporan');
    if (!root) return;

    function refreshLaporan() {
      const state = loadState();
      const initBal = Number(state.owner.initialBalance) || 0;
      const sum = calculateSummary(state.transactions, initBal);

      document.getElementById('lap-pendapatan').textContent = formatMoney(sum.pendapatan);
      document.getElementById('lap-beban').textContent = formatMoney(sum.pengeluaran);
      document.getElementById('lap-laba').textContent = formatMoney(sum.laba);

      const labaRugiBody = document.getElementById('table-laba-rugi');
      if (labaRugiBody) {
        const groupedInc = {};
        const groupedExp = {};
        state.transactions.forEach(t => {
          if (t.type === 'INCOME') groupedInc[t.category] = (groupedInc[t.category] || 0) + Number(t.amount);
          else groupedExp[t.category] = (groupedExp[t.category] || 0) + Number(t.amount);
        });

        const incRows = Object.entries(groupedInc).map(([cat, val]) => `
          <tr><td>Pemasukan — ${cat}</td><td class="text-right mono">${formatMoney(val)}</td></tr>
        `).join('') || `<tr><td colspan="2" style="color:var(--muted)">Belum ada catatan pemasukan</td></tr>`;

        const expRows = Object.entries(groupedExp).map(([cat, val]) => `
          <tr><td>Pengeluaran — ${cat}</td><td class="text-right mono">(${formatMoney(val)})</td></tr>
        `).join('') || `<tr><td colspan="2" style="color:var(--muted)">Belum ada catatan pengeluaran</td></tr>`;

        labaRugiBody.innerHTML = `
          <tr><th colspan="2">1. PEMASUKAN PRIBADI</th></tr>
          ${incRows}
          <tr style="font-weight:700;background:var(--soft)"><td>Total Pemasukan</td><td class="text-right mono">${formatMoney(sum.pendapatan)}</td></tr>
          <tr><th colspan="2">2. PENGELUARAN &amp; BEBAN HIDUP</th></tr>
          ${expRows}
          <tr style="font-weight:700;background:var(--danger-bg)"><td>Total Pengeluaran</td><td class="text-right mono">(${formatMoney(sum.pengeluaran)})</td></tr>
          <tr style="font-weight:800;font-size:15px;background:var(--success-bg)">
            <td>SURPLUS / TABUNGAN BERSIH PERIODE INI</td>
            <td class="text-right mono" style="color:var(--success)">${formatMoney(sum.laba)}</td>
          </tr>
        `;
      }

      const jurnalBody = document.getElementById('table-jurnal-umum');
      if (jurnalBody) {
        if (state.transactions.length === 0) {
          jurnalBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:24px">Belum ada jurnal transaksi tercatat.</td></tr>`;
        } else {
          jurnalBody.innerHTML = state.transactions.map(t => {
            const isInc = t.type === 'INCOME';
            const debitAcc = isInc ? '101 - Kas & Rekening Pribadi' : `${t.accountCode || '501'} - ${t.category}`;
            const creditAcc = isInc ? `${t.accountCode || '401'} - ${t.category}` : '101 - Kas & Rekening Pribadi';
            return `
              <tr>
                <td>${formatDateID(t.date)}</td>
                <td class="mono"><strong>${t.id}</strong></td>
                <td>
                  <div><strong>[D]</strong> ${debitAcc}</div>
                  <div style="padding-left:18px;color:var(--muted)"><strong>[K]</strong> ${creditAcc}</div>
                  <div style="font-size:11.5px;color:var(--muted);margin-top:2px">Ket: ${t.description} (${t.source || 'Web'})</div>
                </td>
                <td class="text-right mono" style="vertical-align:top;font-weight:600">${formatMoney(t.amount)}</td>
                <td class="text-right mono" style="vertical-align:bottom;font-weight:600">${formatMoney(t.amount)}</td>
              </tr>
            `;
          }).join('');
        }
      }

      const ledgerFilter = document.getElementById('ledger-account-filter');
      const ledgerBody = document.getElementById('table-buku-besar');

      function renderLedger() {
        if (!ledgerBody) return;
        const selectedAcc = ledgerFilter ? ledgerFilter.value : '101';
        let runningBalance = selectedAcc === '101' ? initBal : 0;
        const rows = [];

        if (selectedAcc === '101' && initBal > 0) {
          rows.push(`
            <tr style="background:var(--card-alt)">
              <td>Awal</td>
              <td class="mono">SALDO-AWAL</td>
              <td>Saldo Kas Awal Pribadi</td>
              <td class="text-right">-</td>
              <td class="text-right">-</td>
              <td class="text-right mono" style="font-weight:700">${formatMoney(runningBalance)}</td>
              <td class="text-right">-</td>
            </tr>
          `);
        }

        const chronological = [...state.transactions].reverse();
        chronological.forEach(t => {
          const isInc = t.type === 'INCOME';
          if (selectedAcc === '101') {
            const debit = isInc ? Number(t.amount) : 0;
            const kredit = !isInc ? Number(t.amount) : 0;
            runningBalance += (debit - kredit);
            rows.push(`
              <tr>
                <td>${formatDateID(t.date)}</td>
                <td class="mono">${t.id}</td>
                <td>${t.description} (${t.category})</td>
                <td class="text-right mono">${debit ? formatMoney(debit) : '-'}</td>
                <td class="text-right mono">${kredit ? formatMoney(kredit) : '-'}</td>
                <td class="text-right mono" style="font-weight:700">${runningBalance >= 0 ? formatMoney(runningBalance) : '-'}</td>
                <td class="text-right mono">${runningBalance < 0 ? formatMoney(Math.abs(runningBalance)) : '-'}</td>
              </tr>
            `);
          } else if ((t.accountCode || (isInc ? '401' : '501')) === selectedAcc) {
            const debit = !isInc ? Number(t.amount) : 0;
            const kredit = isInc ? Number(t.amount) : 0;
            runningBalance += isInc ? kredit : debit;
            rows.push(`
              <tr>
                <td>${formatDateID(t.date)}</td>
                <td class="mono">${t.id}</td>
                <td>${t.description}</td>
                <td class="text-right mono">${debit ? formatMoney(debit) : '-'}</td>
                <td class="text-right mono">${kredit ? formatMoney(kredit) : '-'}</td>
                <td class="text-right mono" style="font-weight:700">${!isInc ? formatMoney(runningBalance) : '-'}</td>
                <td class="text-right mono" style="font-weight:700">${isInc ? formatMoney(runningBalance) : '-'}</td>
              </tr>
            `);
          }
        });

        ledgerBody.innerHTML = rows.length
          ? rows.join('')
          : `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px">Belum ada mutasi pada pos akun ini.</td></tr>`;
      }

      if (ledgerFilter && !ledgerFilter.options.length) {
        ledgerFilter.innerHTML = state.accounts.map(a => `<option value="${a.code}">${a.code} — ${a.name}</option>`).join('');
        ledgerFilter.addEventListener('change', renderLedger);
      }
      renderLedger();

      const cashflowBody = document.getElementById('table-arus-kas');
      if (cashflowBody) {
        cashflowBody.innerHTML = `
          <tr><td>Saldo Kas Awal</td><td class="text-right mono">${formatMoney(initBal)}</td></tr>
          <tr><td>Total Kas Masuk</td><td class="text-right mono" style="color:var(--success)">+${formatMoney(sum.pendapatan)}</td></tr>
          <tr><td>Total Kas Keluar</td><td class="text-right mono" style="color:var(--danger)">-${formatMoney(sum.pengeluaran)}</td></tr>
          <tr style="font-weight:700;background:var(--soft)"><td>Surplus / Tabungan Kas Bersih</td><td class="text-right mono">${formatMoney(sum.laba)}</td></tr>
          <tr style="font-weight:800;font-size:15px;background:var(--success-bg)"><td>SALDO AKHIR KAS PRIBADI</td><td class="text-right mono">${formatMoney(sum.saldo)}</td></tr>
        `;
      }
    }

    document.querySelectorAll('[data-tab-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab-target');
        document.querySelectorAll('[data-tab-target]').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(target).classList.add('active');
      });
    });

    document.getElementById('btn-export-pdf').addEventListener('click', () => {
      window.print();
    });

    document.getElementById('btn-export-excel').addEventListener('click', () => {
      const state = loadState();
      exportTransactionsCSV(state.transactions, 'laporan-keuangan-pribadi.csv', (fname) => {
        showToast(`File ${fname} berhasil diunduh!`);
      });
    });

    window.addEventListener('storage', refreshLaporan);
    window.addEventListener('keuanganku:updated', refreshLaporan);
    refreshLaporan();
  }

  // --- GLOBAL BACKGROUND TELEGRAM SYNC (BERJALAN DI SEMUA HALAMAN) ---
  async function pollTelegramUpdatesGlobal(silent = true) {
    const state = loadState();
    const token = state.telegram && state.telegram.botToken;
    if (!token) return 0;

    try {
      const offset = (state.telegram.lastUpdateId || 0) + 1;
      const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&limit=20`);
      const data = await res.json();
      if (!data.ok) return 0;

      const updates = data.result || [];
      let addedCount = 0;

      for (const upd of updates) {
        state.telegram.lastUpdateId = upd.update_id;
        const msg = upd.message || upd.edited_message;
        if (!msg) continue;

        if (!state.telegram.chatId && msg.chat && msg.chat.id) {
          state.telegram.chatId = String(msg.chat.id);
        }

        const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        state.telegram.chatHistory = state.telegram.chatHistory || [];

        const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;
        const hasDoc = Boolean(msg.document);
        const hasVoice = Boolean(msg.voice || msg.audio);
        let parsedResult = null;

        if (hasPhoto || hasDoc || hasVoice) {
          let fileId = null;
          let fileName = 'Lampiran Telegram';
          if (hasPhoto) {
            fileId = msg.photo[msg.photo.length - 1].file_id;
            fileName = 'Foto Struk / Bukti Transfer';
          } else if (hasDoc) {
            fileId = msg.document.file_id;
            fileName = msg.document.file_name || 'Dokumen Keuangan';
          } else if (hasVoice) {
            fileName = 'Catatan Suara Telegram';
          }

          let fileUrl = null;
          if (fileId) {
            try {
              const fRes = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${fileId}`);
              const fData = await fRes.json();
              if (fData.ok && fData.result && fData.result.file_path) {
                fileUrl = `https://api.telegram.org/file/bot${token}/${fData.result.file_path}`;
              }
            } catch (e) {}
          }

          const caption = msg.caption || fileName;
          state.telegram.chatHistory.push({
            sender: 'user',
            text: `📎 ${caption}`,
            time: now,
            photoMeta: { title: fileName, imageUrl: hasPhoto ? fileUrl : null }
          });

          parsedResult = processTelegramReceiptPhoto(state, {
            fileName,
            caption,
            imageUrl: hasPhoto ? fileUrl : null
          });
          state.telegram.chatHistory.push({ sender: 'bot', text: parsedResult.reply, time: now });
          if (parsedResult.addedTrx) addedCount++;
        } else if (msg.text) {
          state.telegram.chatHistory.push({ sender: 'user', text: msg.text, time: now });
          parsedResult = processTelegramCommand(state, msg.text, 'Telegram');
          state.telegram.chatHistory.push({ sender: 'bot', text: parsedResult.reply, time: now });
          if (parsedResult.addedTrx) addedCount++;
        }

        if (parsedResult && msg.chat && msg.chat.id) {
          fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: msg.chat.id,
              text: parsedResult.reply,
              parse_mode: 'Markdown'
            })
          }).catch(() => {});
        }
      }

      if (updates.length > 0) {
        if (state.telegram.chatHistory.length > 50) {
          state.telegram.chatHistory = state.telegram.chatHistory.slice(-50);
        }
        saveState(state);
        renderSidebar();
        window.dispatchEvent(new CustomEvent('keuanganku:updated'));
        if (addedCount > 0) {
          showToast(`Bot Telegram memperbarui laporan & grafik (${addedCount} catatan baru)!`);
        }
      } else if (!silent) {
        showToast('Belum ada pesan atau lampiran baru di Bot Telegram Anda.');
      }
      return addedCount;
    } catch (e) {
      if (!silent) showToast('Tidak dapat menghubungi server Telegram.', 'danger');
      return 0;
    }
  }

  // --- PAGE 4: INTEGRASI BOT TELEGRAM UNIVERSAL (TEKS, MULTI-BARIS, STRUK, PDF, CSV) ---
  function initTelegramPage() {
    const root = document.getElementById('page-telegram');
    if (!root) return;

    let state = loadState();
    const tokenInput = document.getElementById('tg-bot-token');
    const chatIdInput = document.getElementById('tg-chat-id');
    const statusBadge = document.getElementById('tg-status-badge');
    const chatMessagesEl = document.getElementById('tg-chat-messages');
    const simForm = document.getElementById('form-tg-simulator');
    const simInput = document.getElementById('tg-sim-input');
    const photoInput = document.getElementById('tg-photo-input');

    if (tokenInput) tokenInput.value = state.telegram.botToken || '';
    if (chatIdInput) chatIdInput.value = state.telegram.chatId || '';

    function updateStatusUI() {
      state = loadState();
      const hasToken = Boolean(state.telegram.botToken);
      if (statusBadge) {
        statusBadge.className = `badge ${hasToken ? 'income' : 'telegram'}`;
        statusBadge.textContent = hasToken
          ? `Auto-Sync Aktif: @${state.telegram.botUsername || 'TelegramBot'}`
          : 'Universal Bot Aktif (Teks, Struk, PDF, CSV)';
      }
    }

    function renderChatHistory() {
      if (!chatMessagesEl) return;
      state = loadState();
      const history = state.telegram.chatHistory || [];
      chatMessagesEl.innerHTML = history.map(msg => {
        const formattedText = String(msg.text || '')
          .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
          .replace(/`([^`]+)`/g, '<code style="background:rgba(255,255,255,0.12);padding:2px 5px;border-radius:4px">$1</code>')
          .replace(/\n/g, '<br/>');

        const photoBlock = msg.photoMeta
          ? `
            <div class="tg-photo-card">
              ${msg.photoMeta.imageUrl ? `<img class="tg-photo-thumb" src="${msg.photoMeta.imageUrl}" alt="Lampiran" />` : ''}
              <div style="font-weight:700;color:#a7f3d0">📎 Lampiran: ${msg.photoMeta.title}</div>
              <div style="color:#cbd5e1;font-size:11px">Diproses otomatis ke Laporan &amp; 10 Grafik</div>
            </div>
          `
          : '';

        return `
          <div class="tg-bubble ${msg.sender === 'user' ? 'user' : 'bot'}">
            ${photoBlock}
            <div>${formattedText}</div>
            <small>${msg.time || 'Baru saja'}</small>
          </div>
        `;
      }).join('');
      chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    }

    function appendChat(sender, text, photoMeta = null) {
      state = loadState();
      const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      state.telegram.chatHistory = state.telegram.chatHistory || [];
      state.telegram.chatHistory.push({ sender, text, time: now, photoMeta });
      if (state.telegram.chatHistory.length > 50) state.telegram.chatHistory.shift();
      saveState(state);
      renderChatHistory();
    }

    // Unggah Lampiran Apa Saja (Foto Struk, Bukti Transfer, PDF Invoice, atau File CSV!)
    if (photoInput) {
      photoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const caption = simInput ? simInput.value.trim() : '';
        if (simInput) simInput.value = '';

        // Jika file CSV dikirim lewat chat bot, otomatis impor baris-barisnya!
        if (file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.txt')) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            appendChat('user', caption || `Mengirim dokumen: ${file.name}`, { title: file.name });
            state = loadState();
            const res = processTelegramCommand(state, String(ev.target.result), 'Telegram CSV');
            saveState(state);
            renderSidebar();
            window.dispatchEvent(new CustomEvent('keuanganku:updated'));
            setTimeout(() => {
              appendChat('bot', res.reply);
              showToast(`File "${file.name}" berhasil dicatat ke laporan & grafik!`);
            }, 220);
          };
          reader.readAsText(file);
          photoInput.value = '';
          return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => {
          const isImg = file.type.startsWith('image/');
          const dataUrl = isImg ? ev.target.result : null;
          appendChat('user', caption || `Lampiran: ${file.name}`, {
            title: file.name,
            imageUrl: dataUrl
          });

          state = loadState();
          const res = processTelegramReceiptPhoto(state, {
            fileName: file.name,
            caption: caption || file.name,
            imageUrl: dataUrl
          });
          saveState(state);
          renderSidebar();
          window.dispatchEvent(new CustomEvent('keuanganku:updated'));
          setTimeout(() => {
            appendChat('bot', res.reply);
            showToast(`Lampiran "${file.name}" berhasil diproses ke laporan & grafik!`);
          }, 250);
        };
        reader.readAsDataURL(file);
        photoInput.value = '';
      });
    }

    if (simForm) {
      simForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cmd = simInput.value.trim();
        if (!cmd) return;
        simInput.value = '';
        appendChat('user', cmd);

        state = loadState();
        const result = processTelegramCommand(state, cmd, 'Telegram');
        saveState(state);
        renderSidebar();
        window.dispatchEvent(new CustomEvent('keuanganku:updated'));
        setTimeout(() => {
          appendChat('bot', result.reply);
          if (result.addedTrx) {
            showToast(`Laporan & 10 Grafik diperbarui otomatis!`);
          }
        }, 180);
      });
    }

    document.querySelectorAll('[data-tg-cmd]').forEach(chip => {
      chip.addEventListener('click', () => {
        const cmd = chip.getAttribute('data-tg-cmd');
        if (simInput) {
          simInput.value = cmd;
          simForm.dispatchEvent(new Event('submit'));
        }
      });
    });

    const configForm = document.getElementById('form-tg-config');
    if (configForm) {
      configForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        state = loadState();
        const token = tokenInput.value.trim();
        const chatId = chatIdInput.value.trim();
        state.telegram.botToken = token;
        state.telegram.chatId = chatId;

        if (!token) {
          state.telegram.connected = false;
          saveState(state);
          updateStatusUI();
          renderSidebar();
          showToast('Token dikosongkan.');
          return;
        }

        try {
          showToast('Menghubungi api.telegram.org/getMe...');
          const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
          const data = await res.json();
          if (data && data.ok && data.result) {
            state.telegram.connected = true;
            state.telegram.botUsername = data.result.username || data.result.first_name;
            saveState(state);
            updateStatusUI();
            renderSidebar();
            appendChat('bot', `🎉 *Terhubung ke @${state.telegram.botUsername}!* Kirim chat bebas, daftar catatan multi-baris, foto struk, bukti transfer, PDF, atau CSV dari Telegram Anda — semua laporan & 10 grafik di website akan otomatis ter-update!`);
            showToast(`Terhubung ke @${state.telegram.botUsername}! Auto-Sync aktif.`);
          } else {
            showToast('Token Bot Telegram tidak valid.', 'danger');
          }
        } catch (err) {
          saveState(state);
          updateStatusUI();
          renderSidebar();
          showToast('Token disimpan.', 'danger');
        }
      });
    }

    const btnSyncNow = document.getElementById('btn-tg-sync');
    if (btnSyncNow) {
      btnSyncNow.addEventListener('click', async () => {
        await pollTelegramUpdatesGlobal(false);
        renderChatHistory();
      });
    }

    const btnSendReport = document.getElementById('btn-tg-send-report');
    if (btnSendReport) {
      btnSendReport.addEventListener('click', async () => {
        state = loadState();
        const parsed = processTelegramCommand(state, '/laporan', 'Telegram');
        appendChat('user', '/laporan');
        appendChat('bot', parsed.reply);

        const token = state.telegram.botToken;
        const chatId = state.telegram.chatId;
        if (token && chatId) {
          try {
            await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: chatId,
                text: parsed.reply,
                parse_mode: 'Markdown'
              })
            });
            showToast('Ringkasan laporan berhasil dikirim ke chat Telegram Anda!');
          } catch (e) {
            showToast('Tampil di chat box.', 'danger');
          }
        } else {
          showToast('Ringkasan laporan ditampilkan di chat bot!');
        }
      });
    }

    window.addEventListener('keuanganku:updated', () => {
      updateStatusUI();
      renderChatHistory();
    });
    updateStatusUI();
    renderChatHistory();
  }

  // --- PAGE 5: PROFIL & PENGATURAN PRIBADI ---
  function initProfilePage() {
    const form = document.getElementById('form-profile');
    if (!form) return;

    const state = loadState();
    const o = state.owner;

    document.getElementById('prof-name').value = o.name || '';
    document.getElementById('prof-email').value = o.email || '';
    document.getElementById('prof-book').value = o.bookName || 'Buku Keuangan Pribadi';
    document.getElementById('prof-budget').value = o.monthlyBudgetLimit || 0;
    document.getElementById('prof-savings').value = o.monthlySavingsTarget || 0;
    document.getElementById('prof-bio').value = o.bio || '';

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      state.owner.name = document.getElementById('prof-name').value.trim() || 'Pemilik Buku';
      state.owner.email = document.getElementById('prof-email').value.trim();
      state.owner.bookName = document.getElementById('prof-book').value.trim() || 'Buku Keuangan Pribadi';
      state.owner.monthlyBudgetLimit = Number(document.getElementById('prof-budget').value) || 0;
      state.owner.monthlySavingsTarget = Number(document.getElementById('prof-savings').value) || 0;
      state.owner.bio = document.getElementById('prof-bio').value.trim();

      addActivityLog(state, 'UPDATE_SETTINGS', 'Memperbarui preferensi buku pribadi');
      saveState(state);
      renderSidebar();
      showToast('Pengaturan buku keuangan pribadi berhasil disimpan!');
    });

    const btnBackup = document.getElementById('btn-backup-json');
    if (btnBackup) {
      btnBackup.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'backup-keuangan-pribadi.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('File backup JSON berhasil diunduh!');
      });
    }
  }

  // --- PAGE 6: LOGIN & SETUP BUKU PRIBADI ---
  function initAuthPages() {
    const { pagePrefix } = getPathPrefixes();

    const loginForm = document.getElementById('form-login');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        const state = loadState();
        if (email) state.owner.email = email;
        saveState(state);
        window.location.href = `${pagePrefix}dashboard.html`;
      });
    }

    const registerForm = document.getElementById('form-register');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('reg-name').value.trim() || 'Pemilik Buku';
        const email = document.getElementById('reg-email').value.trim() || '';
        const bookEl = document.getElementById('reg-book');
        const bookName = bookEl ? bookEl.value.trim() : 'Buku Keuangan Pribadi';

        const state = loadState();
        state.owner.name = name;
        state.owner.email = email;
        state.owner.bookName = bookName || 'Buku Keuangan Pribadi';
        saveState(state);
        window.location.href = `${pagePrefix}dashboard.html`;
      });
    }
  }

  // --- BOOTSTRAP & GLOBAL BACKGROUND SYNC ---
  document.addEventListener('DOMContentLoaded', () => {
    renderSidebar();
    hydrateIcons();
    initDashboardPage();
    initTransaksiPage();
    initLaporanPage();
    initTelegramPage();
    initProfilePage();
    initAuthPages();

    // Jalankan background auto-polling Telegram di SEMUA halaman setiap 4 detik
    setInterval(() => {
      pollTelegramUpdatesGlobal(true);
    }, 4000);
  });
})(window);
