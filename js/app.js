/* Gia đình Khánh Huyền siêu cấp VIP pro - xử lý trang web */
/* ============ BIẾN CHUNG ============ */
let TOKEN = null;
let DATA = null;          // toàn bộ dữ liệu từ máy chủ
let TX_BY_ID = {};
let currentDebt = null;
let addModal, payModal, detailModal, passModal, toast;
let editingId = null;      // đang sửa giao dịch số mấy (null = ghi mới)
let currentDetailId = null;

/* ============ TIỆN ÍCH ============ */
function showLoading() { document.getElementById('loading-overlay').style.display = 'flex'; }
function hideLoading() { document.getElementById('loading-overlay').style.display = 'none'; }
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmt(n) { return Number(n || 0).toLocaleString('vi-VN') + ' đ'; }
function fmtSign(n) { n = Number(n || 0); return (n > 0 ? '+' : '') + n.toLocaleString('vi-VN') + ' đ'; }
function colorClass(n) { return Number(n) < 0 ? 'text-red' : 'text-green'; }
function isoToVN(iso) { if (!iso) return ''; const p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase(); }
function parseMoney(s) { return Number(String(s || '').replace(/\D/g, '')) || 0; }
function moneyInput(el) { const v = parseMoney(el.value); el.value = v ? v.toLocaleString('vi-VN') : ''; }
function store(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

// Gửi yêu cầu tới máy chủ (Apps Script) và nhận dữ liệu về
async function call(action, payload) {
  if (!API_URL || API_URL.indexOf('script.google.com') < 0) throw new Error('Chưa dán link máy chủ vào file js/config.js');
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: action, token: TOKEN }, payload || {}))
    });
  } catch (e) {
    throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  const j = await res.json();
  if (!j.ok) throw new Error(j.error);
  return j.data;
}
function handleError(err) {
  hideLoading();
  const msg = (err && err.message) ? err.message : String(err);
  if (msg.indexOf('PHIEN_HET_HAN') >= 0) { showLogin('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'); return; }
  alert('⚠️ ' + msg);
}
function showToast(msg) { $('toast-msg').innerText = msg; toast.show(); }

function showInputError(id) {
  const el = $(id);
  el.classList.add('input-error');
  const box = el.closest('.input-group') || el;
  let m = box.nextElementSibling;
  if (!m || !m.classList.contains('error-msg')) {
    m = document.createElement('div');
    m.className = 'error-msg text-danger small mt-1 fw-bold';
    m.innerText = '⚠️ Hãy nhập phần này!';
    box.parentNode.insertBefore(m, box.nextSibling);
  }
  setTimeout(() => { el.classList.remove('input-error'); if (m && m.parentNode) m.remove(); }, 3000);
}

/* ============ ĐĂNG NHẬP ============ */
function togglePass(id, btn) {
  const i = $(id); const show = i.type === 'password';
  i.type = show ? 'text' : 'password';
  btn.querySelector('i').className = show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
}

/* ============ HƯỚNG DẪN (bật / tắt) ============ */
function applyHelp() {
  const on = load('gdkh_help') === '1';
  document.body.classList.toggle('show-help', on);
  document.querySelectorAll('[data-ph]').forEach(el => { el.placeholder = on ? el.dataset.ph : ''; });
}
function toggleHelp() {
  store('gdkh_help', load('gdkh_help') === '1' ? '0' : '1');
  applyHelp();
}

/* ============ TẠO TÀI KHOẢN ============ */
function showRegister(on) {
  $('login-form').style.display = on ? 'none' : '';
  $('register-form').style.display = on ? '' : 'none';
  setLoginMsg('');
}
function setLoginMsg(msg, ok) {
  $('login-error').className = 'small fw-bold mt-3 text-center ' + (ok ? 'text-success' : 'text-danger');
  $('login-error').innerText = msg;
}
function handleRegister() {
  const u = $('reg-user').value.trim(), ten = $('reg-ten').value.trim(), p = $('reg-pass').value, p2 = $('reg-pass2').value;
  if (!u) return showInputError('reg-user');
  if (!ten) return showInputError('reg-ten');
  if (p.length < 6) { showInputError('reg-pass'); return setLoginMsg('⚠️ Mật khẩu phải có ít nhất 6 ký tự.'); }
  if (p !== p2) { showInputError('reg-pass2'); return setLoginMsg('⚠️ Hai lần nhập mật khẩu không giống nhau.'); }
  showLoading(); setLoginMsg('');
  call('register', { username: u, ten: ten, password: p }).then(res => {
    ['reg-user', 'reg-ten', 'reg-pass', 'reg-pass2'].forEach(id => $(id).value = '');
    if (res.first) {
      TOKEN = res.token; store('gdkh_token', TOKEN);
      return call('getAll').then(d => { showMain(); render(d); hideLoading(); showToast('Đã tạo tài khoản Quản trị đầu tiên ✔'); });
    }
    hideLoading(); showRegister(false);
    $('login-user').value = u;
    setLoginMsg('✔ Đã tạo tài khoản. Hãy chờ Quản trị duyệt rồi đăng nhập.', true);
  }).catch(err => { hideLoading(); setLoginMsg('⚠️ ' + (err.message || err)); });
}

