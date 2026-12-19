const STORAGE_KEY = 'malesh_civil_full_v8';

function getDefaultState() {
  return {
    sites: [
      { id: 1, label: 'Site 1', name: '', client: '', receivedCash: 0, receivedGpay: 0, spent: 0 },
      { id: 2, label: 'Site 2', name: '', client: '', receivedCash: 0, receivedGpay: 0, spent: 0 },
      { id: 3, label: 'Site 3', name: '', client: '', receivedCash: 0, receivedGpay: 0, spent: 0 },
      { id: 4, label: 'Site 4', name: '', client: '', receivedCash: 0, receivedGpay: 0, spent: 0 }
    ],
    clientPayments: [],
    workers: [],
    attendance: {},
    payouts: [],
    suppliers: [],
    supervisors: []
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.sites) || parsed.sites.length === 0) {
      return getDefaultState();
    }
    return {
      ...getDefaultState(),
      ...parsed,
      sites: parsed.sites,
      clientPayments: Array.isArray(parsed.clientPayments) ? parsed.clientPayments : [],
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      payouts: Array.isArray(parsed.payouts) ? parsed.payouts : [],
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
      supervisors: Array.isArray(parsed.supervisors)
        ? parsed.supervisors.map(v => ({
            id: v.id || Date.now() + Math.random(),
            name: v.name || '',
            phone: v.phone || '',
            siteId: Number(v.siteId || 1),
            payments: Array.isArray(v.payments) ? v.payments : []
          }))
        : []
    };
  } catch {
    return getDefaultState();
  }
}

let appData = loadState();
let activeFilter = 'all';
let selectedMode = 'Cash';

const attDateInput = document.getElementById('attDate');
if (attDateInput) attDateInput.value = new Date().toISOString().slice(0, 10);

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (e) {
    console.warn('Storage quota warning:', e);
  }
}

function fmtINR(n) {
  const val = Number(n || 0);
  return val === 0 ? '—' : '₹ ' + val.toLocaleString('en-IN');
}

function fmtZeroINR(n) {
  return '₹ ' + Number(n || 0).toLocaleString('en-IN');
}

function siteLabelText(s) {
  return s.name ? `${s.label} — ${s.name}` : s.label;
}

