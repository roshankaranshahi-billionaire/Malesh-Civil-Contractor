const AUTH_API_BASE = 'https://rocketreachadvertisment.com/api';
const BUSINESS_ID = 'HIMALAYA_CONSTRUCTION';
const AUTH_SESSION_KEY = `rr_auth_${BUSINESS_ID}`;

function getAuthSession() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function setAuthSession(user) {
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
}

function clearAuthSession() {
  localStorage.removeItem(AUTH_SESSION_KEY);
}

function openLoginModal(fromFrozen = false) {
  const frozenEl = document.getElementById('frozenOverlayModal');
  const modalEl = document.getElementById('authLoginModal');
  const labelEl = document.getElementById('authBusinessLabel');
  const errEl = document.getElementById('loginErrorMsg');
  const infoEl = document.getElementById('loginInfoMsg');

  if (fromFrozen && frozenEl) frozenEl.style.display = 'none';
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
  if (infoEl) { infoEl.style.display = 'none'; infoEl.textContent = ''; }
  if (labelEl) labelEl.textContent = `Business ID: ${BUSINESS_ID}`;
  if (modalEl) modalEl.style.display = 'flex';
}

function closeLoginModal() {
  const modalEl = document.getElementById('authLoginModal');
  if (modalEl) modalEl.style.display = 'none';
}

function showFrozenOverlay(notice) {
  const frozenEl = document.getElementById('frozenOverlayModal');
  const textEl = document.getElementById('frozenNoticeText');
  if (textEl && notice) textEl.textContent = notice;
  if (frozenEl) frozenEl.style.display = 'flex';
}