function showLogin(msg) {
  TOKEN = null; store('gdkh_token', null);
  document.body.classList.add('light-theme');
  $('main-screen').style.display = 'none';
  $('money-widget').style.display = 'none';
  $('fab-add').style.display = 'none';
  $('login-screen').style.display = 'flex';
  setLoginMsg(msg || '');
}
function showMain() {
  document.body.classList.remove('light-theme');
  $('login-screen').style.display = 'none';
  $('login-screen').classList.remove('d-flex');
  $('main-screen').style.display = 'block';
  $('money-widget').style.display = 'block';
  $('fab-add').style.display = 'block';
  window.scrollTo(0, 0);
}
function handleLogin() {
  const u = $('login-user').value.trim(), p = $('login-pass').value;
  if (!u) return showInputError('login-user');
  if (!p) return showInputError('login-pass');
  showLoading(); setLoginMsg('');
  call('login', { username: u, password: p }).then(res => {
    TOKEN = res.token; store('gdkh_token', TOKEN);
    $('login-pass').value = '';
    return call('getAll');
  }).then(d => { showMain(); render(d); hideLoading(); })
    .catch(err => { hideLoading(); setLoginMsg('⚠️ ' + (err.message || err)); });
}
function handleLogout() {
  if (!confirm('Đăng xuất khỏi sổ?')) return;
  call('logout').catch(() => {});
  showLogin('');
}
['login-user', 'login-pass'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); }));
['reg-user', 'reg-ten', 'reg-pass', 'reg-pass2'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') handleRegister(); }));

/* ============ ĐỔI MẬT KHẨU ============ */
function openChangePass() { ['cp-old', 'cp-new', 'cp-new2'].forEach(id => $(id).value = ''); passModal.show(); }
function submitChangePass() {
  const o = $('cp-old').value, n = $('cp-new').value, n2 = $('cp-new2').value;
  if (!o) return showInputError('cp-old');
  if (n.length < 6) return showInputError('cp-new');
  if (n !== n2) return showInputError('cp-new2');
  showLoading();
  call('changePassword', { oldPassword: o, newPassword: n }).then(res => {
    TOKEN = res.token; store('gdkh_token', TOKEN);
    passModal.hide(); hideLoading(); showToast('Đã đổi mật khẩu ✔');
  }).catch(handleError);
}

/* ============ HIỂN THỊ DỮ LIỆU ============ */
function render(d) {
  DATA = d;
  TX_BY_ID = {}; d.tx.forEach(t => TX_BY_ID[t.id] = t);
  $('hello-user').innerText = d.user;
  $('sb-avatar').innerText = (d.user || '?').trim().charAt(0).toUpperCase();
  const role = d.me ? d.me.quyen : '';
  document.body.classList.toggle('is-admin', role === 'Quản trị');
  document.body.classList.toggle('is-viewer', role === 'Chỉ xem');
  $('role-badge').innerText = role;
  $('role-badge').className = 'badge ' + (role === 'Quản trị' ? 'bg-warning text-dark' : role === 'Chỉ xem' ? 'bg-secondary' : 'bg-info text-dark');
  if (role !== 'Quản trị' && $('view-5').style.display === 'block') switchTab(1);

  const tk = d.balances['Tiền tài khoản'] || 0, tm = d.balances['Tiền mặt'] || 0;
  // Ô góc phải
  $('w-tk').innerText = fmt(tk); $('w-tk').className = 'w-val ' + colorClass(tk);
  $('w-tm').innerText = fmt(tm); $('w-tm').className = 'w-val ' + colorClass(tm);
  $('w-no').innerText = fmt(d.debtTotal);
  // Trang chủ
  setBig('home-tong', d.tongTien); setBig('home-tk', tk); setBig('home-tm', tm);
  renderRecent();
  // Bộ lọc
  fillSelect('f-member', d.members, 'Tất cả');
  const months = [...new Set(d.tx.map(t => t.d.slice(0, 7)))].sort().reverse();
  const mSel = $('f-month'), keep = mSel.value;
  mSel.innerHTML = '<option value="">-- Tất cả --</option>' + months.map(m => `<option value="${m}">Tháng ${m.slice(5)}/${m.slice(0, 4)}</option>`).join('');
  mSel.value = keep;
  applyFilter();
  renderPlan();
  renderDebts();
  renderAccounts();
}
function setBig(id, n) { $(id).innerText = fmt(n); $(id).className = 'fw-bold m-0 ' + colorClass(n); }
function fillSelect(id, list, allLabel) {
  const el = $(id), keep = el.value;
  el.innerHTML = (allLabel ? `<option value="">${allLabel}</option>` : '') + list.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  if (keep && list.indexOf(keep) >= 0) el.value = keep;
}
function sortedDesc() { return DATA.tx.slice().sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id); }