function addSiteExpense(siteId, amount) {
  const site = appData.sites.find(s => Number(s.id) === Number(siteId));
  if (site && Number(amount) !== 0) {
    site.spent = Math.max(0, Number(site.spent || 0) + Number(amount));
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function switchTab(tab) {
  const topBtns = document.getElementById('sitesTopBtns');
  if (topBtns) {
    topBtns.style.display = tab === 'sites' ? 'flex' : 'none';
  }

  ['sites', 'labour', 'suppliers', 'reports'].forEach(t => {
    const sec = document.getElementById('tab-' + t);
    if (sec) sec.style.display = (t === tab) ? 'block' : 'none';
  });
  document.querySelectorAll('.nav-btn, .side-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  if (tab === 'sites') renderSites();
  if (tab === 'labour') { syncSiteDropdowns(); renderLabour(); }
  if (tab === 'suppliers') { syncSiteDropdowns(); renderSuppliers(); renderSupervisors(); }
  if (tab === 'reports') renderReports();
}

function syncSiteDropdowns() {
  const opts = appData.sites.map(s => `<option value="${s.id}">${siteLabelText(s)}</option>`).join('');
  const wSel = document.getElementById('workerSiteSelect');
  const fSel = document.getElementById('attSiteFilter');
  const sSel = document.getElementById('supSiteSelect');
  const svSel = document.getElementById('supVisSiteSelect');
  const prevF = fSel ? fSel.value : 'all';

  if (wSel) wSel.innerHTML = opts;
  if (sSel) sSel.innerHTML = opts;
  if (svSel) svSel.innerHTML = opts;
  if (fSel) {
    fSel.innerHTML = `<option value="all">All Sites</option>` + opts;
    fSel.value = prevF || 'all';
  }
}

function setFilter(f, el) {
  activeFilter = f;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');
  renderSites();
}

function addNewSite() {
  const nextId = appData.sites.length + 1;
  appData.sites.push({
    id: nextId,
    label: 'Site ' + nextId,
    name: '',
    client: '',
    receivedCash: 0,
    receivedGpay: 0,
    spent: 0
  });
  persist();
  renderSites();
  syncSiteDropdowns();
}

function renderSites() {
  const q = (document.getElementById('siteSearch')?.value || '').toLowerCase();
  const grid = document.getElementById('sitesGrid');
  if (!grid) return;

  const list = appData.sites.filter(s => {
    const hit = (s.label || '').toLowerCase().includes(q) ||
                (s.name || '').toLowerCase().includes(q) ||
                (s.client || '').toLowerCase().includes(q);
    if (!hit) return false;
    if (activeFilter === 'cash') return (s.receivedCash || 0) > 0;
    if (activeFilter === 'gpay') return (s.receivedGpay || 0) > 0;
    return true;
  });

  grid.innerHTML = list.map(site => {
    const cash = Number(site.receivedCash || 0);
    const gpay = Number(site.receivedGpay || 0);
    const spent = Number(site.spent || 0);
    const rec = cash + gpay;
    const bal = rec - spent;

    return `
      <article class="site-card">
<div class="site-band" onclick="openEditModal(${site.id})">
          <div class="site-band-top">
            <span class="site-slot">${site.label}</span>
            <span class="site-status">${site.name ? 'Active' : 'Empty'}</span>
          </div>
          <div class="site-title-row">
            <div class="site-title">${escapeHtml(site.name || site.label)}</div>
                     </div>
          <div class="site-client">${site.client ? 'Client: ' + escapeHtml(site.client) : 'Client: —'}</div>
        </div>
             <div class="site-body">
          <div class="stats-row">
            <div class="received-stat" ondblclick="openReceivedHistoryModal(${site.id})" ontouchend="handleReceivedTap(${site.id}, event)">
              <div class="stat-lbl">Received</div>
              <div class="stat-val">${fmtINR(rec)}</div>
            </div>
            <div><div class="stat-lbl">Spent</div><div class="stat-val">${fmtINR(spent)}</div></div>
            <div><div class="stat-lbl">Balance</div><div class="stat-val">${fmtINR(bal)}</div></div>
          </div>
          <div class="mode-row">
            <div class="cash-box">Cash: ${fmtINR(cash)}</div>
            <div class="gpay-box">GPay: ${fmtINR(gpay)}</div>
          </div>
          <div class="card-btns">
            <button class="btn-outline" onclick="openEditModal(${site.id})">${site.name ? 'Edit Site' : '+ Site Name'}</button>
            <button class="btn-outline" onclick="openReceivedHistoryModal(${site.id})">History</button>
            ${(!site.name && !site.client && rec === 0 && spent === 0)
              ? `<button class="btn-outline" onclick="deleteEmptySite(${site.id})">Delete</button>`
              : ''}
            <button class="btn-card-pay" onclick="openPaymentModal(${site.id})">+ Receive ₹</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function openEditModal(id) {
  const site = appData.sites.find(s => s.id === id);
  if (!site) return;
  document.getElementById('editModalHeading').textContent = site.label + ' — Details';
  document.getElementById('editSiteId').value = site.id;
  document.getElementById('editSiteName').value = site.name || '';
  document.getElementById('editClientName').value = site.client || '';
  document.getElementById('editSiteModal').classList.add('open');
}

function closeEditModal() {
  document.getElementById('editSiteModal').classList.remove('open');
}

function editSiteReceived(siteId) {
  const site = appData.sites.find(s => Number(s.id) === Number(siteId));
  if (!site) return;

  const currentCash = Number(site.receivedCash || 0);
  const currentGpay = Number(site.receivedGpay || 0);

  const cashInput = prompt(`Enter Cash received for ${siteLabelText(site)} (0 allowed):`, currentCash);
  if (cashInput === null) return;
  const nextCash = Number(cashInput);
  if (Number.isNaN(nextCash) || nextCash < 0) {
    alert('Enter 0 or a valid positive Cash amount.');
    return;
  }

  const gpayInput = prompt(`Enter GPay / Online received for ${siteLabelText(site)} (0 allowed):`, currentGpay);
  if (gpayInput === null) return;
  const nextGpay = Number(gpayInput);
  if (Number.isNaN(nextGpay) || nextGpay < 0) {
    alert('Enter 0 or a valid positive GPay / Online amount.');
    return;
  }

  const diff = (nextCash + nextGpay) - (currentCash + currentGpay);
  site.receivedCash = nextCash;
  site.receivedGpay = nextGpay;

  if (diff !== 0) {
    appData.clientPayments.push({
      date: new Date().toISOString().slice(0, 10),
      siteId: site.id,
      label: site.label,
      siteName: site.name,
      client: site.client,
      amount: diff,
      mode: nextGpay !== currentGpay ? 'GPay' : 'Cash',
      note: 'Adjusted via Edit Received'
    });
  }

  persist();
  renderSites();
  if (document.getElementById('tab-reports')?.style.display === 'block') {
    renderReports();
  }
}
function saveSiteEdit() {
  const id = Number(document.getElementById('editSiteId').value);
  const site = appData.sites.find(s => s.id === id);
  if (site) {
    site.name = document.getElementById('editSiteName').value.trim();
    site.client = document.getElementById('editClientName').value.trim();
    persist();
    renderSites();
    syncSiteDropdowns();
    closeEditModal();
  }
}

function openPaymentModal(siteId) {
  const sel = document.getElementById('paySiteSelect');
  sel.innerHTML = appData.sites.map(s =>
    `<option value="${s.id}" ${s.id === siteId ? 'selected' : ''}>${siteLabelText(s)}</option>`
  ).join('');
  document.getElementById('payAmount').value = '';
  document.getElementById('payNote').value = '';
  const payDateEl = document.getElementById('payDate');
  if (payDateEl) payDateEl.value = new Date().toISOString().slice(0, 10);
  selectPayMode('Cash');
  document.getElementById('paymentModal').classList.add('open');
}

function closePaymentModal() {
  document.getElementById('paymentModal').classList.remove('open');
}

function selectPayMode(m) {
  selectedMode = m;
  document.getElementById('optCash').className = 'mode-opt' + (m === 'Cash' ? ' selected' : '');
  document.getElementById('optGpay').className = 'mode-opt' + (m === 'GPay' ? ' selected' : '');
}

function saveClientPayment() {
  const siteId = Number(document.getElementById('paySiteSelect').value);
  const amount = Number(document.getElementById('payAmount').value);
  const note = document.getElementById('payNote').value.trim();
  const payDate = document.getElementById('payDate')?.value || new Date().toISOString().slice(0, 10);
  if (!amount || amount <= 0) {
    alert('Enter a valid amount.');
    return;
  }
  const site = appData.sites.find(s => Number(s.id) === siteId);
  if (!site) return;

  ensurePaymentEntriesHaveIds();
  appData.clientPayments.push({
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: payDate,
    siteId,
    label: site.label,
    siteName: site.name,
    client: site.client,
    amount,
    mode: selectedMode,
    note
  });
  recalculateSiteReceived(siteId);
  persist();
  renderSites();
  closePaymentModal();
}

let lastReceivedTap = { siteId: null, time: 0 };
let historyEditMode = false;
let historyDraftPayments = null;
let selectedHistoryEntryId = null;

function handleReceivedTap(siteId, event) {
  const now = Date.now();
  if (lastReceivedTap.siteId === siteId && now - lastReceivedTap.time < 350) {
    if (event) event.preventDefault();
    lastReceivedTap = { siteId: null, time: 0 };
    openReceivedHistoryModal(siteId);
    return;
  }
  lastReceivedTap = { siteId, time: now };
}

function ensurePaymentEntriesHaveIds() {
  if (!Array.isArray(appData.clientPayments)) appData.clientPayments = [];
  const today = new Date().toISOString().slice(0, 10);
  appData.clientPayments.forEach((p, idx) => {
    if (!p.id) p.id = `pay_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    if (!p.date) p.date = today;
  });
}

function recalculateSiteReceived(siteId) {
  ensurePaymentEntriesHaveIds();
  const idNum = Number(siteId);
  const site = appData.sites.find(s => Number(s.id) === idNum);
  if (!site) return;

  const entries = appData.clientPayments.filter(p => Number(p.siteId) === idNum);
  let cash = 0;
  let gpay = 0;
  entries.forEach(p => {
    const amt = Number(p.amount || 0);
    if (String(p.mode).toLowerCase() === 'gpay') gpay += amt;
    else cash += amt;
  });

  site.receivedCash = cash;
  site.receivedGpay = gpay;
  site.received = cash + gpay;
}

function openReceivedHistoryModal(siteId) {
  ensurePaymentEntriesHaveIds();
  const idNum = Number(siteId);
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const today = now.toISOString().slice(0, 10);

  historyEditMode = false;
  selectedHistoryEntryId = null;
  historyDraftPayments = JSON.parse(JSON.stringify(appData.clientPayments));

  document.getElementById('histSiteId').value = String(idNum);
  document.getElementById('histFromDate').value = monthStart;
  document.getElementById('histToDate').value = today;
  document.getElementById('histEditToggleBtn').textContent = 'Edit';
  document.getElementById('receivedEditorBox').style.display = 'none';

  const site = appData.sites.find(s => Number(s.id) === idNum);
  document.getElementById('receivedHistoryTitle').textContent =
    `Received History — ${site?.name || `Site ${idNum}`}`;

  renderReceivedHistoryList();
  document.getElementById('receivedHistoryModal').classList.add('open');
}

function closeReceivedHistoryModal() {
  historyDraftPayments = null;
  selectedHistoryEntryId = null;
  historyEditMode = false;
  document.getElementById('receivedHistoryModal').classList.remove('open');
}

function toggleHistoryEditMode() {
  historyEditMode = !historyEditMode;
  document.getElementById('histEditToggleBtn').textContent = historyEditMode ? 'Editing' : 'Edit';
  renderReceivedHistoryList();
}

function renderReceivedHistoryList() {
  const siteId = Number(document.getElementById('histSiteId').value);
  const from = document.getElementById('histFromDate').value;
  const to = document.getElementById('histToDate').value;
  const listEl = document.getElementById('receivedHistoryList');
  listEl.className = historyEditMode ? 'history-list history-editable' : 'history-list';

  const rows = (historyDraftPayments || [])
    .filter(p => Number(p.siteId) === siteId)
    .filter(p => (!from || p.date >= from) && (!to || p.date <= to))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  if (!rows.length) {
    listEl.innerHTML = `<div class="empty-state">No entries in this date range.</div>`;
    return;
  }

  listEl.innerHTML = rows.map(p => {
    const active = p.id === selectedHistoryEntryId ? 'is-selected' : '';
    return `
      <div class="history-row ${active}" onclick="selectHistoryEntry('${p.id}')">
        <div>
          <strong>${escapeHtml(p.date)}</strong> • ${escapeHtml(p.mode || 'Cash')}
          <div class="item-sub">${escapeHtml(p.note || '')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong>${fmtZeroINR(p.amount)}</strong>
          ${historyEditMode ? `
            <button type="button" class="btn-outline" onclick="event.stopPropagation(); selectHistoryEntry('${p.id}')">Edit</button>
            <button type="button" class="btn-outline" onclick="event.stopPropagation(); deleteDraftEntry('${p.id}')">Delete</button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function selectHistoryEntry(entryId) {
  const entry = (historyDraftPayments || []).find(p => p.id === entryId);
  if (!entry) return;
  selectedHistoryEntryId = entryId;
  historyEditMode = true;
  document.getElementById('histEditToggleBtn').textContent = 'Editing';

  document.getElementById('histEntryId').value = entry.id;
  document.getElementById('histDate').value = entry.date || '';
  document.getElementById('histAmount').value = Number(entry.amount || 0);
  document.getElementById('histMode').value = entry.mode === 'GPay' ? 'GPay' : 'Cash';
  document.getElementById('histNote').value = entry.note || '';
  document.getElementById('receivedEditorBox').style.display = 'block';
  renderReceivedHistoryList();
}

function deleteDraftEntry(entryId) {
  const idx = (historyDraftPayments || []).findIndex(p => p.id === entryId);
  if (idx === -1) return;
  const entry = historyDraftPayments[idx];
  if (!confirm(`Delete ${fmtZeroINR(entry.amount)} on ${entry.date}?`)) return;
  historyDraftPayments.splice(idx, 1);
  if (selectedHistoryEntryId === entryId) {
    selectedHistoryEntryId = null;
    document.getElementById('receivedEditorBox').style.display = 'none';
  }
  renderReceivedHistoryList();
}

function saveReceivedHistoryChanges() {
  const siteId = Number(document.getElementById('histSiteId').value);
  const editorVisible = document.getElementById('receivedEditorBox').style.display !== 'none';

  if (editorVisible) {
    const entryId = document.getElementById('histEntryId').value;
    const entry = (historyDraftPayments || []).find(p => p.id === entryId);
    const nextAmt = Number(document.getElementById('histAmount').value);
    if (entry) {
      if (Number.isNaN(nextAmt) || nextAmt <= 0) {
        alert('Enter a valid positive amount.');
        return;
      }
      entry.date = document.getElementById('histDate').value || entry.date;
      entry.amount = nextAmt;
      entry.mode = document.getElementById('histMode').value === 'GPay' ? 'GPay' : 'Cash';
      entry.note = document.getElementById('histNote').value.trim();
    }
  }

  appData.clientPayments = historyDraftPayments || [];
  recalculateSiteReceived(siteId);
  persist();
  renderSites();
  syncSiteDropdowns();
  if (document.getElementById('tab-reports')?.style.display === 'block') renderReports();
  closeReceivedHistoryModal();
}

function deleteEmptySite(siteId) {
  const idNum = Number(siteId);
  const idx = appData.sites.findIndex(s => Number(s.id) === idNum);
  if (idx === -1) return;
  const site = appData.sites[idx];
  const hasPayments = (appData.clientPayments || []).some(p => Number(p.siteId) === idNum);
  const hasWorkers = (appData.workers || []).some(w => Number(w.siteId) === idNum);
  const hasSpent = Number(site.spent || 0) > 0 || (Number(site.receivedCash || 0) + Number(site.receivedGpay || 0)) > 0;

  if ((site.name && site.name.trim()) || (site.client && site.client.trim()) || hasPayments || hasWorkers || hasSpent) {
    alert('Only blank, unused sites can be deleted.');
    return;
  }

  appData.sites.splice(idx, 1);
  persist();
  renderSites();
  syncSiteDropdowns();
}
function addWorker() {
  const name = document.getElementById('workerName').value.trim();
  const skill = document.getElementById('workerSkill').value;
  const payCycle = document.getElementById('workerPayCycle').value;
  const rate = Number(document.getElementById('workerRate').value || 0);
  const siteId = Number(document.getElementById('workerSiteSelect').value || 1);

  if (!name) {
    alert('Enter worker name.');
    return;
  }

  appData.workers.push({ id: Date.now(), name, skill, payCycle, rate, siteId });
  persist();
  document.getElementById('workerName').value = '';
  document.getElementById('workerRate').value = '';
  renderLabour();
}

function attKey(date, siteId, workerId) {
  return `${date}__${siteId}__${workerId}`;
}

function setWorkerStatus(workerId, status) {
  const date = document.getElementById('attDate').value;
  const worker = appData.workers.find(w => w.id === workerId);
  if (!worker || !date) return;
  appData.attendance[attKey(date, worker.siteId, worker.id)] = status;
  persist();
  renderLabour();
}

function markAllPresent() {
  const date = document.getElementById('attDate').value;
  const siteFilter = document.getElementById('attSiteFilter').value;
  if (!date) return;
  appData.workers
    .filter(w => siteFilter === 'all' ? true : Number(w.siteId) === Number(siteFilter))
    .forEach(w => {
      appData.attendance[attKey(date, w.siteId, w.id)] = 'P';
    });
  persist();
  renderLabour();
}

function copyYesterdayAttendance() {
  const date = document.getElementById('attDate').value;
  const siteFilter = document.getElementById('attSiteFilter').value;
  if (!date) return;
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  const prevDate = d.toISOString().slice(0, 10);

  let copied = 0;
  appData.workers.forEach(w => {
    if (siteFilter !== 'all' && Number(w.siteId) !== Number(siteFilter)) return;
    const prev = appData.attendance[attKey(prevDate, w.siteId, w.id)];
    if (prev) {
      appData.attendance[attKey(date, w.siteId, w.id)] = prev;
      copied++;
    }
  });
  persist();
  renderLabour();
  if (copied === 0) alert(`No attendance found for ${prevDate}.`);
}

function workerAdvanceTotal(workerId) {
  return appData.payouts
    .filter(p => Number(p.workerId) === Number(workerId) && p.type === 'Advance (Uchal)')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

function openPayoutModal(workerId) {
  const w = appData.workers.find(item => Number(item.id) === Number(workerId));
  if (!w) return;
  document.getElementById('payoutWorkerId').value = w.id;
  document.getElementById('payoutModalTitle').textContent = `${w.name} — Advance / Payout`;
  document.getElementById('payoutType').value = w.payCycle === 'Monthly' ? 'Monthly Salary' : 'Kharchi / Weekly Cash';
  document.getElementById('payoutAmount').value = '';
  document.getElementById('payoutMode').value = 'Cash';
  document.getElementById('payoutNote').value = '';
  document.getElementById('payoutModal').classList.add('open');
}

function closePayoutModal() {
  document.getElementById('payoutModal').classList.remove('open');
}

function saveWorkerPayout() {
  const workerId = Number(document.getElementById('payoutWorkerId').value);
  const type = document.getElementById('payoutType').value;
  const amount = Number(document.getElementById('payoutAmount').value);
  const mode = document.getElementById('payoutMode').value;
  const note = document.getElementById('payoutNote').value.trim();

  if (!amount || amount <= 0) {
    alert('Enter a valid amount.');
    return;
  }

  const w = appData.workers.find(item => Number(item.id) === workerId);
  if (!w) return;

  appData.payouts.push({
    id: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    workerId: w.id,
    workerName: w.name,
    siteId: w.siteId,
    type,
    amount,
    mode,
    note
  });
  addSiteExpense(w.siteId, amount);
  persist();
  renderLabour();
  renderSites();
  closePayoutModal();
}

function renderLabour() {
  syncSiteDropdowns();
  const date = document.getElementById('attDate').value;
  const siteFilter = document.getElementById('attSiteFilter').value;
  const listEl = document.getElementById('workerList');
  const pillsEl = document.getElementById('attSummaryPills');
  const payoutListEl = document.getElementById('payoutList');

  const filtered = appData.workers.filter(w =>
    siteFilter === 'all' ? true : Number(w.siteId) === Number(siteFilter)
  );

  let p = 0, a = 0, h = 0, ot = 0;
  filtered.forEach(w => {
    const st = appData.attendance[attKey(date, w.siteId, w.id)];
    if (st === 'P') p++;
    else if (st === 'A') a++;
    else if (st === 'H') h++;
    else if (st === 'OT') ot++;
  });

  pillsEl.innerHTML = `
    <span class="att-pill">Total: ${filtered.length}</span>
    <span class="att-pill">P: ${p}</span>
    <span class="att-pill">A: ${a}</span>
    <span class="att-pill">H: ${h}</span>
    <span class="att-pill">OT: ${ot}</span>
  `;

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state">No workers added yet.</div>`;
  } else {
    listEl.innerHTML = filtered.map(w => {
      const st = appData.attendance[attKey(date, w.siteId, w.id)] || '';
      const siteObj = appData.sites.find(s => Number(s.id) === Number(w.siteId));
      const sText = siteObj ? siteLabelText(siteObj) : `Site ${w.siteId}`;
      const rateText = w.rate ? `₹ ${Number(w.rate).toLocaleString('en-IN')}` : 'Rate: —';
      const adv = workerAdvanceTotal(w.id);

      return `
        <div class="worker-row">
          <div>
            <div class="worker-name">${escapeHtml(w.name)}</div>
            <div class="worker-meta">${escapeHtml(sText)} • ${escapeHtml(w.skill)} • ${escapeHtml(w.payCycle)} • ${rateText}${adv > 0 ? ` • Uchal: ₹ ${adv.toLocaleString('en-IN')}` : ''}</div>
          </div>
          <div class="status-btns">
            <button class="st-btn ${st === 'P' ? 'active-P' : ''}" onclick="setWorkerStatus(${w.id}, 'P')">P</button>
            <button class="st-btn ${st === 'A' ? 'active-A' : ''}" onclick="setWorkerStatus(${w.id}, 'A')">A</button>
            <button class="st-btn ${st === 'H' ? 'active-H' : ''}" onclick="setWorkerStatus(${w.id}, 'H')">H</button>
            <button class="st-btn ${st === 'OT' ? 'active-OT' : ''}" onclick="setWorkerStatus(${w.id}, 'OT')">OT</button>
            <button class="btn-soft" style="padding:6px 10px;font-size:12px;" onclick="openPayoutModal(${w.id})">Uchal / Pay</button>
          </div>
        </div>
      `;
    }).join('');
  }

  const visiblePayouts = appData.payouts.filter(item =>
    siteFilter === 'all' ? true : Number(item.siteId) === Number(siteFilter)
  );

  if (visiblePayouts.length === 0) {
    payoutListEl.innerHTML = `<div class="empty-state">No advances or payouts recorded yet.</div>`;
  } else {
    payoutListEl.innerHTML = visiblePayouts.slice().reverse().map(item => `
      <div class="item-row">
        <div>
          <div class="item-title">${escapeHtml(item.workerName)} — ${fmtZeroINR(item.amount)}</div>
          <div class="item-sub">${escapeHtml(item.type)} • ${escapeHtml(item.mode)} • ${escapeHtml(item.date)}${item.note ? ' • ' + escapeHtml(item.note) : ''}</div>
        </div>
      </div>
    `).join('');
  }
}

function compressChallanFile(file, callback) {
  if (!file) return callback('');
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 720;
      const scale = img.width > maxW ? maxW / img.width : 1;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.65));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function addSupplierBill() {
  const name = document.getElementById('supName').value.trim();
  const category = document.getElementById('supCategory').value;
  const billAmount = Number(document.getElementById('supBillAmt').value || 0);
  const siteId = Number(document.getElementById('supSiteSelect').value || 1);
  const paidNow = Number(document.getElementById('supPaidAmt').value || 0);
  const mode = document.getElementById('supPayMode').value;
  const challanRef = document.getElementById('supChallanRef').value.trim();
  const file = document.getElementById('supChallanFile').files[0];

  if (!name || billAmount <= 0) {
    alert('Enter supplier name and bill amount.');
    return;
  }

  compressChallanFile(file, photoData => {
    const payments = [];
    if (paidNow > 0) {
      payments.push({ date: new Date().toISOString().slice(0, 10), amount: paidNow, mode });
      addSiteExpense(siteId, paidNow);
    }

    appData.suppliers.push({
      id: Date.now(),
      date: new Date().toISOString().slice(0, 10),
      name,
      category,
      billAmount,
      paidAmount: paidNow,
      siteId,
      challanRef,
      photoData,
      payments
    });
    persist();
    document.getElementById('supName').value = '';
    document.getElementById('supBillAmt').value = '';
    document.getElementById('supPaidAmt').value = '';
    document.getElementById('supChallanRef').value = '';
    document.getElementById('supChallanFile').value = '';
    renderSuppliers();
    renderSites();
  });
}

function openSupPayModal(supId) {
  const sup = appData.suppliers.find(s => Number(s.id) === Number(supId));
  if (!sup) return;
  document.getElementById('supPayId').value = sup.id;
  document.getElementById('supPayTitle').textContent = `${sup.name} — Record Payment`;
  document.getElementById('supPayAmount').value = '';
  document.getElementById('supPayMode').value = 'Cash';
  document.getElementById('supPayModal').classList.add('open');
}

function closeSupPayModal() {
  document.getElementById('supPayModal').classList.remove('open');
}

function saveSupplierPayment() {
  const supId = Number(document.getElementById('supPayId').value);
  const amount = Number(document.getElementById('supPayAmount').value);
  const mode = document.getElementById('supPayMode').value;
  if (!amount || amount <= 0) {
    alert('Enter a valid amount.');
    return;
  }
  const sup = appData.suppliers.find(s => Number(s.id) === supId);
  if (!sup) return;

  sup.paidAmount = Number(sup.paidAmount || 0) + amount;
  sup.payments = sup.payments || [];
  sup.payments.push({ date: new Date().toISOString().slice(0, 10), amount, mode });
  addSiteExpense(sup.siteId, amount);
  persist();
  renderSuppliers();
  renderSites();
  closeSupPayModal();
}

function openPhotoModal(src) {
  document.getElementById('photoModalImg').src = src;
  document.getElementById('photoModal').classList.add('open');
}

function closePhotoModal() {
  document.getElementById('photoModal').classList.remove('open');
}

function renderSuppliers() {
  const el = document.getElementById('supplierList');
  const badge = document.getElementById('supplierCountBadge');
  if (badge) {
    const uniqueNames = new Set(appData.suppliers.map(s => (s.name || '').trim().toLowerCase()).filter(Boolean));
    badge.textContent = `Suppliers: ${appData.suppliers.length} (${uniqueNames.size} unique)`;
  }
  if (!el) return;
  if (appData.suppliers.length === 0) {
    el.innerHTML = `<div class="empty-state">No supplier bills added yet.</div>`;
    return;
  }
  el.innerHTML = appData.suppliers.slice().reverse().map(sup => {
    const pending = Math.max(0, Number(sup.billAmount || 0) - Number(sup.paidAmount || 0));
    const siteObj = appData.sites.find(s => Number(s.id) === Number(sup.siteId));
    const sText = siteObj ? siteLabelText(siteObj) : `Site ${sup.siteId}`;
    return `
      <div class="item-row">
        <div style="display:flex;align-items:center;gap:12px;">
          ${sup.photoData ? `<img src="${sup.photoData}" class="challan-thumb" onclick="openPhotoModal('${sup.photoData}')" />` : ''}
          <div>
            <div class="item-title">${escapeHtml(sup.name)} (${escapeHtml(sup.category)})</div>
            <div class="item-sub">${escapeHtml(sText)} • Bill: ${fmtZeroINR(sup.billAmount)} • Paid: ${fmtZeroINR(sup.paidAmount)} • Pending: ${fmtZeroINR(pending)}${sup.challanRef ? ' • Ref: ' + escapeHtml(sup.challanRef) : ''}</div>
          </div>
        </div>
        <div>
          <button class="btn-soft" onclick="openSupPayModal(${sup.id})">+ Pay</button>
        </div>
      </div>
    `;
  }).join('');
}

/* --- Step 1: Supervisors, Payouts & Work Notes --- */

function supervisorPaidTotal(supVis) {
  return (supVis.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

function addSupervisor() {
  const name = document.getElementById('supVisName').value.trim();
  const phone = document.getElementById('supVisPhone').value.trim();
  const siteId = Number(document.getElementById('supVisSiteSelect').value || 1);
  if (!name) {
    alert('Enter supervisor name.');
    return;
  }
  appData.supervisors.push({
    id: Date.now(),
    name,
    phone,
    siteId,
    payments: []
  });
  persist();
  document.getElementById('supVisName').value = '';
  document.getElementById('supVisPhone').value = '';
  renderSupervisors();
}

function deleteSupervisor(supVisId) {
  const supVis = appData.supervisors.find(v => Number(v.id) === Number(supVisId));
  if (!supVis) return;
  const paid = supervisorPaidTotal(supVis);
  const msg = paid > 0
    ? `Delete supervisor "${supVis.name}"? This also removes ₹ ${paid.toLocaleString('en-IN')} from Site ${supVis.siteId} Spent.`
    : `Delete supervisor "${supVis.name}"?`;
  if (!confirm(msg)) return;

  if (paid > 0) addSiteExpense(supVis.siteId, -paid);
  appData.supervisors = appData.supervisors.filter(v => Number(v.id) !== Number(supVisId));
  persist();
  renderSupervisors();
  renderSites();
}

function openSupVisPayModal(supVisId, editIndex = -1) {
  const supVis = appData.supervisors.find(v => Number(v.id) === Number(supVisId));
  if (!supVis) return;
  document.getElementById('supVisPayId').value = supVis.id;
  document.getElementById('supVisPayEditIndex').value = editIndex;

  if (editIndex >= 0 && supVis.payments && supVis.payments[editIndex]) {
    const entry = supVis.payments[editIndex];
    document.getElementById('supVisPayTitle').textContent = `Edit Payment — ${supVis.name}`;
    document.getElementById('supVisPayDate').value = entry.date || new Date().toISOString().slice(0, 10);
    document.getElementById('supVisPayAmount').value = entry.amount || '';
    document.getElementById('supVisPayMode').value = entry.mode || 'Cash';
    document.getElementById('supVisPayNote').value = entry.note || '';
  } else {
    document.getElementById('supVisPayTitle').textContent = `Pay Supervisor — ${supVis.name}`;
    document.getElementById('supVisPayDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('supVisPayAmount').value = '';
    document.getElementById('supVisPayMode').value = 'Cash';
    document.getElementById('supVisPayNote').value = '';
  }
  document.getElementById('supVisPayModal').classList.add('open');
}

function closeSupVisPayModal() {
  document.getElementById('supVisPayModal').classList.remove('open');
}

function saveSupervisorPayment() {
  const supVisId = Number(document.getElementById('supVisPayId').value);
  const editIndex = Number(document.getElementById('supVisPayEditIndex').value);
  const date = document.getElementById('supVisPayDate').value || new Date().toISOString().slice(0, 10);
  const amount = Number(document.getElementById('supVisPayAmount').value);
  const mode = document.getElementById('supVisPayMode').value;
  const note = document.getElementById('supVisPayNote').value.trim();

  if (!amount || amount <= 0) {
    alert('Enter a valid amount.');
    return;
  }

  const supVis = appData.supervisors.find(v => Number(v.id) === supVisId);
  if (!supVis) return;
  supVis.payments = supVis.payments || [];

  if (editIndex >= 0 && supVis.payments[editIndex]) {
    const oldAmt = Number(supVis.payments[editIndex].amount || 0);
    supVis.payments[editIndex] = { date, amount, mode, note };
    addSiteExpense(supVis.siteId, amount - oldAmt);
  } else {
    supVis.payments.push({ date, amount, mode, note });
    addSiteExpense(supVis.siteId, amount);
  }

  persist();
  renderSupervisors();
  renderSites();
  closeSupVisPayModal();
}

function deleteSupervisorPayment(supVisId, index) {
  const supVis = appData.supervisors.find(v => Number(v.id) === Number(supVisId));
  if (!supVis || !supVis.payments || !supVis.payments[index]) return;
  const entry = supVis.payments[index];
  if (!confirm(`Delete payment of ${fmtZeroINR(entry.amount)} on ${entry.date}?`)) return;

  addSiteExpense(supVis.siteId, -Number(entry.amount || 0));
  supVis.payments.splice(index, 1);
  persist();
  renderSupervisors();
  renderSites();
}

function renderSupervisors() {
  const el = document.getElementById('supervisorList');
  const badge = document.getElementById('supervisorCountBadge');
  if (badge) badge.textContent = `Supervisors: ${appData.supervisors.length}`;
  if (!el) return;

  if (appData.supervisors.length === 0) {
    el.innerHTML = `<div class="empty-state">No supervisors added yet.</div>`;
    return;
  }

  el.innerHTML = appData.supervisors.slice().reverse().map(v => {
    const siteObj = appData.sites.find(s => Number(s.id) === Number(v.siteId));
    const sText = siteObj ? siteLabelText(siteObj) : `Site ${v.siteId}`;
    const totalPaid = supervisorPaidTotal(v);
    const payments = v.payments || [];

    const logsHtml = payments.length === 0
      ? `<div class="item-sub" style="margin-top:8px;">No payments or work notes recorded yet.</div>`
      : `<div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">` +
        payments.map((p, idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;flex-wrap:wrap;">
            <div>
              <strong>${fmtZeroINR(p.amount)}</strong> • ${escapeHtml(p.mode)} • ${escapeHtml(p.date)}
              ${p.note ? `<div class="item-sub">Work note: ${escapeHtml(p.note)}</div>` : ''}
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn-outline" style="padding:4px 8px;font-size:12px;" onclick="openSupVisPayModal(${v.id}, ${idx})">✏️ Edit</button>
              <button class="btn-outline" style="padding:4px 8px;font-size:12px;" onclick="deleteSupervisorPayment(${v.id}, ${idx})">🗑️ Delete</button>
            </div>
          </div>
        `).join('') + `</div>`;

    return `
      <div class="item-row" style="display:block;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div class="item-title">${escapeHtml(v.name)} ${v.phone ? '• ' + escapeHtml(v.phone) : ''}</div>
            <div class="item-sub">${escapeHtml(sText)} • Total Paid: <strong>${fmtZeroINR(totalPaid)}</strong></div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-soft" onclick="openSupVisPayModal(${v.id}, -1)">+ Pay & Note</button>
            <button class="btn-outline" onclick="deleteSupervisor(${v.id})">🗑️ Delete</button>
          </div>
        </div>
        ${logsHtml}
      </div>
    `;
  }).join('');
}

function renderReports() {
  const grid = document.getElementById('reportSummaryGrid');
  if (!grid) return;
  let clientCash = 0, clientGpay = 0, outCash = 0, outGpay = 0;
  appData.sites.forEach(s => {
    clientCash += Number(s.receivedCash || 0);
    clientGpay += Number(s.receivedGpay || 0);
  });
  appData.payouts.forEach(p => {
    if (p.mode === 'Cash') outCash += Number(p.amount || 0);
    else outGpay += Number(p.amount || 0);
  });
  appData.suppliers.forEach(sup => {
    (sup.payments || []).forEach(pay => {
      if (pay.mode === 'Cash') outCash += Number(pay.amount || 0);
      else outGpay += Number(pay.amount || 0);
    });
  });
  appData.supervisors.forEach(v => {
    (v.payments || []).forEach(pay => {
      if (pay.mode === 'Cash') outCash += Number(pay.amount || 0);
      else outGpay += Number(pay.amount || 0);
    });
  });

  grid.innerHTML = `
    <div class="rep-box"><div class="rep-lbl">Client Cash In</div><div class="rep-val">${fmtZeroINR(clientCash)}</div></div>
    <div class="rep-box"><div class="rep-lbl">Client GPay / Online In</div><div class="rep-val">${fmtZeroINR(clientGpay)}</div></div>
    <div class="rep-box"><div class="rep-lbl">Outflow Cash</div><div class="rep-val">${fmtZeroINR(outCash)}</div></div>
    <div class="rep-box"><div class="rep-lbl">Outflow GPay / Online</div><div class="rep-val">${fmtZeroINR(outGpay)}</div></div>
  `;
}

function clearReportDates() {
  const fromEl = document.getElementById('reportFromDate');
  const toEl = document.getElementById('reportToDate');
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
}

function getSiteDisplayName(siteId) {
  const s = appData.sites.find(item => Number(item.id) === Number(siteId));
  if (!s) return `Site ${siteId}`;
  return s.name ? `${s.label} - ${s.name}` : s.label;
}

function inDateRange(dateStr, fromDate, toDate) {
  if (!fromDate && !toDate) return true;
  if (!dateStr) return false;
  if (fromDate && dateStr < fromDate) return false;
  if (toDate && dateStr > toDate) return false;
  return true;
}

function openExcelRangeModal() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const fromInput = document.getElementById('reportFromDate');
  const toInput = document.getElementById('reportToDate');

  document.getElementById('excelModalFromDate').value = fromInput?.value || monthStart;
  document.getElementById('excelModalToDate').value = toInput?.value || today;
  document.getElementById('excelRangeModal').classList.add('open');
}

function closeExcelRangeModal() {
  document.getElementById('excelRangeModal').classList.remove('open');
}

function confirmExcelRangeDownload() {
  const fromDate = document.getElementById('excelModalFromDate').value;
  const toDate = document.getElementById('excelModalToDate').value;
  if (fromDate && toDate && fromDate > toDate) {
    alert('From Date cannot be after To Date.');
    return;
  }
  if (document.getElementById('reportFromDate')) document.getElementById('reportFromDate').value = fromDate;
  if (document.getElementById('reportToDate')) document.getElementById('reportToDate').value = toDate;
  closeExcelRangeModal();
  exportExcelWorkbook();
}

function downloadAllDatesExcel() {
  clearReportDates();
  closeExcelRangeModal();
  exportExcelWorkbook();
}

function getWorkerSkill(workerName, siteId) {
  const w = (appData.workers || []).find(item =>
    String(item.name || '').trim().toLowerCase() === String(workerName || '').trim().toLowerCase() &&
    (!item.siteId || Number(item.siteId) === Number(siteId))
  );
  const raw = String(w?.skill || '').toLowerCase();
  if (raw.includes('unskill')) return 'Unskilled';
  if (raw.includes('skill')) return 'Skilled';
  return w?.skill || 'Unspecified';
}

function exportExcelWorkbook() {
  if (typeof XLSX === 'undefined') {
    alert('Excel library requires internet on first load.');
    return;
  }

  const fromDate = document.getElementById('reportFromDate')?.value || '';
  const toDate = document.getElementById('reportToDate')?.value || '';
  if (!fromDate && !toDate) {
    openExcelRangeModal();
    return;
  }

  const rangeLabel = `${fromDate || 'Start'}_to_${toDate || 'Today'}`;
  const wb = XLSX.utils.book_new();
  const ledger = [];
  const byDateMap = new Map();

  const touchDate = d => {
    if (!byDateMap.has(d)) {
      byDateMap.set(d, {
        Date: d,
        Client_Cash: 0,
        Client_GPay: 0,
        Supervisor_Out: 0,
        Supplier_Out: 0,
        Skilled_Labour_Out: 0,
        Unskilled_Labour_Out: 0,
        Net_Day_INR: 0
      });
    }
    return byDateMap.get(d);
  };

  const clientRows = (appData.clientPayments || [])
    .filter(c => inDateRange(c.date, fromDate, toDate))
    .map(c => {
      const site = appData.sites.find(s => Number(s.id) === Number(c.siteId));
      const person = c.client || site?.client || 'Client';
      const mode = c.mode || 'Cash';
      const amt = Number(c.amount || 0);
      const day = touchDate(c.date);
      if (String(mode).toLowerCase().includes('gpay') || String(mode).toLowerCase().includes('online')) day.Client_GPay += amt;
      else day.Client_Cash += amt;
      day.Net_Day_INR += amt;

      ledger.push({
        Date: c.date,
        Site: getSiteDisplayName(c.siteId),
        Type: 'Client Received',
        Name: person,
        Skill_Or_Category: 'Client Payment',
        Mode: mode,
        In_INR: amt,
        Out_INR: 0,
        Note: c.note || ''
      });
      return { Date: c.date, Site: getSiteDisplayName(c.siteId), Client_Name: person, Mode: mode, Amount_INR: amt, Note: c.note || '' };
    });

  const labourRows = (appData.payouts || [])
    .filter(p => inDateRange(p.date, fromDate, toDate))
    .map(p => {
      const skill = getWorkerSkill(p.workerName, p.siteId);
      const mode = p.mode || 'Cash';
      const amt = Number(p.amount || 0);
      const day = touchDate(p.date);
      if (skill === 'Unskilled') day.Unskilled_Labour_Out += amt;
      else day.Skilled_Labour_Out += amt;
      day.Net_Day_INR -= amt;

      ledger.push({
        Date: p.date,
        Site: getSiteDisplayName(p.siteId),
        Type: 'Labour Payout',
        Name: p.workerName || '',
        Skill_Or_Category: skill,
        Mode: mode,
        In_INR: 0,
        Out_INR: amt,
        Note: p.note || ''
      });
      return { Date: p.date, Site: getSiteDisplayName(p.siteId), Worker_Name: p.workerName || '', Skill: skill, Type: p.type || '', Mode: mode, Amount_INR: amt, Note: p.note || '' };
    });

  const supOutRows = [];
  (appData.supervisors || []).forEach(v => {
    (v.payments || [])
      .filter(pay => inDateRange(pay.date, fromDate, toDate))
      .forEach(pay => {
        const mode = pay.mode || 'Cash';
        const amt = Number(pay.amount || 0);
        const day = touchDate(pay.date);
        day.Supervisor_Out += amt;
        day.Net_Day_INR -= amt;

        ledger.push({
          Date: pay.date,
          Site: getSiteDisplayName(v.siteId),
          Type: 'Supervisor Payout',
          Name: v.name || '',
          Skill_Or_Category: 'Supervisor',
          Mode: mode,
          In_INR: 0,
          Out_INR: amt,
          Note: pay.note || ''
        });
        supOutRows.push({ Date: pay.date, Site: getSiteDisplayName(v.siteId), Role: 'Supervisor', Name: v.name || '', Ref_Or_Note: pay.note || '', Mode: mode, Amount_INR: amt });
      });
  });

  (appData.suppliers || []).forEach(sup => {
    (sup.payments || [])
      .filter(pay => inDateRange(pay.date, fromDate, toDate))
      .forEach(pay => {
        const mode = pay.mode || 'Cash';
        const amt = Number(pay.amount || 0);
        const day = touchDate(pay.date);
        day.Supplier_Out += amt;
        day.Net_Day_INR -= amt;

        ledger.push({
          Date: pay.date,
          Site: getSiteDisplayName(sup.siteId),
          Type: 'Supplier Payout',
          Name: sup.name || '',
          Skill_Or_Category: sup.category || 'Supplier',
          Mode: mode,
          In_INR: 0,
          Out_INR: amt,
          Note: sup.challanRef ? `Ref: ${sup.challanRef}` : ''
        });
        supOutRows.push({ Date: pay.date, Site: getSiteDisplayName(sup.siteId), Role: 'Supplier', Name: sup.name || '', Ref_Or_Note: sup.challanRef || sup.category || '', Mode: mode, Amount_INR: amt });
      });
  });

  ledger.sort((a, b) => String(a.Date || '').localeCompare(String(b.Date || '')));
  let running = 0;
  const ledgerWithBal = ledger.map(r => {
    running += Number(r.In_INR || 0) - Number(r.Out_INR || 0);
    return { ...r, Running_Balance_INR: running };
  });

  const summaryByDate = Array.from(byDateMap.values()).sort((a, b) => String(a.Date).localeCompare(String(b.Date)));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledgerWithBal), 'Date_Wise_Ledger');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryByDate), 'Summary_By_Date');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(clientRows), 'Client_Receipts');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(labourRows), 'Labour_Payouts');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(supOutRows), 'Supervisors_Suppliers');

  XLSX.writeFile(wb, `Himalaya_Construction_${rangeLabel}.xlsx`);
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `malesh_civil_backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importJsonBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && Array.isArray(parsed.sites)) {
        appData = {
          ...getDefaultState(),
          ...parsed,
          supervisors: Array.isArray(parsed.supervisors) ? parsed.supervisors : []
        };
        persist();
        renderSites();
        syncSiteDropdowns();
        renderLabour();
        renderSuppliers();
        renderSupervisors();
        renderReports();
        alert('Backup restored.');
      }
    } catch {
      alert('Invalid backup file.');
    }
  };
  reader.readAsText(file);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

renderSites();
syncSiteDropdowns();
try {
  var hideSplash = function () {
    var splash = document.getElementById("splash-screen");
    if (!splash) return;
    setTimeout(function () {
      splash.classList.add("is-hidden");
    }, 900);
  };
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", hideSplash);
  } else {
    hideSplash();
  }
} catch (e) {}