async function submitClientLogin() {
  const userId = (document.getElementById('loginUserId')?.value || '').trim();
  const password = document.getElementById('loginPassword')?.value || '';
  const errEl = document.getElementById('loginErrorMsg');
  const infoEl = document.getElementById('loginInfoMsg');
  const btn = document.getElementById('loginSubmitBtn');

  if (errEl) errEl.style.display = 'none';
  if (infoEl) infoEl.style.display = 'none';

  if (!userId || !password) {
    if (errEl) {
      errEl.textContent = 'Please enter both User ID and Password.';
      errEl.style.display = 'block';
    }
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Checking...'; }

  try {
    const res = await fetch(`${AUTH_API_BASE}/login.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        business_id: BUSINESS_ID,
        user_id: userId,
        password
      })
    });

    const data = await res.json().catch(() => ({}));

    if (res.status === 423) {
      closeLoginModal();
      showFrozenOverlay(data.error || 'Service temporarily paused. Contact Rocket Reach Advertisement.');
      return;
    }

    if (!res.ok || !data.ok) {
      if (errEl) {
        errEl.textContent = data.error || 'Invalid login credentials.';
        errEl.style.display = 'block';
      }
      return;
    }

    setAuthSession(data.user);
    closeLoginModal();
    if (infoEl) {
      infoEl.textContent = `Signed in as ${data.user.user_id}`;
    }
  } catch {
    if (errEl) {
      errEl.textContent = 'Network error. Check internet or API connection.';
      errEl.style.display = 'block';
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Login'; }
  }
}

async function requestPasswordReset() {
  const userId = (document.getElementById('loginUserId')?.value || '').trim();
  const errEl = document.getElementById('loginErrorMsg');
  const infoEl = document.getElementById('loginInfoMsg');

  if (errEl) errEl.style.display = 'none';
  if (infoEl) infoEl.style.display = 'none';

  if (!userId) {
    if (errEl) {
      errEl.textContent = 'Enter your User ID first, then click Forgot Password.';
      errEl.style.display = 'block';
    }
    return;
  }

  try {
    const res = await fetch(`${AUTH_API_BASE}/request_reset.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id: BUSINESS_ID, username: userId })
    });
    const data = await res.json().catch(() => ({}));
    if (infoEl) {
      infoEl.textContent = data.message || 'Password reset request sent to Super Admin.';
      infoEl.style.display = 'block';
    }
  } catch {
    if (errEl) {
      errEl.textContent = 'Could not send reset request right now.';
      errEl.style.display = 'block';
    }
  }
}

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
            ${(Number(site.id) !== 1 && String(site.name || '').trim().toLowerCase() !== 'site 1')
              ? `<button class="btn-outline" onclick="deleteSite('${escapeHtml(String(site.id))}', event)">Delete</button>`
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
const CLIENT_STORAGE_KEY = 'rra_himalaya_state_v1';
let activeCalWorkerId = null;
let activeCalMonth = new Date().toISOString().slice(0, 7);

function getTodayLocalISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function saveAllState() {
  persist();
  try {
    localStorage.setItem(CLIENT_STORAGE_KEY, JSON.stringify(appData));
  } catch (e) {
    console.warn('Subfolder storage warning:', e);
  }
}

function attKey(date, siteId, workerId) {
  return `${date}__${siteId}__${workerId}`;
}

function normalizeAtt(raw) {
  if (!raw) return { p: false, h: false, ot: 0, a: false };
  if (typeof raw === 'string') {
    return { p: raw === 'P', h: raw === 'H', ot: raw === 'OT' ? 1 : 0, a: raw === 'A' };
  }
  return {
    p: Boolean(raw.p),
    h: Boolean(raw.h),
    ot: Number(raw.ot || 0),
    a: Boolean(raw.a)
  };
}

function cycleAtt(raw) {
  const cur = normalizeAtt(raw);
  if (!cur.p && !cur.h && !cur.ot && !cur.a) return { p: true, h: false, ot: 0, a: false };
  if (cur.p && !cur.ot) return { p: true, h: false, ot: 1, a: false };
  if (cur.p && cur.ot) return { p: false, h: true, ot: 0, a: false };
  if (cur.h) return { p: false, h: false, ot: 0, a: true };
  return null;
}

function workerAdvanceTotal(workerId) {
  return (appData.payouts || [])
    .filter(p => Number(p.workerId) === Number(workerId))
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

function computeWorkerStats(worker, monthPrefix = '') {
  const rate = Number(worker.rate || 0);
  const suffix = `__${worker.siteId}__${worker.id}`;
  let pCount = 0, hCount = 0, otCount = 0, aCount = 0;

  Object.entries(appData.attendance || {}).forEach(([key, raw]) => {
    if (!key.endsWith(suffix)) return;
    const datePart = key.slice(0, 10);
    if (monthPrefix && !datePart.startsWith(monthPrefix)) return;
    const e = normalizeAtt(raw);
    if (e.a) aCount++;
    else {
      if (e.p) pCount++;
      if (e.h) hCount++;
      otCount += Number(e.ot || 0);
    }
  });

  const earned = (pCount * rate) + (hCount * (rate / 2)) + (otCount * rate);
  const advances = workerAdvanceTotal(worker.id);
  return { pCount, hCount, otCount, aCount, earned, advances, netPayable: earned - advances };
}

function addWorker() {
  const name = document.getElementById('workerName').value.trim();
  const skill = document.getElementById('workerSkill').value;
  const payCycle = document.getElementById('workerPayCycle').value;
  const rate = Number(document.getElementById('workerRate').value || 0);
  const siteId = Number(document.getElementById('workerSiteSelect').value || 1);

  if (!name || rate <= 0) {
    alert('Enter worker name and valid per-day rate (₹).');
    return;
  }

  appData.workers.push({ id: Date.now(), name, skill, payCycle, rate, siteId });
  saveAllState();
  document.getElementById('workerName').value = '';
  document.getElementById('workerRate').value = '';
  renderLabour();
}

function deleteWorker(workerId) {
  const w = (appData.workers || []).find(item => String(item.id) === String(workerId));
  if (!w) return;

  document.getElementById('deleteWorkerId').value = w.id;
  document.getElementById('deleteWorkerTitle').textContent = `Delete Entries — ${w.name}`;
  document.getElementById('selectAllPayoutChecks').checked = false;
  document.getElementById('deleteWorkerProfileCheck').checked = false;

  const entries = (appData.payouts || []).filter(p => String(p.workerId) === String(workerId));
  const box = document.getElementById('deleteWorkerPayoutList');

  if (!entries.length) {
    box.innerHTML = `<div class="empty-state">No Kharchi / Uchal entries for ${escapeHtml(w.name)}.</div>`;
  } else {
    box.innerHTML = entries.slice().reverse().map(p => `
      <label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;cursor:pointer;">
        <input type="checkbox" class="del-payout-cb" value="${escapeHtml(String(p.id))}" />
        <span>
          <strong>${fmtZeroINR(p.amount)}</strong> • ${escapeHtml(p.type || 'Uchal')}
          <div class="item-sub">${escapeHtml(p.date || '')} • ${escapeHtml(p.mode || 'Cash')}${p.note ? ' • ' + escapeHtml(p.note) : ''}</div>
        </span>
      </label>
    `).join('');
  }

  document.getElementById('deleteWorkerModal')?.classList.add('open');
}

function deleteSinglePayout(payoutId) {
  const idx = (appData.payouts || []).findIndex(p => String(p.id) === String(payoutId));
  if (idx === -1) return;
  const item = appData.payouts[idx];
  if (!confirm(`Delete ${fmtZeroINR(item.amount)} (${item.type}) for ${item.workerName} on ${item.date}?`)) return;

  addSiteExpense(item.siteId, -Number(item.amount || 0));
  appData.payouts.splice(idx, 1);
  saveAllState();
  renderLabour();
  renderSites();
}

function setWorkerStatus(workerId, status) {
  const date = document.getElementById('attDate').value || getTodayLocalISO();
  if (date > getTodayLocalISO()) {
    alert('Future dates cannot be marked.');
    return;
  }
  const worker = appData.workers.find(w => Number(w.id) === Number(workerId));
  if (!worker) return;

  const key = attKey(date, worker.siteId, worker.id);
  const prev = normalizeAtt(appData.attendance[key]);
  if (status === 'P') appData.attendance[key] = { p: true, h: false, ot: prev.ot, a: false };
  if (status === 'A') appData.attendance[key] = { p: false, h: false, ot: 0, a: true };
  if (status === 'H') appData.attendance[key] = { p: false, h: true, ot: prev.ot, a: false };
  if (status === 'OT') appData.attendance[key] = { p: prev.a ? false : (prev.p || !prev.h), h: prev.h, ot: prev.ot ? 0 : 1, a: false };

  saveAllState();
  renderLabour();
}

function markAllPresent() {
  const date = document.getElementById('attDate').value || getTodayLocalISO();
  if (date > getTodayLocalISO()) return alert('Future dates cannot be marked.');
  const siteFilter = document.getElementById('attSiteFilter').value;

  appData.workers
    .filter(w => siteFilter === 'all' ? true : Number(w.siteId) === Number(siteFilter))
    .forEach(w => {
      appData.attendance[attKey(date, w.siteId, w.id)] = { p: true, h: false, ot: 0, a: false };
    });
  saveAllState();
  renderLabour();
}

function copyYesterdayAttendance() {
  const date = document.getElementById('attDate').value || getTodayLocalISO();
  const siteFilter = document.getElementById('attSiteFilter').value;
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  const prevDate = d.toISOString().slice(0, 10);

  let copied = 0;
  appData.workers.forEach(w => {
    if (siteFilter !== 'all' && Number(w.siteId) !== Number(siteFilter)) return;
    const prev = appData.attendance[attKey(prevDate, w.siteId, w.id)];
    if (prev) {
      appData.attendance[attKey(date, w.siteId, w.id)] = typeof prev === 'string' ? prev : { ...prev };
      copied++;
    }
  });
  saveAllState();
  renderLabour();
  if (copied === 0) alert(`No attendance found for ${prevDate}.`);
}

function openPayoutModal(workerId) {
  const w = appData.workers.find(item => Number(item.id) === Number(workerId));
  if (!w) return;
  document.getElementById('payoutWorkerId').value = w.id;
  document.getElementById('payoutModalTitle').textContent = `${w.name} — Advance / Payout`;
  document.getElementById('payoutType').value = w.payCycle === 'Monthly' ? 'Monthly Salary' : 'Advance (Uchal)';
  document.getElementById('payoutAmount').value = '';
  document.getElementById('payoutMode').value = 'Cash';
  document.getElementById('payoutNote').value = '';
  document.getElementById('payoutModal').classList.add('open');
}

let isSavingPayout = false;

function saveWorkerPayout() {
  if (isSavingPayout) return;
  isSavingPayout = true;

  const saveBtn = document.querySelector('#payoutModal .btn-terracotta');
  if (saveBtn) saveBtn.disabled = true;

  try {
    const workerId = Number(document.getElementById('payoutWorkerId')?.value);
    const type = document.getElementById('payoutType')?.value || 'Advance (Uchal)';
    const amount = Number(document.getElementById('payoutAmount')?.value);
    const mode = document.getElementById('payoutMode')?.value || 'Cash';
    const note = (document.getElementById('payoutNote')?.value || '').trim();
    const date = document.getElementById('attDate')?.value || getTodayLocalISO();

    if (!Number.isFinite(amount) || amount <= 0) {
      alert('Enter a valid amount.');
      return;
    }
    const w = (appData.workers || []).find(item => Number(item.id) === workerId);
    if (!w) return;

    appData.payouts.push({
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date,
      workerId: w.id,
      workerName: w.name,
      siteId: w.siteId,
      type,
      amount,
      mode,
      note
    });

    addSiteExpense(w.siteId, amount);
    saveAllState();
    renderLabour();
    renderSites();
    if (typeof activeCalWorkerId !== 'undefined' && Number(activeCalWorkerId) === workerId) {
      renderWorkerCalendarModal();
    }
  } finally {
    isSavingPayout = false;
    if (saveBtn) saveBtn.disabled = false;
    closePayoutModal();
  }
}
function closePayoutModal() {
  document.getElementById('payoutModal')?.classList.remove('open');
}

function openWorkerCalendarModal(workerId) {
  activeCalWorkerId = Number(workerId);
  const curDate = document.getElementById('attDate').value || getTodayLocalISO();
  activeCalMonth = curDate.slice(0, 7);
  renderWorkerCalendarModal();
  document.getElementById('workerCalendarModal')?.classList.add('open');
}

function closeWorkerCalendarModal() {
  activeCalWorkerId = null;
  document.getElementById('workerCalendarModal')?.classList.remove('open');
}

function shiftCalendarMonth(delta) {
  const [y, m] = activeCalMonth.split('-').map(Number);
  const next = new Date(y, m - 1 + delta, 1);
  activeCalMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
  renderWorkerCalendarModal();
}

function toggleCalendarDay(dateKey) {
  if (!activeCalWorkerId || dateKey > getTodayLocalISO()) return;
  const worker = appData.workers.find(w => Number(w.id) === Number(activeCalWorkerId));
  if (!worker) return;

  const key = attKey(dateKey, worker.siteId, worker.id);
  const next = cycleAtt(appData.attendance[key]);
  if (next) appData.attendance[key] = next;
  else delete appData.attendance[key];

  saveAllState();
  renderWorkerCalendarModal();
  renderLabour();
}

function renderWorkerCalendarModal() {
  const worker = appData.workers.find(w => Number(w.id) === Number(activeCalWorkerId));
  if (!worker) return;

  const [year, month] = activeCalMonth.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = getTodayLocalISO();

  document.getElementById('calWorkerTitle').textContent = `${worker.name} — ₹${Number(worker.rate || 0).toLocaleString('en-IN')}/day`;
  document.getElementById('calMonthLabel').textContent = new Date(year, month - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(`<div></div>`);
  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const e = normalizeAtt(appData.attendance[attKey(dateKey, worker.siteId, worker.id)]);
    const disabled = dateKey > today;
    let badge = '—', bg = '#f8fafc';
    if (e.a) { badge = 'A'; bg = '#fee2e2'; }
    else if (e.h) { badge = e.ot ? 'H+OT' : 'H'; bg = '#fef3c7'; }
    else if (e.p) { badge = e.ot ? 'P+OT' : 'P'; bg = '#dcfce7'; }
    else if (e.ot) { badge = 'OT'; bg = '#e0e7ff'; }

    cells.push(`
      <button type="button" ${disabled ? 'disabled' : ''} onclick="toggleCalendarDay('${dateKey}')"
        style="padding:8px 4px;border-radius:8px;border:1px solid #cbd5e1;background:${bg};opacity:${disabled ? 0.45 : 1};cursor:${disabled ? 'not-allowed' : 'pointer'};">
        <div style="font-weight:700;">${day}</div>
        <div style="font-size:11px;">${badge}</div>
      </button>
    `);
  }
  document.getElementById('workerCalendarGrid').innerHTML = cells.join('');

  const m = computeWorkerStats(worker, activeCalMonth);
  const all = computeWorkerStats(worker, '');
  document.getElementById('workerCalendarSummary').innerHTML = `
    <div>Month (${activeCalMonth}): P=${m.pCount}, H=${m.hCount}, OT=${m.otCount}, A=${m.aCount} | Earned: <strong>${fmtZeroINR(m.earned)}</strong></div>
    <div style="margin-top:4px;">All-Time Earned: ${fmtZeroINR(all.earned)} − Advances/Kharchi: ${fmtZeroINR(all.advances)} = <strong>Net Payable: ${fmtZeroINR(all.netPayable)}</strong></div>
  `;
}

function renderLabour() {
  syncSiteDropdowns();
  const date = document.getElementById('attDate').value || getTodayLocalISO();
  const siteFilter = document.getElementById('attSiteFilter').value;
  const listEl = document.getElementById('workerList');
  const pillsEl = document.getElementById('attSummaryPills');
  const payoutListEl = document.getElementById('payoutList');

  const filtered = appData.workers.filter(w =>
    siteFilter === 'all' ? true : Number(w.siteId) === Number(siteFilter)
  );

  let p = 0, a = 0, h = 0, ot = 0;
  filtered.forEach(w => {
    const e = normalizeAtt(appData.attendance[attKey(date, w.siteId, w.id)]);
    if (e.p) p++;
    if (e.a) a++;
    if (e.h) h++;
    ot += Number(e.ot || 0);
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
      const e = normalizeAtt(appData.attendance[attKey(date, w.siteId, w.id)]);
      const siteObj = appData.sites.find(s => Number(s.id) === Number(w.siteId));
      const sText = siteObj ? siteLabelText(siteObj) : `Site ${w.siteId}`;
      const stats = computeWorkerStats(w, '');

      return `
        <div class="worker-row">
          <div>
            <button type="button" class="worker-name" style="background:none;border:none;padding:0;cursor:pointer;text-decoration:underline;" onclick="openWorkerCalendarModal(${w.id})">${escapeHtml(w.name)}</button>
            <div class="worker-meta">${escapeHtml(sText)} • ${escapeHtml(w.skill)} • ₹${Number(w.rate || 0).toLocaleString('en-IN')}/day • Earned ${fmtZeroINR(stats.earned)} • Adv ${fmtZeroINR(stats.advances)} • <strong>Net ${fmtZeroINR(stats.netPayable)}</strong></div>
          </div>
          <div class="status-btns">
            <button class="st-btn ${e.p ? 'active-P' : ''}" onclick="setWorkerStatus(${w.id}, 'P')">P</button>
            <button class="st-btn ${e.a ? 'active-A' : ''}" onclick="setWorkerStatus(${w.id}, 'A')">A</button>
            <button class="st-btn ${e.h ? 'active-H' : ''}" onclick="setWorkerStatus(${w.id}, 'H')">H</button>
            <button class="st-btn ${e.ot ? 'active-OT' : ''}" onclick="setWorkerStatus(${w.id}, 'OT')">OT</button>
            <button class="btn-soft" style="padding:6px 10px;font-size:12px;" onclick="openPayoutModal(${w.id})">Uchal / Pay</button>
            <button class="btn-outline" style="padding:6px 10px;font-size:12px;" onclick="deleteWorker(${w.id})">Delete</button>
          </div>
        </div>
      `;
    }).join('');
  }

  const visiblePayouts = (appData.payouts || []).filter(item =>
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
window.toggleAllPayoutChecks = function (checked) {
  document.querySelectorAll('#deleteWorkerPayoutList .del-payout-cb').forEach(cb => {
    cb.checked = checked;
  });
};

window.clearDeleteModalChecks = function () {
  window.toggleAllPayoutChecks(false);
  const allCb = document.getElementById('selectAllPayoutChecks');
  const profCb = document.getElementById('deleteWorkerProfileCheck');
  if (allCb) allCb.checked = false;
  if (profCb) profCb.checked = false;
};

window.confirmSelectedWorkerDeletes = function () {
  const workerId = Number(document.getElementById('deleteWorkerId')?.value);
  const w = (appData.workers || []).find(item => Number(item.id) === workerId);
  if (!w) return;

  const selectedIds = new Set(
    Array.from(document.querySelectorAll('#deleteWorkerPayoutList .del-payout-cb:checked')).map(cb => String(cb.value))
  );
  const removeProfile = Boolean(document.getElementById('deleteWorkerProfileCheck')?.checked);

  if (!selectedIds.size && !removeProfile) {
    alert('Tick at least one Kharchi/Uchal entry to delete.');
    return;
  }

  const msg = removeProfile
    ? `Delete ${selectedIds.size} selected entry(s) AND remove "${w.name}" + attendance?`
    : `Delete ${selectedIds.size} selected Kharchi/Uchal entry(s) for "${w.name}"?`;
  if (!confirm(msg)) return;

  let refund = 0;
  appData.payouts = (appData.payouts || []).filter(p => {
    const matchWorker = Number(p.workerId) === workerId;
    const matchSelected = matchWorker && selectedIds.has(String(p.id));
    const matchProfileDrop = removeProfile && matchWorker;
    if (matchSelected || matchProfileDrop) {
      refund += Number(p.amount || 0);
      return false;
    }
    return true;
  });
    const workerObj = (appData.workers || []).find(w => Number(w.id) === Number(workerId));
  if (workerObj && typeof syncSiteSpentFromPayouts === 'function') {
    syncSiteSpentFromPayouts(workerObj.siteId);
  }

  if (refund > 0 && typeof addSiteExpense === 'function') addSiteExpense(w.siteId, -refund);

  if (removeProfile) {
    const suffix = `__${w.siteId}__${w.id}`;
    Object.keys(appData.attendance || {}).forEach(k => {
      if (k.endsWith(suffix)) delete appData.attendance[k];
    });
    appData.workers = appData.workers.filter(item => Number(item.id) !== workerId);
    if (typeof activeCalWorkerId !== 'undefined' && Number(activeCalWorkerId) === workerId && typeof closeWorkerCalendarModal === 'function') {
      closeWorkerCalendarModal();
    }
  }

  if (typeof closeDeleteWorkerModal === 'function') closeDeleteWorkerModal();
  document.getElementById('deleteWorkerModal')?.classList.remove('open');
  if (typeof saveAllState === 'function') saveAllState();
  if (typeof renderLabour === 'function') renderLabour();
  if (typeof renderSites === 'function') renderSites();
};
window.deleteSite = function (siteId) {
  const targetId = String(siteId);
  const sites = appData.sites || [];
  const site = sites.find(s => String(s.id) === targetId);
  if (!site) return;

  if (Number(site.id) === 1 || String(site.name || '').trim().toLowerCase() === 'site 1') {
    alert('Site 1 cannot be deleted.');
    return;
  }

  const workerCount = (appData.workers || []).filter(w => String(w.siteId) === targetId).length;
  const payoutCount = (appData.payouts || []).filter(p => String(p.siteId) === targetId).length;
  const siteName = site.name || `Site ${site.id}`;

  const firstOk = confirm(
    `Delete "${siteName}"?\nLinked records found: ${workerCount} worker(s), ${payoutCount} Kharchi/Uchal entry(s).`
  );
  if (!firstOk) return;

  const finalOk = confirm(
    `FINAL CONFIRMATION: Permanently delete "${siteName}" and all its saved details? Click OK only if you are 100% sure.`
  );
  if (!finalOk) return;

  appData.sites = sites.filter(s => String(s.id) !== targetId);
  if (typeof saveAllState === 'function') saveAllState();
  if (typeof renderSites === 'function') renderSites();
  if (typeof renderLabour === 'function') renderLabour();
};
window.syncSiteSpentFromPayouts = function (siteId) {
  const sid = String(siteId);
  const site = (appData.sites || []).find(s => String(s.id) === sid);
  if (!site) return;

  const sitePayouts = (appData.payouts || []).filter(p => String(p.siteId) === sid);
  site.spent = sitePayouts.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  site.spentCash = sitePayouts
    .filter(p => String(p.mode || '').toLowerCase() === 'cash')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  site.spentGpay = sitePayouts
    .filter(p => String(p.mode || '').toLowerCase() !== 'cash')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
};
window.addEventListener('DOMContentLoaded', () => {
  if (!getAuthSession()) {
    openLoginModal();
  }
});