function typeBadge(t) {
  if (t.loai === 'Thu') return '<span class="badge bg-success bg-opacity-25 text-success border border-success">Thu</span>';
  if (t.loai === 'Chi') return '<span class="badge bg-danger bg-opacity-25 text-danger border border-danger">Chi</span>';
  return '<span class="badge bg-primary bg-opacity-25 text-primary border border-primary">Chuyển</span>';
}
function amountCell(t) {
  if (t.loai === 'Thu') return `<span class="text-green fw-bold">+${t.tien.toLocaleString('vi-VN')} đ</span>`;
  if (t.loai === 'Chi') return `<span class="text-red fw-bold">-${t.tien.toLocaleString('vi-VN')} đ</span>`;
  return `<span class="text-blue fw-bold">⇄ ${t.tien.toLocaleString('vi-VN')} đ</span>`;
}
function sourceText(t) { return t.loai === 'Chuyển' ? `${esc(t.nguon)} → ${esc(t.den)}` : esc(t.nguon); }
function totalAfter(t) { return Object.values(t.sau).reduce((s, v) => s + v, 0); }

function renderRecent() {
  const rows = sortedDesc().slice(0, 10);
  $('recent-body').innerHTML = rows.length ? rows.map(t => `
    <tr class="clickable" onclick="showDetail(${t.id})">
      <td class="col-fit">${isoToVN(t.d)}</td><td class="col-fit">${typeBadge(t)}</td><td class="col-fit">${esc(t.tv)}</td>
      <td class="col-fit">${sourceText(t)}</td><td class="col-fit text-end">${amountCell(t)}</td>
      <td class="col-fit">${esc(t.hm)}</td><td class="col-expand">${esc(t.nd)}</td>
    </tr>`).join('') : '<tr><td colspan="7" class="text-center text-secondary py-3">Chưa có giao dịch.</td></tr>';
}

/* ============ LỌC GIAO DỊCH ============ */
function onMonthPick() {
  const m = $('f-month').value;
  if (m) {
    const [y, mo] = m.split('-');
    const last = new Date(Number(y), Number(mo), 0).getDate();
    $('f-from').value = `${m}-01`; $('f-to').value = `${m}-${String(last).padStart(2, '0')}`;
  } else { $('f-from').value = ''; $('f-to').value = ''; }
  applyFilter();
}
function clearMonth() { $('f-month').value = ''; }
function resetFilter() {
  ['f-month', 'f-from', 'f-to', 'f-type', 'f-member', 'f-text'].forEach(id => $(id).value = '');
  applyFilter();
}
function applyFilter() {
  if (!DATA) return;
  const from = $('f-from').value, to = $('f-to').value, type = $('f-type').value,
        mem = $('f-member').value, q = norm($('f-text').value.trim());
  const rows = sortedDesc().filter(t =>
    (!from || t.d >= from) && (!to || t.d <= to) && (!type || t.loai === type) && (!mem || t.tv === mem) &&
    (!q || norm([t.id, t.nd, t.gc, t.hm, t.nguon, t.den, t.tv, t.ma, isoToVN(t.d), t.tien].join(' ')).indexOf(q) >= 0));
  let thu = 0, chi = 0;
  rows.forEach(t => { if (t.loai === 'Thu') thu += t.tien; else if (t.loai === 'Chi') chi += t.tien; });
  $('s-count').innerText = rows.length;
  $('s-thu').innerText = '+' + fmt(thu);
  $('s-chi').innerText = '-' + fmt(chi);
  $('s-du').innerText = fmtSign(thu - chi); $('s-du').className = 'fw-bold m-0 ' + colorClass(thu - chi);
  $('all-body').innerHTML = rows.length ? rows.map(t => {
    const after = totalAfter(t);
    return `<tr class="clickable" onclick="showDetail(${t.id})">
      <td class="col-fit text-secondary">${t.id}</td><td class="col-fit">${isoToVN(t.d)}</td><td class="col-fit">${typeBadge(t)}</td>
      <td class="col-fit">${esc(t.tv)}</td><td class="col-fit">${sourceText(t)}</td><td class="col-fit text-end">${amountCell(t)}</td>
      <td class="col-fit">${esc(t.hm)}</td><td class="col-expand">${esc(t.nd)}${t.gc ? `<div class="small text-secondary">${esc(t.gc)}</div>` : ''}</td>
      <td class="col-fit text-end fw-bold ${colorClass(after)}">${fmt(after)}</td></tr>`;
  }).join('') : '<tr><td colspan="9" class="text-center text-secondary py-3">Không có giao dịch phù hợp.</td></tr>';
}

