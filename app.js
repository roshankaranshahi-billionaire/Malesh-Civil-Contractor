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
    suppliers: []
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
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : []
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
  if (site && Number(amount) > 0) {
    site.spent = Number(site.spent || 0) + Number(amount);
  }
}

function switchTab(tab) {
  ['sites', 'labour', 'suppliers', 'reports'].forEach(t => {
    const sec = document.getElementById('tab-' + t);
    if (sec) sec.style.display = (t === tab) ? 'block' : 'none';
  });
  document.querySelectorAll('.nav-btn, .side-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  if (tab === 'sites') renderSites();
  if (tab === 'labour') { syncSiteDropdowns(); renderLabour(); }
  if (tab === 'suppliers') { syncSiteDropdowns(); renderSuppliers(); }
  if (tab === 'reports') renderReports();
}

function syncSiteDropdowns() {
  const opts = appData.sites.map(s => `<option value="${s.id}">${siteLabelText(s)}</option>`).join('');
  const wSel = document.getElementById('workerSiteSelect');
  const fSel = document.getElementById('attSiteFilter');
  const sSel = document.getElementById('supSiteSelect');
  const prevF = fSel ? fSel.value : 'all';

  if (wSel) wSel.innerHTML = opts;
  if (sSel) sSel.innerHTML = opts;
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
          <div>
            <div class="site-title">${site.name || site.label}</div>
            <div class="site-client">${site.client ? 'Client: ' + site.client : 'Client: —'}</div>
          </div>
        </div>
        <div class="site-body">
          <div class="stats-row">
            <div><div class="stat-lbl">Received</div><div class="stat-val">${fmtINR(rec)}</div></div>
            <div><div class="stat-lbl">Spent</div><div class="stat-val">${fmtINR(spent)}</div></div>
            <div><div class="stat-lbl">Balance</div><div class="stat-val">${fmtINR(bal)}</div></div>
          </div>
          <div class="mode-row">
            <div class="cash-box">Cash: ${fmtINR(cash)}</div>
            <div class="gpay-box">GPay: ${fmtINR(gpay)}</div>
          </div>
          <div class="card-btns">
            <button class="btn-outline" onclick="openEditModal(${site.id})">${site.name ? 'Edit Site' : '+ Site Name'}</button>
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
  if (!amount || amount <= 0) {
    alert('Enter a valid amount.');
    return;
  }
  const site = appData.sites.find(s => s.id === siteId);
  if (site) {
    if (selectedMode === 'Cash') site.receivedCash = Number(site.receivedCash || 0) + amount;
    else site.receivedGpay = Number(site.receivedGpay || 0) + amount;

    appData.clientPayments.push({
      date: new Date().toISOString().slice(0, 10),
      siteId,
      label: site.label,
      siteName: site.name,
      client: site.client,
      amount,
      mode: selectedMode,
      note
    });
    persist();
    renderSites();
    closePaymentModal();
  }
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
            <div class="worker-name">${w.name}</div>
            <div class="worker-meta">${sText} • ${w.skill} • ${w.payCycle} • ${rateText}${adv > 0 ? ` • Uchal: ₹ ${adv.toLocaleString('en-IN')}` : ''}</div>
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
          <div class="item-title">${item.workerName} — ${fmtZeroINR(item.amount)}</div>
          <div class="item-sub">${item.type} • ${item.mode} • ${item.date}${item.note ? ' • ' + item.note : ''}</div>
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
            <div class="item-title">${sup.name} (${sup.category})</div>
            <div class="item-sub">${sText} • Bill: ${fmtZeroINR(sup.billAmount)} • Paid: ${fmtZeroINR(sup.paidAmount)} • Pending: ${fmtZeroINR(pending)}${sup.challanRef ? ' • Ref: ' + sup.challanRef : ''}</div>
          </div>
        </div>
        <div>
          <button class="btn-soft" onclick="openSupPayModal(${sup.id})">+ Pay</button>
        </div>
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

  grid.innerHTML = `
    <div class="rep-box"><div class="rep-lbl">Client Cash In</div><div class="rep-val">${fmtZeroINR(clientCash)}</div></div>
    <div class="rep-box"><div class="rep-lbl">Client GPay / Online In</div><div class="rep-val">${fmtZeroINR(clientGpay)}</div></div>
    <div class="rep-box"><div class="rep-lbl">Outflow Cash</div><div class="rep-val">${fmtZeroINR(outCash)}</div></div>
    <div class="rep-box"><div class="rep-lbl">Outflow GPay / Online</div><div class="rep-val">${fmtZeroINR(outGpay)}</div></div>
  `;
}

function exportExcelWorkbook() {
  if (typeof XLSX === 'undefined') {
    alert('Excel library requires internet on first load or use JSON Backup.');
    return;
  }
  const wb = XLSX.utils.book_new();
  const sitesRows = appData.sites.map(s => ({
    Site: s.label,
    Project_Name: s.name || '',
    Client: s.client || '',
    Cash_Received: Number(s.receivedCash || 0),
    GPay_Received: Number(s.receivedGpay || 0),
    Total_Received: Number(s.receivedCash || 0) + Number(s.receivedGpay || 0),
    Total_Spent: Number(s.spent || 0),
    Balance: (Number(s.receivedCash || 0) + Number(s.receivedGpay || 0)) - Number(s.spent || 0)
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sitesRows), 'Sites');

  const workerRows = appData.workers.map(w => ({
    Worker_Name: w.name,
    Skill: w.skill,
    Pay_Cycle: w.payCycle,
    Rate: Number(w.rate || 0),
    Site_ID: w.siteId,
    Total_Uchal: workerAdvanceTotal(w.id)
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workerRows), 'Workers');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(appData.payouts), 'Advances_Payouts');

  const supRows = appData.suppliers.map(sup => ({
    Date: sup.date,
    Supplier: sup.name,
    Category: sup.category,
    Site_ID: sup.siteId,
    Challan_Ref: sup.challanRef || '',
    Bill_Amount: Number(sup.billAmount || 0),
    Paid_Amount: Number(sup.paidAmount || 0),
    Pending_Amount: Math.max(0, Number(sup.billAmount || 0) - Number(sup.paidAmount || 0))
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(supRows), 'Suppliers');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(appData.clientPayments), 'Client_Receipts');
  XLSX.writeFile(wb, `Malesh_Civil_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
        appData = parsed;
        persist();
        renderSites();
        syncSiteDropdowns();
        renderLabour();
        renderSuppliers();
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