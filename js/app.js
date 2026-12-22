/* Gia đình Khánh Huyền siêu cấp VIP pro - xử lý trang web */
/* ============ BIẾN CHUNG ============ */
let TOKEN = null;
let DATA = null;          // toàn bộ dữ liệu từ máy chủ
let TX_BY_ID = {};
let currentDebt = null;
let addModal, payModal, detailModal, passModal, dsModal, huModal, toast;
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
  let j;
  try { j = await res.json(); }
  catch (e) { throw new Error('Máy chủ trả lời không đúng. Đợi một chút rồi thử lại.'); }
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

// keepSession = true: hiện màn hình đăng nhập nhưng vẫn nhớ phiên cũ (dùng khi chỉ bị lỗi mạng)
function showLogin(msg, keepSession) {
  TOKEN = null;
  if (!keepSession) store('gdkh_token', null);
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
  switchTab(0);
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
  const coSCT = d.features.some(f => f.ma === 'so-chi-tieu' && f.coQuyen);
  document.body.classList.toggle('has-sct', coSCT);
  const coDS = d.features.some(f => f.ma === 'danh-sach' && f.coQuyen);
  document.body.classList.toggle('has-ds', coDS);
  const cur = currentTab();
  document.body.classList.toggle('has-hu', !!d.hoanUng);   // máy chủ chỉ gửi phần này cho Quản trị
  if ((role !== 'Quản trị' && cur === 5) || (!coSCT && cur >= 1 && cur <= 4) || (!coDS && cur === 6)) switchTab(0);
  renderDs();
  renderPortal();

  const tk = d.balances['Tiền tài khoản'] || 0, tm = d.balances['Tiền mặt'] || 0;
  // Ô góc phải
  $('w-tk').innerText = fmt(tk); $('w-tk').className = 'w-val ' + colorClass(tk);
  $('w-tm').innerText = fmt(tm); $('w-tm').className = 'w-val ' + colorClass(tm);
  $('w-no').innerText = fmt(d.debtTotal);
  // Trang chủ
  setHero('home-tong', d.tongTien); setHero('home-tk', tk); setHero('home-tm', tm);
  renderRecent();
  // Bộ lọc
  fillSelect('f-member', d.members, 'Tất cả');  // tên thành viên đã có trong giao dịch + tài khoản
  const months = [...new Set(d.tx.map(t => t.d.slice(0, 7)))].sort().reverse();
  const mSel = $('f-month'), keep = mSel.value;
  mSel.innerHTML = '<option value="">-- Tất cả --</option>' + months.map(m => `<option value="${m}">Tháng ${m.slice(5)}/${m.slice(0, 4)}</option>`).join('');
  mSel.value = keep;
  applyFilter();
  renderPlan();
  renderDebts();
  renderAccounts();
  renderHu();
}
/* ============ TRANG CHỦ CHÍNH ============ */
const FEATURE_INFO = {
  'so-chi-tieu': { icon: 'fa-wallet', desc: 'Ghi thu chi, chuyển nguồn, theo dõi số dư, kế hoạch và vay nợ của gia đình.', tab: 1 },
  'danh-sach': { icon: 'fa-address-book', desc: 'Ghi nhớ các tài khoản của bạn: loại, tên tài khoản, mật khẩu (hiện đảo ngược), ghi chú.', tab: 6 }
};
function renderPortal() {
  $('portal-name').innerText = DATA.user;
  let html = DATA.features.map(f => {
    const info = FEATURE_INFO[f.ma] || { icon: 'fa-star', desc: '', tab: 0 };
    let stats = '';
    if (f.ma === 'so-chi-tieu' && f.coQuyen) {
      stats = `<div class="feature-stats">
        <span class="feature-stat">Tổng tiền <b class="${colorClass(DATA.tongTien)}">${fmt(DATA.tongTien)}</b></span>
        <span class="feature-stat">Nợ còn <b class="text-warning-custom">${fmt(DATA.debtTotal)}</b></span>
        <span class="feature-stat"><b>${DATA.tx.length}</b> giao dịch</span></div>`;
    }
    if (f.ma === 'danh-sach' && f.coQuyen) {
      stats = `<div class="feature-stats"><span class="feature-stat"><b>${DATA.ds.length}</b> tài khoản đã lưu</span></div>`;
    }
    return `<div class="col-md-6 col-xl-4">
      <button class="feature-tile ${f.coQuyen ? '' : 'locked'}" ${f.coQuyen ? `onclick="switchTab(${info.tab})"` : 'disabled'}>
        ${f.coQuyen ? '' : '<i class="fa-solid fa-lock feature-lock" title="Chưa được cấp quyền"></i>'}
        <div class="feature-icon"><i class="fa-solid ${info.icon}"></i></div>
        <div><div class="feature-name">${esc(f.ten)}</div><div class="feature-desc">${esc(info.desc)}</div></div>
        ${stats}
        <div class="feature-open">${f.coQuyen ? 'Mở ' + esc(f.ten) + ' <i class="fa-solid fa-arrow-right ms-1"></i>' : '<i class="fa-solid fa-lock me-1"></i>Chưa được cấp quyền'}</div>
      </button></div>`;
  }).join('');
  if (DATA.accounts) {
    const pending = DATA.accounts.filter(a => a.trangThai === 'Chờ duyệt').length;
    html += `<div class="col-md-6 col-xl-4">
      <button class="feature-tile" onclick="switchTab(5)">
        <div class="feature-icon admin"><i class="fa-solid fa-users-gear"></i></div>
        <div><div class="feature-name">Quản lý tài khoản</div><div class="feature-desc">Tạo tài khoản, duyệt đăng ký, đặt biệt danh, cấp quyền và cấp tính năng.</div></div>
        <div class="feature-stats"><span class="feature-stat"><b>${DATA.accounts.length}</b> tài khoản</span>
          ${pending ? `<span class="feature-stat text-warning-custom"><b>${pending}</b> chờ duyệt</span>` : ''}</div>
        <div class="feature-open">Mở quản lý <i class="fa-solid fa-arrow-right ms-1"></i></div>
      </button></div>`;
  }
  $('feature-grid').innerHTML = html;
}