/* ============ CHI TIẾT GIAO DỊCH ============ */
function showDetail(id) {
  const t = TX_BY_ID[id]; if (!t) return;
  currentDetailId = id;
  $('d-title').innerHTML = `${typeBadge(t)} <span class="ms-2">Giao dịch #${t.id}</span>`;
  const info = [
    ['Ngày', isoToVN(t.d)], ['Thành viên', esc(t.tv)], ['Nguồn tiền', sourceText(t)],
    ['Số tiền', amountCell(t)], ['Hạng mục', esc(t.hm)], ['Nội dung', esc(t.nd)],
    ['Ghi chú', esc(t.gc) || '<span class="text-secondary">—</span>'],
    ['Mã nợ', t.ma ? `<span class="badge bg-warning text-dark">${esc(t.ma)}</span>` : '<span class="text-secondary">—</span>'],
    ['Người nhập', esc(t.nguoiNhap) + (t.tgNhap ? ` <span class="text-secondary small">(${esc(t.tgNhap)})</span>` : '')]
  ];
  let html = '<table class="table table-sm mb-4">' + info.map(r => `<tr><th class="text-secondary fw-semibold" style="width:35%">${r[0]}</th><td>${r[1]}</td></tr>`).join('') + '</table>';
  html += '<h6 class="fw-bold mb-2"><i class="fa-solid fa-chart-line me-1 text-primary"></i>Số dư thay đổi sau giao dịch này</h6>';
  const keys = Object.keys(t.sau);
  keys.forEach(k => {
    const b = t.truoc[k] || 0, a = t.sau[k] || 0, diff = a - b;
    html += `<div class="bal-row ${diff ? '' : 'opacity-50'}"><span class="fw-semibold">${esc(k)}</span>
      <span><span class="${colorClass(b)}">${fmt(b)}</span> <i class="fa-solid fa-arrow-right mx-1 text-secondary"></i>
      <b class="${colorClass(a)}">${fmt(a)}</b> ${diff ? `<span class="small ms-1 ${diff > 0 ? 'text-green' : 'text-red'}">(${fmtSign(diff)})</span>` : ''}</span></div>`;
  });
  const tb = Object.values(t.truoc).reduce((s, v) => s + v, 0), ta = totalAfter(t);
  html += `<div class="bal-row" style="background:#e0f2fe;"><span class="fw-bold">Tổng tiền</span>
    <span><span class="${colorClass(tb)}">${fmt(tb)}</span> <i class="fa-solid fa-arrow-right mx-1 text-secondary"></i>
    <b class="${colorClass(ta)}">${fmt(ta)}</b> ${ta - tb ? `<span class="small ms-1 ${ta - tb > 0 ? 'text-green' : 'text-red'}">(${fmtSign(ta - tb)})</span>` : ''}</span></div>`;
  $('d-body').innerHTML = html;
  detailModal.show();
}

/* ============ KẾ HOẠCH ============ */
function renderPlan() {
  const p = DATA.plan;
  const luong = p.income.reduce((s, x) => s + x.tien, 0);
  const batBuoc = p.monthly.reduce((s, x) => s + x.tien, 0);
  const nam = p.yearly.reduce((s, x) => s + x.tien, 0);
  $('plan-tong-luong').innerText = fmt(luong);
  $('plan-luong-list').innerHTML = p.income.map(x => `<span>${esc(x.ten)} (${esc(x.tv)}): <span class="text-info fw-bold">${fmt(x.tien)}</span>
    ${x.ngay ? `<span class="small d-block">${esc(x.ngay)}</span>` : ''}</span>`).join('<span class="border-start border-secondary"></span>');
  $('plan-con-lai').innerText = fmt(luong - batBuoc); $('plan-con-lai').className = 'fw-bold fs-5 ' + colorClass(luong - batBuoc);
  $('plan-tong-bat-buoc').innerText = fmt(batBuoc);
  $('tbl-bat-buoc').innerHTML = p.monthly.map(x => `<tr><td>${esc(x.ten)}</td><td class="text-end text-red fw-bold">${fmt(x.tien)}</td>
    <td>${esc(x.hm)}</td><td>${esc(x.noiDe)}</td><td class="text-secondary">${esc(x.gc)}</td></tr>`).join('');
  $('plan-tong-nam').innerText = fmt(nam);
  $('tbl-nam').innerHTML = p.yearly.map(x => `<tr><td>${esc(x.ten)}</td><td class="text-end text-green fw-bold">${fmt(x.tien)}</td>
    <td>${esc(x.hetHan)}</td><td class="text-info">${esc(x.taiKhoan)}</td></tr>`).join('');
  const open = DATA.debts.filter(x => x.conLai > 0);
  $('plan-tong-no').innerText = fmt(DATA.debtTotal);
  $('tbl-no').innerHTML = open.length ? open.map(x => `<tr><td>${esc(x.ngayVay)}</td><td>${esc(x.nd)}</td>
    <td class="text-end text-warning-custom fw-bold">${fmt(x.conLai)}</td><td>${esc(x.hanTra)}</td></tr>`).join('')
    : '<tr><td colspan="4" class="text-center text-green py-3">Không còn khoản nợ nào 🎉</td></tr>';
}

/* ============ VAY NỢ ============ */
function renderDebts() {
  const list = DATA.debts.slice().sort((a, b) => (b.conLai > 0) - (a.conLai > 0) || b.ma.localeCompare(a.ma));
  $('debt-total').innerText = fmt(DATA.debtTotal);
  $('debt-open').innerText = list.filter(x => x.conLai > 0).length;
  $('debt-list').innerHTML = list.map(x => {
    const isOpen = x.conLai > 0;
    const pct = x.soTien ? Math.min(100, Math.round((x.soTien - x.conLai) / x.soTien * 100)) : 100;
    const pays = x.payments.length ? x.payments.map(p => `<li class="d-flex justify-content-between"><span>${isoToVN(p.d)} · ${esc(p.tv)} · ${esc(p.nguon)}</span>
        <b class="text-green">${fmt(p.tien)}</b></li>`).join('') : '<li class="text-secondary">Chưa có lần trả nào trong sổ.</li>';
    return `<div class="col-md-6 col-xl-4"><div class="debt-card ${isOpen ? 'open' : 'done'}">
      <div class="d-flex justify-content-between align-items-start mb-2">
        <div><span class="badge bg-warning text-dark me-1">${esc(x.ma)}</span><span class="fw-bold">${esc(x.nd)}</span></div>
        <span class="badge ${isOpen ? 'bg-secondary' : 'bg-success'}">${isOpen ? 'Đang nợ' : 'Đã xong'}</span>
      </div>
      <div class="small text-secondary mb-2">Ngày vay: ${esc(x.ngayVay) || '—'} · Hạn trả: <span class="${isOpen ? 'text-warning-custom' : ''}">${esc(x.hanTra) || '—'}</span>
        ${x.dieuKien ? `<br>Điều kiện: ${esc(x.dieuKien)}` : ''}${x.gc ? `<br>${esc(x.gc)}` : ''}</div>
      <div class="d-flex justify-content-between small"><span class="text-secondary">Số tiền vay</span><b>${fmt(x.soTien)}</b></div>
      <div class="d-flex justify-content-between small"><span class="text-secondary">Đã trả</span><b class="text-green">${fmt(x.daTra)}</b></div>
      <div class="d-flex justify-content-between mb-2"><span class="text-secondary">Còn nợ</span><b class="fs-5 ${isOpen ? 'text-warning-custom' : 'text-green'}">${fmt(x.conLai)}</b></div>
      <div class="progress mb-3"><div class="progress-bar ${isOpen ? 'bg-warning' : 'bg-success'}" style="width:${pct}%"></div></div>
      <div class="d-flex gap-2">
        ${isOpen ? `<button class="btn btn-warning btn-sm fw-bold flex-fill" onclick="openPay('${esc(x.ma)}')"><i class="fa-solid fa-money-bill-transfer me-1"></i>Trả nợ</button>` : ''}
        <button class="btn btn-outline-light btn-sm flex-fill" data-bs-toggle="collapse" data-bs-target="#pays-${esc(x.ma)}">Lịch sử trả (${x.payments.length})</button>
      </div>
      <div class="collapse mt-2" id="pays-${esc(x.ma)}"><ul class="list-unstyled small mb-0">${pays}</ul></div>
    </div></div>`;
  }).join('');
}