function setHero(id, n) {
  const el = $(id); el.innerText = Number(n || 0).toLocaleString('vi-VN');
  el.classList.toggle('neg', Number(n) < 0); el.classList.toggle('pos', Number(n) >= 0);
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
  // Phần 1: số dư từng nguồn (Tiền tài khoản, Tiền mặt)
  html += '<h6 class="fw-bold mb-2"><i class="fa-solid fa-chart-line me-1 text-primary"></i>Số dư từng nguồn sau giao dịch</h6>';
  Object.keys(t.sau).forEach(k => {
    const b = t.truoc[k] || 0, a = t.sau[k] || 0, diff = a - b;
    const icon = k === 'Tiền mặt' ? 'fa-money-bill-wave' : 'fa-building-columns';
    html += `<div class="bal-row ${diff ? '' : 'bal-same'}">
      <span class="fw-semibold"><i class="fa-solid ${icon} me-2"></i>${esc(k)}</span>
      <span class="bal-nums">${diff ? `<span class="bal-old">${fmt(b)}</span> <i class="fa-solid fa-arrow-right mx-1 text-secondary"></i> ` : ''}<b class="${colorClass(a)}">${fmt(a)}</b>
        <span class="bal-diff ${diff > 0 ? 'text-green' : diff < 0 ? 'text-red' : 'text-secondary'}">${diff ? fmtSign(diff) : 'không đổi'}</span></span></div>`;
  });
  // Phần 2: tổng tiền, tách thành khối đậm riêng để không nhầm với từng nguồn
  const tb = Object.values(t.truoc).reduce((s, v) => s + v, 0), ta = totalAfter(t);
  html += `<div class="bal-total">
    <div class="bal-total-label"><i class="fa-solid fa-wallet me-2"></i>Tổng tiền <span>(cộng tất cả nguồn)</span></div>
    <div class="bal-total-val ${ta < 0 ? 'neg' : 'pos'}">${fmt(ta)}</div>
    <div class="bal-total-sub">${ta - tb ? `Trước đó ${fmt(tb)} · thay đổi ${fmtSign(ta - tb)}` : 'Không đổi, vì chỉ chuyển giữa các nguồn'}</div></div>`;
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
let showDoneDebts = false;
function toggleDoneDebts() { showDoneDebts = !showDoneDebts; renderDebts(); }
function renderDebts() {
  const all = DATA.debts.slice().sort((a, b) => (b.conLai > 0) - (a.conLai > 0) || b.ma.localeCompare(a.ma));
  const doneCount = all.filter(x => x.conLai <= 0).length;
  const list = showDoneDebts ? all : all.filter(x => x.conLai > 0);
  $('btn-done-toggle').innerHTML = !doneCount ? '' : showDoneDebts
    ? '<i class="fa-solid fa-eye-slash me-2"></i>Ẩn các khoản đã trả xong'
    : `<i class="fa-solid fa-eye me-2"></i>Xem lại ${doneCount} khoản đã trả xong`;
  $('debt-total').innerText = fmt(DATA.debtTotal);
  $('debt-open').innerText = all.filter(x => x.conLai > 0).length;
  if (!list.length) { $('debt-list').innerHTML = '<div class="col-12"><div class="card-custom text-center p-4 fw-bold text-green">Không còn khoản nợ nào 🎉</div></div>'; return; }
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

/* ============ THÊM / SỬA GIAO DỊCH ============ */
let txLocked = false;      // giao dịch gắn khoản nợ: khóa loại và hạng mục

// Ghi mới: hiện tên người đang đăng nhập. Sửa (Quản trị): hiện ô chọn người thực hiện.
function setWho(editing, name) {
  $('lbl-who').innerText = editing ? 'Người thực hiện' : 'Người ghi';
  $('a-who-box').style.display = editing ? 'none' : '';
  $('a-tv').style.display = editing ? '' : 'none';
  $('a-who').innerText = name || '—';
  if (editing) {
    const list = DATA.members.indexOf(name) < 0 && name ? [name].concat(DATA.members) : DATA.members;
    fillSelect('a-tv', list); $('a-tv').value = name;
  }
}

function openAdd(type, hm) {
  if (!DATA) return;
  editingId = null;
  $('add-title').innerText = 'Thêm giao dịch';
  $('add-btn-text').innerText = 'Ghi khoản';
  setWho(false, DATA.user);
  setTypeLock(false);
  $('t-' + (type === 'Thu' ? 'thu' : type === 'Chuyển' ? 'chuyen' : 'chi')).checked = true;
  $('a-ngay').value = DATA.today;
  $('a-nguon').value = DATA.sources[0];
  $('a-hm').value = '';
  ['a-tien', 'a-nd', 'a-gc', 'a-chuno', 'a-hantra', 'a-dieukien'].forEach(id => $(id).value = '');
  onTypeChange();
  if (hm) pickCategory(hm);
  addModal.show();
}
function currentType() { return document.querySelector('input[name="addType"]:checked').value; }

function addAmount(v) {
  $('a-tien').value = (parseMoney($('a-tien').value) + v).toLocaleString('vi-VN');
}

// Vẽ các thẻ chọn nguồn tiền (có số dư hiện tại)
function renderSources() {
  const card = (src, field) => {
    const bal = DATA.balances[src] || 0;
    const active = $(field).value === src;
    return `<button type="button" class="src-card ${active ? 'active' : ''}" onclick="pickSource('${field}', '${esc(src)}')">
      <div class="src-name">${esc(src)}</div>
      <div class="src-bal ${colorClass(bal)}">${bal.toLocaleString('vi-VN')}</div>
      <span class="src-check"><i class="fa-solid fa-check"></i></span></button>`;
  };
  $('src-from').innerHTML = DATA.sources.map(x => card(x, 'a-nguon')).join('');
  $('src-to').innerHTML = DATA.sources.map(x => card(x, 'a-den')).join('');
}
function pickSource(field, src) {
  $(field).value = src;
  if (currentType() === 'Chuyển') {          // Từ nguồn và Sang nguồn luôn khác nhau
    const other = DATA.sources.find(x => x !== src) || '';
    if (field === 'a-nguon' && $('a-den').value === src) $('a-den').value = other;
    if (field === 'a-den' && $('a-nguon').value === src) $('a-nguon').value = other;
    autoTransferText();
  }
  renderSources();
}

// Vẽ các nút hạng mục theo loại Thu / Chi
function renderCategories() {
  const type = currentType();
  const keepDebt = editingId && TX_BY_ID[editingId] && TX_BY_ID[editingId].hm === 'Vay nợ';
  let cats = DATA.categories.filter(c => c.apDung.indexOf(type) >= 0 && (keepDebt || !(type === 'Chi' && c.ten === 'Vay nợ'))).map(c => c.ten);
  const cur = $('a-hm').value;
  if (cur && cats.indexOf(cur) < 0 && editingId) cats.push(cur);
  $('hm-chips').innerHTML = cats.map(c => `<button type="button" class="chip ${c === cur ? 'active' : ''}" ${txLocked ? 'disabled' : ''}
      data-hm="${esc(c)}" onclick="pickCategory(this.dataset.hm)">${esc(c)}</button>`).join('');
}
function pickCategory(c) {
  $('a-hm').value = c;
  renderCategories();
  onCategoryChange();
}

function onTypeChange() {
  const type = currentType();
  const isTransfer = type === 'Chuyển';
  $('wrap-den').style.display = isTransfer ? '' : 'none';
  $('wrap-hm').style.display = isTransfer ? 'none' : '';
  $('lbl-nguon').innerText = isTransfer ? 'Từ nguồn' : 'Nguồn tiền';
  $('hint-chi-no').style.display = type === 'Chi' ? '' : 'none';
  if (isTransfer) {
    if (!$('a-nguon').value) $('a-nguon').value = DATA.sources[0];
    if (!$('a-den').value || $('a-den').value === $('a-nguon').value) $('a-den').value = DATA.sources.find(x => x !== $('a-nguon').value) || '';
    autoTransferText();
  } else {
    if (/^(Rút tiền tài khoản|Nộp tiền mặt)/.test($('a-nd').value)) $('a-nd').value = '';
    // hạng mục cũ không hợp với loại mới thì bỏ chọn
    const ok = DATA.categories.some(c => c.ten === $('a-hm').value && c.apDung.indexOf(type) >= 0);
    if (!ok && !editingId) $('a-hm').value = '';
  }
  renderSources();
  renderCategories();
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
}
function submitAdd() {
  const type = currentType();
  const rec = {
    loai: type, ngay: $('a-ngay').value, nguon: $('a-nguon').value,
    den: $('a-den').value, tien: parseMoney($('a-tien').value), hm: $('a-hm').value,
    nd: $('a-nd').value.trim(), gc: $('a-gc').value.trim()
  };
  let ok = true;
  if (!rec.tien) { showInputError('a-tien'); ok = false; }
  if (!rec.ngay) { showInputError('a-ngay'); ok = false; }
  if (type === 'Chuyển' && (!rec.den || rec.den === rec.nguon)) { alert('Hãy chọn nguồn chuyển đến khác nguồn chuyển đi.'); ok = false; }
  if (type !== 'Chuyển' && !rec.hm) { $('hm-chips').classList.add('input-error-box'); setTimeout(() => $('hm-chips').classList.remove('input-error-box'), 2500); ok = false; }
  if (!editingId && type === 'Thu' && rec.hm === 'Vay nợ') {
    rec.no = { chuNo: $('a-chuno').value.trim(), hanTra: $('a-hantra').value, dieuKien: $('a-dieukien').value.trim() };
    if (!rec.no.chuNo) { showInputError('a-chuno'); ok = false; }
    if (!rec.nd) rec.nd = rec.no.chuNo;
  }
  if (!rec.nd) { showInputError('a-nd'); ok = false; }
  if (!ok) return;
  showLoading();
  if (editingId) {
    rec.tv = $('a-tv').value;
    call('updateTransaction', { id: editingId, rec: rec }).then(d => {
      addModal.hide(); render(d); hideLoading(); showToast('Đã sửa giao dịch #' + editingId + ' ✔');
    }).catch(handleError);
    return;
  }
  const huBefore = (DATA.hoanUng || []).length;
  call('addTransaction', { rec: rec }).then(d => {
    addModal.hide(); render(d); hideLoading();
    showToast((d.hoanUng || []).length > huBefore ? 'Đã ghi. Quỹ đang âm nên khoản này đã vào Hoàn tiền ứng ✔' : type === 'Thu' && rec.hm === 'Vay nợ' ? 'Đã ghi khoản vay và thêm vào mục Vay nợ ✔' : 'Đã ghi giao dịch ✔');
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
              ngay: $('p-ngay').value, gc: $('p-gc').value.trim() };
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
  txLocked = lock;
  ['t-thu', 't-chi', 't-chuyen'].forEach(id => $(id).disabled = lock);
}
function editTx() {
  const t = TX_BY_ID[currentDetailId]; if (!t) return;
  detailModal.hide();
  editingId = t.id;
  $('add-title').innerText = 'Sửa giao dịch #' + t.id;
  $('add-btn-text').innerText = 'Lưu thay đổi';
  setWho(true, t.tv);
  setTypeLock(false);
  $('t-' + (t.loai === 'Thu' ? 'thu' : t.loai === 'Chuyển' ? 'chuyen' : 'chi')).checked = true;
  $('a-ngay').value = t.d; $('a-nguon').value = t.nguon; $('a-den').value = t.den || '';
  $('a-hm').value = t.loai === 'Chuyển' ? '' : t.hm;
  $('a-tien').value = t.tien.toLocaleString('vi-VN');
  ['a-chuno', 'a-hantra', 'a-dieukien'].forEach(id => $(id).value = '');
  setTypeLock(!!t.ma);       // giao dịch gắn khoản nợ: không đổi loại, hạng mục
  onTypeChange();
  $('a-nd').value = t.nd; $('a-gc').value = t.gc;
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
  if (!$('na-features').dataset.ready) {    // ô chọn tính năng khi tạo tài khoản (mặc định tick hết)
    $('na-features').innerHTML = DATA.allFeatures.map(f => `<label class="feat-chk"><input type="checkbox" value="${f.ma}" checked>${esc(f.ten)}</label>`).join('');
    $('na-features').dataset.ready = '1';
  }
  const me = DATA.me.username.toLowerCase();
  const opt = (list, v) => list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const stColor = st => st === 'Hoạt động' ? 'text-green' : st === 'Chờ duyệt' ? 'text-warning-custom' : 'text-red';
  const list = DATA.accounts.slice().sort((a, b) => (a.trangThai === 'Chờ duyệt' ? -1 : 0) - (b.trangThai === 'Chờ duyệt' ? -1 : 0));
  $('acc-body').innerHTML = list.map(a => {
    const isMe = a.username.toLowerCase() === me;
    const u = esc(a.username).replace(/'/g, '&#39;');
    return `<tr>
      <td class="fw-bold">${esc(a.username)} ${isMe ? '<span class="badge bg-primary ms-1">Bạn</span>' : ''}</td>
      <td><input class="form-control form-control-sm nick-input" value="${esc(a.ten)}" title="Biệt danh hiển thị - sửa xong bấm Enter hoặc bấm ra ngoài"
          onkeydown="if(event.key==='Enter')this.blur()" onchange="saveAccount('${u}', {ten: this.value}, this)"></td>
      <td><select class="form-select form-select-sm" onchange="saveAccount('${u}', {quyen: this.value}, this)">${opt(DATA.roles, a.quyen)}</select></td>
      <td><select class="form-select form-select-sm fw-bold ${stColor(a.trangThai)}" onchange="saveAccount('${u}', {trangThai: this.value}, this)">${opt(DATA.statuses, a.trangThai)}</select></td>
      <td>${a.quyen === 'Quản trị' ? '<span class="small text-secondary">Tất cả (Quản trị)</span>'
          : DATA.allFeatures.map(f => `<label class="feat-chk"><input type="checkbox" ${a.tinhNang.indexOf(f.ma) >= 0 ? 'checked' : ''}
              onchange="saveFeature('${u}', '${f.ma}', this.checked)">${esc(f.ten)}</label>`).join('')}</td>
      <td class="small text-secondary">${esc(a.ngayTao)}</td>
      <td class="small text-secondary">${esc(a.lanCuoi) || '—'}</td>
      <td class="text-end text-nowrap">
        ${a.trangThai === 'Chờ duyệt' ? `<button class="btn btn-sm btn-success fw-bold me-1" onclick="approveAccount('${u}')"><i class="fa-solid fa-check me-1"></i>Duyệt</button>` : ''}
        <button class="btn btn-sm btn-outline-info" onclick="resetPass('${u}')" title="Đặt lại mật khẩu"><i class="fa-solid fa-key"></i></button>
        ${isMe ? '' : `<button class="btn btn-sm btn-outline-danger ms-1" onclick="removeAccount('${u}')" title="Xóa tài khoản"><i class="fa-solid fa-trash"></i></button>`}
      </td></tr>`;
  }).join('');
}
function createAccount() {
  const acc = { username: $('na-user').value.trim(), ten: $('na-ten').value.trim(), password: $('na-pass').value,
                quyen: $('na-quyen').value, trangThai: $('na-tt').value,
                tinhNang: [...document.querySelectorAll('#na-features input:checked')].map(x => x.value) };
  if (!acc.username) return showInputError('na-user');
  if (!acc.ten) return showInputError('na-ten');
  if (acc.password.length < 6) return showInputError('na-pass');
  showLoading();
  call('createAccount', { acc: acc }).then(d => {
    ['na-user', 'na-ten', 'na-pass'].forEach(id => $(id).value = '');
    document.querySelectorAll('#na-features input').forEach(x => x.checked = true);
    render(d); hideLoading(); showToast('Đã tạo tài khoản ' + acc.username + ' ✔');
  }).catch(handleError);
}
function saveFeature(username, ma, on) {
  const acc = DATA.accounts.find(a => a.username === username); if (!acc) return;
  const list = acc.tinhNang.filter(x => x !== ma).concat(on ? [ma] : []);
  saveAccount(username, { tinhNang: list });
}
function saveAccount(username, changes, el) {
  showLoading();
  call('updateAccount', { username: username, changes: changes }).then(d => {
    render(d); hideLoading(); showToast('Đã lưu tài khoản ' + username + ' ✔');
  }).catch(err => { handleError(err); renderAccounts(); });
}
function approveAccount(username) {
  if (!confirm('Duyệt cho tài khoản "' + username + '" hoạt động?\n\nSau khi duyệt, nhớ chọn Quyền và tích Tính năng cho tài khoản này.')) return;
  saveAccount(username, { trangThai: 'Hoạt động' });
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
  0: ['Trang chủ chính', 'Các tính năng của gia đình'],
  1: ['Sổ chi tiêu', 'Tổng quan tiền nhà mình'],
  2: ['Sổ chi tiêu · Giao dịch', 'Toàn bộ khoản thu, chi và chuyển nguồn'],
  3: ['Sổ chi tiêu · Kế hoạch', 'Lương, chi bắt buộc và khoản hàng năm'],
  4: ['Sổ chi tiêu · Vay nợ', 'Các khoản vay và lịch sử trả nợ'],
  5: ['Quản lý tài khoản', 'Tạo, duyệt tài khoản và cấp quyền tính năng'],
  6: ['Danh sách tài khoản', 'Tài khoản bạn đã lưu · chỉ mình bạn xem được']
};
function currentTab() {
  for (let k = 0; k <= 6; k++) if ($('view-' + k).style.display !== 'none') return k;
  return 0;
}
function switchTab(i) {
  for (let k = 0; k <= 6; k++) {
    $('btn-tab-' + k).classList.toggle('active', k === i);
    $('view-' + k).style.display = k === i ? 'block' : 'none';
  }
  document.body.classList.toggle('in-sct', i >= 1 && i <= 4);   // ô Ví và nút + chỉ hiện trong Sổ chi tiêu
  $('page-title').innerText = PAGE_INFO[i][0];
  $('page-sub').innerText = PAGE_INFO[i][1];
  toggleHuFull(false);      // rời trang hoặc mở lại Tổng quan thì khung Hoàn tiền ứng thu gọn
  toggleSidebar(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
// Thu gọn / mở rộng nhóm menu (nhớ lựa chọn)
function toggleGroup(g, force) {
  const nav = document.querySelector('.sb-nav');
  const on = typeof force === 'boolean' ? force : !nav.classList.contains('collapsed-' + g);
  nav.classList.toggle('collapsed-' + g, on);
  store('gdkh_grp_' + g, on ? '1' : '0');
}

/* ============ DANH SÁCH TÀI KHOẢN ============ */
let dsType = '';
let dsEditing = null;
function renderDs() {
  if (!DATA || !DATA.ds) return;
  const types = [...new Set(DATA.ds.map(x => x.loai))].sort((a, b) => a.localeCompare(b, 'vi'));
  if (dsType && types.indexOf(dsType) < 0) dsType = '';
  $('ds-types').innerHTML = !types.length ? '' : [''].concat(types).map(t =>
    `<button type="button" class="chip ${t === dsType ? 'active' : ''}" data-loai="${esc(t)}" onclick="dsType=this.dataset.loai;renderDs()">${t ? esc(t) : 'Tất cả'} (${t ? DATA.ds.filter(x => x.loai === t).length : DATA.ds.length})</button>`).join('');
  $('ds-loai-list').innerHTML = types.map(t => `<option value="${esc(t)}">`).join('');
  const q = norm($('ds-search').value.trim());
  const list = DATA.ds.filter(x => (!dsType || x.loai === dsType) && (!q || norm([x.loai, x.tenTk, x.ghiChu].join(' ')).indexOf(q) >= 0))
    .sort((a, b) => a.loai.localeCompare(b.loai, 'vi') || a.tenTk.localeCompare(b.tenTk, 'vi'));
  $('ds-list').innerHTML = list.length ? list.map(x => `<div class="col-md-6 col-xl-4"><div class="ds-card">
      <div class="d-flex justify-content-between align-items-start"><span class="ds-type">${esc(x.loai)}</span>
        <span class="small text-secondary">${esc(x.ngaySua)}</span></div>
      <div><div class="ds-field">Tên tài khoản</div>
        <div class="ds-value">${esc(x.tenTk)}<button class="ds-copy" title="Sao chép tên tài khoản" onclick="copyText(DATA.ds.find(d=>d.id===${x.id}).tenTk)"><i class="fa-regular fa-copy"></i></button></div></div>
      <div><div class="ds-field">Mật khẩu <span class="text-lowercase fw-normal">(đảo ngược)</span></div>
        <div class="ds-value"><span class="ds-pw">${esc(x.matKhauNguoc)}</span></div></div>
      ${x.ghiChu ? `<div><div class="ds-field">Ghi chú</div><div class="ds-note">${esc(x.ghiChu)}</div></div>` : ''}
      <div class="ds-actions">
        <button class="btn btn-sm btn-outline-primary" onclick="openDs(${x.id})"><i class="fa-solid fa-pen me-1"></i>Sửa</button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteDs(${x.id})"><i class="fa-solid fa-trash"></i></button>
      </div></div></div>`).join('')
    : `<div class="col-12 text-center text-secondary py-4">${DATA.ds.length ? 'Không có tài khoản phù hợp.' : 'Chưa có tài khoản nào. Bấm "Thêm tài khoản" để bắt đầu.'}</div>`;
}
function copyText(t) {
  try { navigator.clipboard.writeText(t).then(() => showToast('Đã sao chép ✔')); } catch (e) { prompt('Sao chép:', t); }
}
function openDs(id) {
  const x = id ? DATA.ds.find(d => d.id === id) : null;
  dsEditing = x ? x.id : null;
  $('ds-title').innerText = x ? 'Sửa tài khoản' : 'Thêm tài khoản';
  $('ds-btn-text').innerText = x ? 'Lưu thay đổi' : 'Lưu vào danh sách';
  $('ds-loai').value = x ? x.loai : (dsType || '');
  $('ds-tentk').value = x ? x.tenTk : '';
  $('ds-matkhau').value = ''; $('ds-matkhau').type = 'password';
  $('ds-ghichu').value = x ? x.ghiChu : '';
  $('ds-matkhau').placeholder = x ? 'Để trống nếu giữ nguyên mật khẩu cũ' : 'Gõ mật khẩu thật';
  $('ds-pw-hint').innerText = x ? 'Để trống nếu không đổi mật khẩu. Mật khẩu thật không hiện lại ở đây.' : 'Gõ đúng mật khẩu thật, web sẽ tự hiển thị đảo ngược.';
  dsModal.show();
}
function submitDs() {
  const item = { id: dsEditing, loai: $('ds-loai').value.trim(), tenTk: $('ds-tentk').value.trim(),
                 matKhau: $('ds-matkhau').value, ghiChu: $('ds-ghichu').value.trim() };
  if (!item.loai) return showInputError('ds-loai');
  if (!item.tenTk) return showInputError('ds-tentk');
  if (!item.id && !item.matKhau) return showInputError('ds-matkhau');
  showLoading();
  call('dsSave', { item: item }).then(d => {
    dsModal.hide(); $('ds-matkhau').value = ''; render(d); hideLoading();
    showToast(item.id ? 'Đã lưu thay đổi ✔' : 'Đã thêm vào danh sách ✔');
  }).catch(handleError);
}
function deleteDs(id) {
  const x = DATA.ds.find(d => d.id === id); if (!x) return;
  if (!confirm(`Xóa tài khoản "${x.tenTk}" (${x.loai}) khỏi danh sách?`)) return;
  showLoading();
  call('dsDelete', { id: id }).then(d => { render(d); hideLoading(); showToast('Đã xóa'); }).catch(handleError);
}

/* ============ HOÀN TIỀN ỨNG (chỉ Quản trị) ============ */
let huEditing = null, showHuDone = false;
function huOpen(x) { return x.trangThai === 'Chờ duyệt' || x.trangThai === 'Đã duyệt'; }

// Các khoản Chi cũ trong đợt âm hiện tại mà chưa có trong danh sách (ghi trước khi có tính năng tự động)
function huSuggest() {
  if (!(DATA.tongTien < 0)) return [];
  const asc = sortedDesc().reverse();
  let start = asc.length;
  while (start > 0 && totalAfter(asc[start - 1]) < 0) start--;
  return asc.slice(start).filter(t => t.loai === 'Chi' && !DATA.hoanUng.some(x => x.txId === t.id))
    .map(t => ({ t: t, tien: t.tien }));
}

function renderHu() {
  if (!DATA.hoanUng) { ['hu-list', 'hu-goi-y', 'hu-done-toggle', 'hu-panel-body'].forEach(id => $(id).innerHTML = ''); toggleHuFull(false); return; }
  const open = DATA.hoanUng.filter(huOpen), done = DATA.hoanUng.filter(x => !huOpen(x));
  const positive = DATA.tongTien > 0;
  $('hu-con').innerText = fmt(open.reduce((s, x) => s + x.tien, 0));
  $('hu-nguoi-list').innerHTML = DATA.members.map(m => `<option value="${esc(m)}">`).join('');

  const sg = huSuggest();
  $('hu-goi-y').innerHTML = !sg.length ? '' : `<div class="hu-goi-y-box mb-3">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
      <h6 class="fw-bold m-0"><i class="fa-solid fa-clock-rotate-left me-2"></i>${sg.length} khoản chi cũ lúc quỹ âm, chưa có trong danh sách</h6>
      <button class="btn btn-warning btn-sm fw-bold" onclick="huAddOld()">Đưa tất cả vào</button></div>
    ${sg.map(g => `<div class="hu-goi-y-row"><span>${isoToVN(g.t.d)} · <b>${esc(g.t.tv)}</b> · ${esc(g.t.nd)} · <b class="text-red">${fmt(g.tien)}</b></span>
      <button class="btn btn-warning btn-sm fw-bold" onclick="huAddOld(${g.t.id})">Đưa vào</button></div>`).join('')}</div>`;

  $('hu-done-toggle').innerHTML = !done.length ? '' : showHuDone
    ? '<i class="fa-solid fa-eye-slash me-2"></i>Ẩn các khoản đã đóng'
    : `<i class="fa-solid fa-eye me-2"></i>Xem lại ${done.length} khoản đã đóng`;
  const list = open.concat(showHuDone ? done : []).sort((a, b) => huOpen(b) - huOpen(a) || b.id - a.id);
  $('hu-list').innerHTML = list.length ? list.map(x => {
    const isOpen = huOpen(x), duyet = x.trangThai === 'Đã duyệt', paid = x.trangThai === 'Đã trả';
    const canPay = duyet && positive;
    const badge = duyet ? 'bg-primary' : paid ? 'bg-success' : isOpen ? 'bg-warning text-dark' : 'bg-secondary';
    const label = paid ? 'Đã trả' : !duyet ? 'Đã trả (cần duyệt trước)' : !positive ? 'Đã trả (chờ tổng tiền dương)' : 'Đã trả';
    return `<div class="col-md-6 col-xl-4"><div class="debt-card ${isOpen ? 'open' : 'done'}">
      <div class="d-flex justify-content-between align-items-start mb-2">
        <div class="fw-bold"><i class="fa-solid fa-user me-1"></i>${esc(x.nguoi)}</div><span class="badge ${badge}">${esc(x.trangThai)}</span></div>
      <div class="fs-4 fw-bold ${isOpen ? 'text-warning-custom' : 'text-green'}">${fmt(x.tien)}</div>
      <div class="mb-2">${esc(x.nd)}${x.gc ? `<div class="small text-secondary">${esc(x.gc)}</div>` : ''}</div>
      <div class="small text-secondary mb-3">Ghi: ${esc(x.ngayTao)} · ${esc(x.nguoiTao)}${x.txId ? ` · giao dịch #${x.txId}` : ''}
        ${x.ngayDuyet ? `<br>Duyệt: ${esc(x.ngayDuyet)}` : ''}${x.ngayTra ? `<br>Trả: ${esc(x.ngayTra)}` : ''}${x.ngayKT ? `<br>Kết thúc: ${esc(x.ngayKT)}` : ''}</div>
      ${isOpen || paid ? `<label class="hu-check mb-3 ${canPay || paid ? '' : 'off'}"><input type="checkbox" ${paid ? 'checked disabled' : canPay ? '' : 'disabled'}
          onchange="huDo(${x.id}, 'tra')">${label}</label>` : ''}
      <div class="d-flex flex-wrap gap-2">
        ${x.trangThai === 'Chờ duyệt' ? `<button class="btn btn-success btn-sm fw-bold flex-fill" onclick="huDo(${x.id}, 'duyet')"><i class="fa-solid fa-check me-1"></i>Duyệt</button>` : ''}
        ${isOpen ? `<button class="btn btn-outline-primary btn-sm flex-fill" onclick="openHu(${x.id})"><i class="fa-solid fa-pen me-1"></i>Sửa</button>
          <button class="btn btn-outline-danger btn-sm flex-fill" onclick="huDo(${x.id}, 'ketthuc')"><i class="fa-solid fa-flag-checkered me-1"></i>Kết thúc</button>`
          : `<button class="btn btn-outline-primary btn-sm flex-fill" onclick="huDo(${x.id}, 'molai')"><i class="fa-solid fa-rotate-left me-1"></i>Mở lại</button>`}
      </div></div></div>`;
  }).join('') : '<div class="col-12"><div class="card-custom text-center p-4 fw-bold text-green">Không có khoản nào cần trả 🎉</div></div>';
  renderHuPanel(open, sg);
}

// Khung nhỏ ở trang Tổng quan: khoản gợi ý + khoản chưa trả, bấm duyệt / đã trả / kết thúc ngay tại chỗ
function renderHuPanel(open, sg) {
  const positive = DATA.tongTien > 0;
  const total = open.reduce((s, x) => s + x.tien, 0);
  let html = open.length
    ? `<div class="small mb-1">Còn phải trả <b class="text-warning-custom">${fmt(total)}</b>${positive ? ' · <b class="text-green">đã có tiền để trả</b>' : ' · chờ tổng tiền dương'}</div>`
    : sg.length ? '' : '<div class="small text-secondary">Không có khoản nào cần trả. Khi tổng tiền bị âm, khoản chi sẽ tự vào đây.</div>';
  html += open.slice().sort((a, b) => b.id - a.id).map(x => {
    const duyet = x.trangThai === 'Đã duyệt', canPay = duyet && positive;
    return `<div class="hu-mini">
      <div class="d-flex justify-content-between gap-2"><b>${esc(x.nguoi)}</b><b class="text-warning-custom text-nowrap">${fmt(x.tien)}</b></div>
      <div class="small text-secondary">${esc(x.nd)}</div>
      <div class="d-flex justify-content-between align-items-center gap-2 mt-1">
        ${duyet ? `<label class="hu-tick ${canPay ? '' : 'off'}" title="${canPay ? '' : 'Tích được khi tổng tiền dương'}"><input type="checkbox" ${canPay ? '' : 'disabled'} onchange="huDo(${x.id}, 'tra')">Đã trả</label>`
          : `<button class="btn btn-success btn-sm fw-bold py-0" onclick="huDo(${x.id}, 'duyet')">Duyệt</button>`}
        <button class="btn btn-outline-danger btn-sm py-0" onclick="huDo(${x.id}, 'ketthuc')">Kết thúc</button>
      </div></div>`;
  }).join('');
  if (sg.length) {
    html += `<div class="hu-mini small">Có <b>${sg.length}</b> khoản chi cũ lúc quỹ âm chưa đưa vào. Bấm "Mở rộng" để xem.</div>`;
  }
  $('hu-panel-body').innerHTML = html;
  placeHuPanel();
}
// Mở rộng / thu gọn: khi mở rộng, số dư thu nhỏ và bảng giao dịch gần đây tạm ẩn (xem css: body.hu-open)
function toggleHuFull(on) {
  document.body.classList.toggle('hu-open', on);
  if (on) window.scrollTo({ top: 0, behavior: 'smooth' });
  placeHuPanel();
}
// Trên máy tính: đặt khung ngay dưới ô Ví, kể cả khi ô Ví thu gọn
function placeHuPanel() {
  const w = $('money-widget').getBoundingClientRect();
  if (w.height) $('hu-panel').style.setProperty('--hu-top', Math.round(w.bottom + 14) + 'px');
}
window.addEventListener('resize', placeHuPanel);
function toggleHuDone() { showHuDone = !showHuDone; renderHu(); }

// Đưa khoản chi cũ vào danh sách: 1 khoản (có id) hoặc tất cả
function huAddOld(id) {
  const ids = id ? [id] : huSuggest().map(g => g.t.id);
  if (!id && !confirm(`Đưa ${ids.length} khoản chi cũ vào Hoàn tiền ứng?`)) return;
  showLoading();
  call('huAddTx', { ids: ids }).then(d => { render(d); hideLoading(); showToast('Đã đưa vào Hoàn tiền ứng ✔'); }).catch(handleError);
}
function openHu(id) {
  const x = DATA.hoanUng.find(h => h.id === id); if (!x) return;
  huEditing = x.id;
  $('hu-nguoi').value = x.nguoi;
  $('hu-tien').value = x.tien.toLocaleString('vi-VN');
  $('hu-nd').value = x.nd;
  $('hu-gc').value = x.gc;
  huModal.show();
}
function submitHu() {
  const item = { id: huEditing, nguoi: $('hu-nguoi').value.trim(), tien: parseMoney($('hu-tien').value),
                 nd: $('hu-nd').value.trim(), gc: $('hu-gc').value.trim() };
  if (!item.nguoi) return showInputError('hu-nguoi');
  if (!item.tien) return showInputError('hu-tien');
  if (!item.nd) return showInputError('hu-nd');
  showLoading();
  call('huSave', { item: item }).then(d => {
    huModal.hide(); render(d); hideLoading(); showToast('Đã lưu thay đổi ✔');
  }).catch(handleError);
}
function huDo(id, act) {
  const x = DATA.hoanUng.find(h => h.id === id); if (!x) return;
  const who = `${fmt(x.tien)} cho ${x.nguoi}`;
  const ask = { duyet: `Duyệt trả ${who}?`, tra: `Xác nhận ĐÃ TRẢ ${who}?`,
                ketthuc: `Kết thúc khoản ${who}? Khoản này sẽ không còn nhắc trả nữa.`, molai: `Mở lại khoản ${who}?` };
  const msg = { duyet: 'Đã duyệt người nhận ✔', tra: 'Đã đánh dấu đã trả ✔', ketthuc: 'Đã kết thúc ✔', molai: 'Đã mở lại ✔' };
  if (!confirm(ask[act])) { renderHu(); return; }
  showLoading();
  call('huAction', { id: id, act: act }).then(d => { render(d); hideLoading(); showToast(msg[act]); })
    .catch(err => { handleError(err); renderHu(); });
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
  placeHuPanel();
}

/* ============ KHỞI ĐỘNG ============ */
// Vào lại bằng phiên đã nhớ. Chỉ xóa phiên khi máy chủ báo hết hạn, còn lỗi mạng thì giữ lại để thử tiếp.
function resumeSession() {
  const saved = load('gdkh_token');
  if (!saved) return;
  TOKEN = saved; showLoading(); setLoginMsg('');
  call('getAll').then(d => { showMain(); render(d); hideLoading(); })
    .catch(err => {
      const msg = (err && err.message) ? err.message : String(err);
      if (msg.indexOf('PHIEN_HET_HAN') >= 0) { handleError(err); return; }
      hideLoading();
      showLogin('⚠️ ' + msg, true);
      const btn = document.createElement('button');      // ✏️ nút thử lại dưới dòng báo lỗi
      btn.type = 'button';
      btn.className = 'btn btn-outline-primary fw-bold w-100 mt-2';
      btn.innerText = 'Thử lại (không cần đăng nhập lại)';
      btn.onclick = resumeSession;
      $('login-error').appendChild(btn);
    });
}
window.addEventListener('load', () => {
  addModal = new bootstrap.Modal($('addModal'));
  payModal = new bootstrap.Modal($('payModal'));
  detailModal = new bootstrap.Modal($('detailModal'));
  passModal = new bootstrap.Modal($('passModal'));
  dsModal = new bootstrap.Modal($('dsModal'));
  huModal = new bootstrap.Modal($('huModal'));
  toggleGroup('sct', load('gdkh_grp_sct') === '1');
  applyHelp();
  toast = new bootstrap.Toast($('toast'), { delay: 2500 });
  resumeSession();
});