/* ============ GHI GIAO DỊCH MỚI ============ */
function openAdd(type, hm) {
  if (!DATA) return;
  editingId = null;
  $('add-title').innerText = 'Ghi giao dịch mới';
  setTypeLock(false);
  $('t-' + (type === 'Thu' ? 'thu' : type === 'Chuyển' ? 'chuyen' : 'chi')).checked = true;
  $('a-ngay').value = DATA.today;
  fillSelect('a-tv', DATA.members); $('a-tv').value = DATA.members.indexOf(DATA.user) >= 0 ? DATA.user : DATA.members[0];
  fillSelect('a-nguon', DATA.sources); $('a-nguon').value = DATA.sources[0];
  fillSelect('a-den', DATA.sources);
  ['a-tien', 'a-nd', 'a-gc', 'a-chuno', 'a-hantra', 'a-dieukien'].forEach(id => $(id).value = '');
  onTypeChange();
  if (hm) { $('a-hm').value = hm; onCategoryChange(); }
  addModal.show();
}
function currentType() { return document.querySelector('input[name="addType"]:checked').value; }
function onTypeChange() {
  const type = currentType();
  const isTransfer = type === 'Chuyển';
  $('wrap-den').style.display = isTransfer ? '' : 'none';
  $('wrap-hm').style.display = isTransfer ? 'none' : '';
  $('lbl-nguon').innerHTML = (isTransfer ? 'Chuyển từ' : 'Nguồn tiền') + ' <span class="text-danger">*</span>';
  if (!isTransfer) {
    if (/^(Rút tiền tài khoản|Nộp tiền mặt)/.test($('a-nd').value)) $('a-nd').value = '';
    const keepDebt = editingId && TX_BY_ID[editingId] && TX_BY_ID[editingId].hm === 'Vay nợ';
    const cats = DATA.categories.filter(c => c.apDung.indexOf(type) >= 0 && (keepDebt || !(type === 'Chi' && c.ten === 'Vay nợ'))).map(c => c.ten);
    $('a-hm').innerHTML = '<option value="" selected disabled>-- Chọn hạng mục --</option>' + cats.map(c => `<option>${esc(c)}</option>`).join('');
    $('hint-chi-no').style.display = type === 'Chi' ? '' : 'none';
  } else {
    const others = DATA.sources.filter(s => s !== $('a-nguon').value);
    $('a-den').value = others[0] || '';
    autoTransferText();
  }
  onCategoryChange();
}
function onCategoryChange() {
  const debt = !editingId && currentType() === 'Thu' && $('a-hm').value === 'Vay nợ';
  $('wrap-no').style.display = debt ? '' : 'none';
}
function syncDebtText() { if (currentType() === 'Thu' && $('a-hm').value === 'Vay nợ') $('a-nd').value = $('a-chuno').value; }
function autoTransferText() {
  if (currentType() !== 'Chuyển') return;
  const a = $('a-nguon').value, b = $('a-den').value;
  if (a === 'Tiền tài khoản' && b === 'Tiền mặt') $('a-nd').value = 'Rút tiền tài khoản ra tiền mặt';
  else if (a === 'Tiền mặt' && b === 'Tiền tài khoản') $('a-nd').value = 'Nộp tiền mặt vào tài khoản';
  else $('a-nd').value = '';
}
function submitAdd() {
  const type = currentType();
  const rec = {
    loai: type, ngay: $('a-ngay').value, tv: $('a-tv').value, nguon: $('a-nguon').value,
    den: $('a-den').value, tien: parseMoney($('a-tien').value), hm: $('a-hm').value,
    nd: $('a-nd').value.trim(), gc: $('a-gc').value.trim()
  };
  let ok = true;
  if (!rec.ngay) { showInputError('a-ngay'); ok = false; }
  if (!rec.tien) { showInputError('a-tien'); ok = false; }
  if (type === 'Chuyển' && rec.den === rec.nguon) { showInputError('a-den'); ok = false; }
  if (type !== 'Chuyển' && !rec.hm) { showInputError('a-hm'); ok = false; }
  if (!editingId && type === 'Thu' && rec.hm === 'Vay nợ') {
    rec.no = { chuNo: $('a-chuno').value.trim(), hanTra: $('a-hantra').value, dieuKien: $('a-dieukien').value.trim() };
    if (!rec.no.chuNo) { showInputError('a-chuno'); ok = false; }
    if (!rec.nd) rec.nd = rec.no.chuNo;
  }
  if (!rec.nd) { showInputError('a-nd'); ok = false; }
  if (!ok) return;
  showLoading();
  if (editingId) {
    call('updateTransaction', { id: editingId, rec: rec }).then(d => {
      addModal.hide(); render(d); hideLoading(); showToast('Đã sửa giao dịch #' + editingId + ' ✔');
    }).catch(handleError);
    return;
  }
  call('addTransaction', { rec: rec }).then(d => {
    addModal.hide(); render(d); hideLoading();
    showToast(type === 'Thu' && rec.hm === 'Vay nợ' ? 'Đã ghi khoản vay và thêm vào mục Vay nợ ✔' : 'Đã ghi giao dịch ✔');
  }).catch(handleError);
}

/* ============ TRẢ NỢ ============ */
function openPay(ma) {
  currentDebt = DATA.debts.find(x => x.ma === ma); if (!currentDebt) return;
  $('p-title').innerText = currentDebt.ma + ' · ' + currentDebt.nd;
  $('p-total').innerText = fmt(currentDebt.soTien);
  $('p-paid').innerText = fmt(currentDebt.daTra);
  $('p-remain').innerText = fmt(currentDebt.conLai);
  $('p-tien').value = ''; $('p-gc').value = ''; $('p-preview').innerText = '';
  fillSelect('p-nguon', DATA.sources); $('p-nguon').value = 'Tiền tài khoản';
  fillSelect('p-tv', DATA.members); $('p-tv').value = DATA.members.indexOf(DATA.user) >= 0 ? DATA.user : DATA.members[0];
  $('p-ngay').value = DATA.today;
  payModal.show();
}
function payAll() { $('p-tien').value = currentDebt.conLai.toLocaleString('vi-VN'); payPreview(); }
function payPreview() {
  const v = parseMoney($('p-tien').value), left = currentDebt.conLai - v;
  $('p-preview').innerHTML = !v ? '' : left < 0 ? '<span class="text-danger fw-bold">Số tiền lớn hơn số nợ còn lại!</span>'
    : left === 0 ? '<span class="text-success fw-bold">Trả hết, khoản nợ sẽ chuyển sang "Đã hoàn thành" 🎉</span>'
    : `Sau lần này còn nợ: <b>${fmt(left)}</b>`;
}
function submitPay() {
  const p = { ma: currentDebt.ma, tien: parseMoney($('p-tien').value), nguon: $('p-nguon').value,
              ngay: $('p-ngay').value, tv: $('p-tv').value, gc: $('p-gc').value.trim() };
  if (!p.tien || p.tien > currentDebt.conLai) return showInputError('p-tien');
  if (!p.ngay) return showInputError('p-ngay');
  if (!confirm(`Xác nhận trả ${fmt(p.tien)} cho khoản "${currentDebt.nd}" từ ${p.nguon}?`)) return;
  showLoading();
  call('payDebt', { p: p }).then(d => {
    payModal.hide(); render(d); hideLoading(); showToast('Đã ghi trả nợ ✔');
  }).catch(handleError);
}

/* ============ SỬA / XÓA GIAO DỊCH (Quản trị) ============ */
function setTypeLock(lock) {
  ['t-thu', 't-chi', 't-chuyen'].forEach(id => $(id).disabled = lock);
  $('a-hm').disabled = lock;
}
function editTx() {
  const t = TX_BY_ID[currentDetailId]; if (!t) return;
  detailModal.hide();
  editingId = t.id;
  $('add-title').innerText = 'Sửa giao dịch #' + t.id;
  $('t-' + (t.loai === 'Thu' ? 'thu' : t.loai === 'Chuyển' ? 'chuyen' : 'chi')).checked = true;
  fillSelect('a-tv', DATA.members.indexOf(t.tv) >= 0 ? DATA.members : DATA.members.concat([t.tv]));
  fillSelect('a-nguon', DATA.sources); fillSelect('a-den', DATA.sources);
  setTypeLock(false);
  onTypeChange();
  $('a-ngay').value = t.d; $('a-tv').value = t.tv; $('a-nguon').value = t.nguon;
  if (t.loai === 'Chuyển') $('a-den').value = t.den;
  else { if (![...$('a-hm').options].some(o => o.value === t.hm)) $('a-hm').insertAdjacentHTML('beforeend', `<option>${esc(t.hm)}</option>`); $('a-hm').value = t.hm; }
  $('a-tien').value = t.tien.toLocaleString('vi-VN');
  $('a-nd').value = t.nd; $('a-gc').value = t.gc;
  ['a-chuno', 'a-hantra', 'a-dieukien'].forEach(id => $(id).value = '');
  onCategoryChange();
  setTypeLock(!!t.ma);       // giao dịch gắn khoản nợ: không đổi loại, hạng mục
  addModal.show();
}
function deleteTx() {
  const t = TX_BY_ID[currentDetailId]; if (!t) return;
  let msg = `Xóa giao dịch #${t.id}: ${t.loai} ${fmt(t.tien)} - "${t.nd}"?`;
  if (t.ma && t.loai === 'Thu') msg += `\n\nĐây là khoản vay ${t.ma}, khoản nợ này cũng sẽ bị xóa.`;
  if (!confirm(msg + '\n\nKhông hoàn tác được.')) return;
  showLoading();
  call('deleteTransaction', { id: t.id }).then(d => {
    detailModal.hide(); render(d); hideLoading(); showToast('Đã xóa giao dịch #' + t.id);
  }).catch(handleError);
}

/* ============ QUẢN LÝ TÀI KHOẢN (Quản trị) ============ */
function renderAccounts() {
  if (!DATA.accounts) { $('acc-body').innerHTML = ''; return; }
  const me = DATA.me.username.toLowerCase();
  const opt = (list, v) => list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const stColor = st => st === 'Hoạt động' ? 'text-green' : st === 'Chờ duyệt' ? 'text-warning-custom' : 'text-red';
  const list = DATA.accounts.slice().sort((a, b) => (a.trangThai === 'Chờ duyệt' ? -1 : 0) - (b.trangThai === 'Chờ duyệt' ? -1 : 0));
  $('acc-body').innerHTML = list.map(a => {
    const isMe = a.username.toLowerCase() === me;
    const u = esc(a.username).replace(/'/g, '&#39;');
    return `<tr>
      <td class="fw-bold">${esc(a.username)} ${isMe ? '<span class="badge bg-primary ms-1">Bạn</span>' : ''}</td>
      <td>${esc(a.ten)}</td>
      <td><select class="form-select form-select-sm" onchange="saveAccount('${u}', {quyen: this.value}, this)">${opt(DATA.roles, a.quyen)}</select></td>
      <td><select class="form-select form-select-sm fw-bold ${stColor(a.trangThai)}" onchange="saveAccount('${u}', {trangThai: this.value}, this)">${opt(DATA.statuses, a.trangThai)}</select></td>
      <td class="small text-secondary">${esc(a.ngayTao)}</td>
      <td class="small text-secondary">${esc(a.lanCuoi) || '—'}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-info" onclick="resetPass('${u}')" title="Đặt lại mật khẩu"><i class="fa-solid fa-key"></i></button>
        ${isMe ? '' : `<button class="btn btn-sm btn-outline-danger ms-1" onclick="removeAccount('${u}')" title="Xóa tài khoản"><i class="fa-solid fa-trash"></i></button>`}
      </td></tr>`;
  }).join('');
}
function saveAccount(username, changes, el) {
  showLoading();
  call('updateAccount', { username: username, changes: changes }).then(d => {
    render(d); hideLoading(); showToast('Đã lưu tài khoản ' + username + ' ✔');
  }).catch(err => { handleError(err); renderAccounts(); });
}
function resetPass(username) {
  const p = prompt('Nhập mật khẩu mới cho "' + username + '" (ít nhất 6 ký tự):');
  if (p === null) return;
  if (p.length < 6) return alert('Mật khẩu phải có ít nhất 6 ký tự.');
  showLoading();
  call('resetPassword', { username: username, newPassword: p }).then(d => {
    render(d); hideLoading(); showToast('Đã đặt lại mật khẩu cho ' + username + ' ✔');
  }).catch(handleError);
}
function removeAccount(username) {
  if (!confirm('Xóa hẳn tài khoản "' + username + '"? Không hoàn tác được.')) return;
  showLoading();
  call('deleteAccount', { username: username }).then(d => {
    render(d); hideLoading(); showToast('Đã xóa tài khoản ' + username);
  }).catch(handleError);
}

/* ============ CHUYỂN MỤC & Ô GÓC PHẢI ============ */
const PAGE_INFO = {
  1: ['Trang chủ', 'Tổng quan tiền nhà mình'],
  2: ['Giao dịch', 'Toàn bộ khoản thu, chi và chuyển nguồn'],
  3: ['Kế hoạch', 'Lương, chi bắt buộc và khoản hàng năm'],
  4: ['Vay nợ', 'Các khoản vay và lịch sử trả nợ'],
  5: ['Tài khoản', 'Duyệt tài khoản mới và cấp quyền']
};
function switchTab(i) {
  for (let k = 1; k <= 5; k++) {
    $('btn-tab-' + k).classList.toggle('active', k === i);
    $('view-' + k).style.display = k === i ? 'block' : 'none';
  }
  $('page-title').innerText = PAGE_INFO[i][0];
  $('page-sub').innerText = PAGE_INFO[i][1];
  toggleSidebar(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
// Mở / đóng sidebar trên điện thoại
function toggleSidebar(force) {
  const sb = $('sidebar'); if (!sb) return;
  const open = typeof force === 'boolean' ? force : !sb.classList.contains('open');
  sb.classList.toggle('open', open);
  document.querySelector('.sidebar-backdrop').classList.toggle('show', open);
}
function toggleWidget() {
  const w = $('money-widget'); w.classList.toggle('mini');
  $('w-toggle-icon').className = w.classList.contains('mini') ? 'fa-solid fa-plus' : 'fa-solid fa-minus';
}

/* ============ KHỞI ĐỘNG ============ */
window.addEventListener('load', () => {
  addModal = new bootstrap.Modal($('addModal'));
  payModal = new bootstrap.Modal($('payModal'));
  detailModal = new bootstrap.Modal($('detailModal'));
  passModal = new bootstrap.Modal($('passModal'));
  applyHelp();
  toast = new bootstrap.Toast($('toast'), { delay: 2500 });
  const saved = load('gdkh_token');
  if (saved) {
    TOKEN = saved; showLoading();
    call('getAll').then(d => { showMain(); render(d); hideLoading(); })
      .catch(err => { hideLoading(); showLogin(''); });
  }
});