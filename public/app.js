'use strict';

/* ---------- Tiện ích ---------- */
const $ = (s, g = document) => g.querySelector(s);

function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  let giaTri;
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') n.className = v;
    else if (k === 'value') giaTri = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const c of kids.flat()) {
    if (c === null || c === undefined || c === false) continue;
    n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  if (giaTri !== undefined) n.value = giaTri;
  return n;
}

async function api(url, opts = {}) {
  const init = { method: opts.method || 'GET', headers: {} };
  if (opts.body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  let res;
  try {
    res = await fetch('/api' + url, init);
  } catch {
    throw new Error('Không kết nối được tới server.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.loi || `Lỗi ${res.status}`);
  return data;
}

const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== '' && v != null) p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
};

const tien = (n) => (n == null ? '—' : Number(n).toLocaleString('vi-VN') + ' đ');
const phanTram = (n) =>
  n == null ? '—' : (n > 0 ? '+' : '') + Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + '%';
const tienGon = (n) => {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' tỷ đ';
  if (n >= 1e6) return (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr đ';
  return Math.round(n).toLocaleString('vi-VN') + ' đ';
};
const thangHienThi = (t) => (t ? `${t.slice(5, 7)}/${t.slice(0, 4)}` : '');

const NHAN = {
  HOAT_DONG: 'Hoạt động', TAM_DONG: 'Tạm đóng', DONG_CUA: 'Đóng cửa',
  DANG_LAM: 'Đang làm', NGHI_VIEC: 'Nghỉ việc',
  DANG_BAN: 'Đang bán', NGUNG_BAN: 'Ngừng bán',
  HOAN_THANH: 'Hoàn thành', DA_HUY: 'Đã hủy',
  QUAN_LY: 'Quản lý', THU_NGAN: 'Thu ngân', PHA_CHE: 'Pha chế', PHUC_VU: 'Phục vụ',
  INSERT: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xóa',
};
const nhan = (v) => NHAN[v] || v;

function thongBao(noiDung, loi = false) {
  const n = el('div', { class: 'tb' + (loi ? ' loi' : '') }, noiDung);
  $('#thong-bao').append(n);
  setTimeout(() => n.remove(), loi ? 7000 : 3500);
}

async function chayAnToan(fn) {
  try {
    return await fn();
  } catch (err) {
    thongBao(err.message, true);
  }
}

function bang(cot, dong, opts = {}) {
  if (!dong.length) return el('div', { class: 'chua-co' }, opts.rong || 'Chưa có dữ liệu.');
  const tr = (r) =>
    el(
      'tr',
      {
        class: [opts.lop ? opts.lop(r) : '', opts.bam ? 'bam' : ''].join(' ').trim(),
        tabindex: opts.bam ? '0' : null,
        onclick: opts.bam ? () => opts.bam(r) : null,
        onkeydown: opts.bam ? (e) => (e.key === 'Enter' ? opts.bam(r) : null) : null,
      },
      cot.map((c) => el('td', { class: c.so ? 'so' : '' }, c.ve ? c.ve(r[c.k], r) : r[c.k] ?? '—'))
    );
  return el(
    'div',
    { class: 'cuon' },
    el('table', null,
      el('thead', null, el('tr', null, cot.map((c) => el('th', { class: c.so ? 'so' : '' }, c.nhan)))),
      el('tbody', null, dong.map(tr)))
  );
}

function hopThoai(tieuDe, noiDung, nut = []) {
  const d = $('#hop-thoai');
  d.replaceChildren(
    el('h2', null, tieuDe),
    noiDung,
    el('div', { class: 'hang-nut' }, ...nut, el('button', { class: 'phu-nut', type: 'button', onclick: () => d.close() }, 'Đóng'))
  );
  if (!d.open) d.showModal();
  return d;
}
const dongHopThoai = () => $('#hop-thoai').close();

const homNay = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const bayGioLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function chonCuaHang(cuaHang, giaTri, coTatCa, ten = 'ma_ch') {
  return el(
    'select',
    { name: ten, value: giaTri ?? '' },
    coTatCa ? el('option', { value: '' }, 'Tất cả cửa hàng') : null,
    cuaHang.map((c) => el('option', { value: c.ma_ch }, c.ten_ch))
  );
}

const truong = (tieuDe, input) => el('label', { class: 'truong' }, tieuDe, input);

/* ---------- Biểu đồ ---------- */
const MAU = ['#7a5236', '#c8873a', '#3f7f72', '#4f6d9a', '#b3392f', '#7a6a9c', '#8a9a3a', '#d19a82'];
const cacBieuDo = [];
const huyBieuDo = () => { while (cacBieuDo.length) cacBieuDo.pop().destroy(); };

if (window.Chart) {
  Chart.defaults.font.family = '"Inter","Segoe UI",system-ui,sans-serif';
  Chart.defaults.color = '#85705f';
  Chart.defaults.animation.duration = 900;
  Chart.defaults.animation.easing = 'easeOutQuart';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
  Chart.defaults.plugins.tooltip.backgroundColor = '#2f2118';
  Chart.defaults.plugins.tooltip.padding = 12;
  Chart.defaults.plugins.tooltip.cornerRadius = 10;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
}

function veBieuDo(canvas, cauHinh) {
  const c = new Chart(canvas, cauHinh);
  cacBieuDo.push(c);
  return c;
}

const luoiTruc = { color: '#f0e7dc' };
const trucTien = (tieuDe) => ({
  title: { display: !!tieuDe, text: tieuDe },
  grid: luoiTruc, border: { display: false },
  ticks: { callback: (v) => (v / 1e6).toLocaleString('vi-VN') + ' tr' },
});
const tuaDe = (text) => ({ display: !!text, text, align: 'start', color: '#2f2118', font: { size: 14, weight: '600' }, padding: { bottom: 14 } });
const nhanTien = (ctx) => ` ${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${tien(ctx.parsed.y ?? ctx.parsed.x ?? ctx.parsed)}`;
const nhanPt = (ctx) => ` ${ctx.dataset.label}: ${phanTram(ctx.parsed.y)}`;

function giaDoDoc(ctx, mau) {
  const { chart } = ctx;
  if (!chart.chartArea) return mau + '33';
  const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
  g.addColorStop(0, mau + '55'); g.addColorStop(1, mau + '00');
  return g;
}

function bieuDoDuong(rows, truongGiaTri, tieuDe, laPhanTram = false) {
  const thang = [...new Set(rows.map((r) => r.thang))].sort();
  const ten = [...new Set(rows.map((r) => r.ten_ch))];
  return {
    type: 'line',
    data: {
      labels: thang.map(thangHienThi),
      datasets: ten.map((t, i) => {
        const m = new Map(rows.filter((r) => r.ten_ch === t).map((r) => [r.thang, r[truongGiaTri]]));
        return {
          label: t, data: thang.map((x) => (m.has(x) ? m.get(x) : null)),
          borderColor: MAU[i % MAU.length], backgroundColor: MAU[i % MAU.length],
          borderWidth: 2.5, tension: 0.35, pointRadius: 0, pointHoverRadius: 6, spanGaps: false,
        };
      }),
    },
    options: {
      maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: {
        title: tuaDe(tieuDe), legend: { position: 'bottom' },
        tooltip: { callbacks: { label: laPhanTram ? nhanPt : nhanTien } },
      },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: laPhanTram ? { grid: luoiTruc, border: { display: false }, ticks: { callback: (v) => v + '%' } } : trucTien(),
      },
    },
  };
}

function bieuDoCot(nhanTruc, giaTri, tieuDe, ngang = false) {
  return {
    type: 'bar',
    data: { labels: nhanTruc, datasets: [{ data: giaTri, backgroundColor: nhanTruc.map((_, i) => MAU[i % MAU.length]), borderRadius: 10, borderSkipped: false, maxBarThickness: 46 }] },
    options: {
      indexAxis: ngang ? 'y' : 'x', maintainAspectRatio: false,
      plugins: {
        title: tuaDe(tieuDe), legend: { display: false },
        tooltip: { callbacks: { label: (c) => ' ' + tien(ngang ? c.parsed.x : c.parsed.y) } },
      },
      scales: ngang
        ? { x: { grid: luoiTruc, border: { display: false }, ticks: { callback: (v) => (v / 1e6).toLocaleString('vi-VN') + ' tr' } }, y: { grid: { display: false }, border: { display: false } } }
        : { x: { grid: { display: false }, border: { display: false } }, y: trucTien() },
    },
  };
}

function bieuDoTongThang(thang, giaTri, tieuDe) {
  return {
    type: 'line',
    data: {
      labels: thang.map(thangHienThi),
      datasets: [{
        label: 'Doanh thu', data: giaTri, borderColor: '#7a5236', borderWidth: 3, tension: 0.4, fill: true,
        backgroundColor: (ctx) => giaDoDoc(ctx, '#7a5236'),
        pointRadius: 3, pointBackgroundColor: '#fff', pointBorderColor: '#7a5236', pointBorderWidth: 2, pointHoverRadius: 7,
      }],
    },
    options: {
      maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { title: tuaDe(tieuDe), legend: { display: false }, tooltip: { callbacks: { label: nhanTien } } },
      scales: { x: { grid: { display: false }, border: { display: false } }, y: trucTien() },
    },
  };
}

function bieuDoVanh(nhanTruc, giaTri, tieuDe) {
  return {
    type: 'doughnut',
    data: { labels: nhanTruc, datasets: [{ data: giaTri, backgroundColor: nhanTruc.map((_, i) => MAU[i % MAU.length]), borderColor: '#fff', borderWidth: 3, hoverOffset: 10 }] },
    options: {
      maintainAspectRatio: false, cutout: '66%',
      plugins: {
        title: tuaDe(tieuDe), legend: { position: 'bottom' },
        tooltip: { callbacks: { label: (c) => ` ${c.label}: ${tien(c.parsed)}` } },
      },
    },
  };
}

/* ---------- Kết nối & hiệu ứng số ---------- */
function demSo(node, dich, dinhDang = (x) => Math.round(x).toLocaleString('vi-VN')) {
  const t0 = performance.now(), thoiGian = 900;
  const buoc = (t) => {
    const p = Math.min(1, (t - t0) / thoiGian), e = 1 - Math.pow(1 - p, 3);
    node.textContent = dinhDang(dich * e);
    if (p < 1) requestAnimationFrame(buoc);
  };
  requestAnimationFrame(buoc);
}

async function kiemTraKetNoi() {
  const kn = $('#ket-noi'), chu = $('#ket-noi-chu');
  try {
    await api('/suc-khoe');
    kn.className = 'ket-noi on'; chu.textContent = 'Đã kết nối Oracle';
  } catch {
    kn.className = 'ket-noi off'; chu.textContent = 'Chưa kết nối được CSDL';
  }
}

function dauTrang(tieuDe, mota, ...nut) {
  return el('div', { class: 'dau-trang' }, el('div', null, el('h1', null, tieuDe), mota ? el('p', { class: 'phu' }, mota) : null), nut.length ? el('div', { class: 'hang-nut', style: 'margin:0' }, ...nut) : null);
}

/* ---------- Tổng quan ---------- */
async function viewTongQuan(root) {
  const k = await api('/bao-cao/khoang-thang');
  if (!k.den) {
    root.append(dauTrang('Tổng quan'), el('div', { class: 'chua-co' }, 'Chưa có dữ liệu doanh thu. Hãy chạy npm run db:init hoặc lập hóa đơn đầu tiên.'));
    return;
  }
  const [y, m] = k.den.split('-').map(Number);
  const d = new Date(y, m - 1 - 11, 1);
  let tu = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  if (tu < k.tu) tu = k.tu;

  const [rows, cuaHang, hoaDon] = await Promise.all([
    api('/bao-cao/xep-hang' + qs({ tu, den: k.den })),
    api('/cua-hang'),
    api('/hoa-don' + qs({ limit: 6 })),
  ]);

  const tong = new Map();
  rows.forEach((r) => tong.set(r.thang, (tong.get(r.thang) || 0) + Number(r.doanh_thu || 0)));
  const thang = [...tong.keys()].sort();
  const cuoi = thang[thang.length - 1];
  const truoc = thang[thang.length - 2];
  const dtCuoi = tong.get(cuoi) || 0;
  const dtTruoc = truoc ? tong.get(truoc) : null;
  const tangTruong = dtTruoc ? ((dtCuoi - dtTruoc) / dtTruoc) * 100 : null;
  const tongNam = [...tong.values()].reduce((a, b) => a + b, 0);
  const kyCuoi = rows.filter((r) => r.thang === cuoi).sort((a, b) => b.doanh_thu - a.doanh_thu);
  const dauBang = kyCuoi[0];
  const dangHoatDong = cuaHang.filter((c) => c.trang_thai === 'HOAT_DONG').length;

  const xuHuong = (v) => {
    if (v == null) return el('span', { class: 'xu-huong ngang' }, '—');
    const lop = v > 0 ? 'len' : v < 0 ? 'xuong' : 'ngang';
    return el('span', { class: 'xu-huong ' + lop }, (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + Math.abs(v).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%');
  };
  const soDT = el('div', { class: 'kpi-so' }, '0 đ');
  const soNam = el('div', { class: 'kpi-so' }, '0 đ');
  const the = (icon, mau, nhanKpi, giaTri, phu) =>
    el('div', { class: 'kpi', style: `--mau:${mau}` },
      el('div', { class: 'kpi-icon' }, icon), el('div', { class: 'kpi-nhan' }, nhanKpi), giaTri, el('div', { class: 'kpi-phu' }, ...phu));

  const cvTong = el('canvas'), cvVanh = el('canvas'), cvHang = el('canvas');

  root.append(
    dauTrang('Tổng quan', `Số liệu chuỗi cửa hàng đến tháng ${thangHienThi(cuoi)}.`,
      el('button', { type: 'button', class: 'phu-nut', onclick: () => (location.hash = '#bao-cao') }, 'Xem báo cáo chi tiết'),
      el('button', { type: 'button', onclick: () => (location.hash = '#lap-hoa-don') }, '+ Lập hóa đơn')),
    el('div', { class: 'kpi-luoi' },
      the('☕', '#7a5236', `Doanh thu tháng ${thangHienThi(cuoi)}`, soDT, [xuHuong(tangTruong), 'so với tháng trước']),
      the('🏆', '#c8873a', 'Cửa hàng dẫn đầu', el('div', { class: 'kpi-so chu' }, dauBang ? dauBang.ten_ch : '—'), [dauBang ? tienGon(dauBang.doanh_thu) + ' trong tháng' : '']),
      the('📈', '#3f7f72', `Tổng ${thang.length} tháng gần nhất`, soNam, [`Trung bình ${tienGon(tongNam / (thang.length || 1))}/tháng`]),
      the('🏪', '#4f6d9a', 'Cửa hàng hoạt động', el('div', { class: 'kpi-so' }, `${dangHoatDong}/${cuaHang.length}`), ['trong toàn chuỗi'])),
    el('div', { class: 'luoi-bd' },
      el('div', { class: 'the' }, el('div', { class: 'khung-bieu-do' }, cvTong)),
      el('div', { class: 'the' }, el('div', { class: 'khung-bieu-do' }, cvVanh))),
    el('div', { class: 'luoi-2' },
      el('div', { class: 'the' }, el('div', { class: 'khung-bieu-do thap' }, cvHang)),
      el('div', { class: 'the' }, el('h2', null, 'Hóa đơn gần đây'),
        bang(
          [
            { k: 'ma_hd', nhan: 'Mã', so: true },
            { k: 'ten_ch', nhan: 'Cửa hàng' },
            { k: 'tong_tien', nhan: 'Tổng tiền', so: true, ve: tien },
            { k: 'trang_thai', nhan: '', ve: (v) => el('span', { class: 'nhan-tt' + (v === 'DA_HUY' ? ' xau' : '') }, nhan(v)) },
          ],
          hoaDon, { rong: 'Chưa có hóa đơn.' })))
  );

  demSo(soDT, dtCuoi, tienGon);
  demSo(soNam, tongNam, tienGon);
  veBieuDo(cvTong, bieuDoTongThang(thang, thang.map((t) => tong.get(t)), 'Doanh thu toàn chuỗi theo tháng'));
  veBieuDo(cvVanh, bieuDoVanh(kyCuoi.map((r) => r.ten_ch), kyCuoi.map((r) => r.doanh_thu), `Tỷ trọng tháng ${thangHienThi(cuoi)}`));
  veBieuDo(cvHang, bieuDoCot(kyCuoi.map((r) => r.ten_ch), kyCuoi.map((r) => r.doanh_thu), 'Xếp hạng cửa hàng trong tháng', true));
}

/* ---------- Báo cáo ---------- */
const boLoc = { ma_ch: '', tu: '', den: '', top: 3, loai: 'xep-hang' };

const LOAI_BC = {
  'xep-hang': {
    ten: 'Xếp hạng cửa hàng',
    mota: 'Hạng của từng cửa hàng theo doanh thu mỗi tháng. RANK để trống hạng sau khi đồng hạng, DENSE_RANK thì không.',
    cot: [
      { k: 'thang', nhan: 'Tháng', ve: thangHienThi },
      { k: 'ten_ch', nhan: 'Cửa hàng' },
      { k: 'doanh_thu', nhan: 'Doanh thu', so: true, ve: tien },
      { k: 'hang_rank', nhan: 'Hạng (RANK)', so: true },
      { k: 'hang_dense', nhan: 'Hạng (DENSE_RANK)', so: true },
      { k: 'dong_hang', nhan: '', ve: (v) => (v ? el('span', { class: 'nhan-tt canh-bao' }, 'Đồng hạng') : '') },
    ],
    xuLy: (rows) => {
      const dem = new Map();
      rows.forEach((r) => dem.set(r.thang + '|' + r.hang_rank, (dem.get(r.thang + '|' + r.hang_rank) || 0) + 1));
      rows.forEach((r) => (r.dong_hang = dem.get(r.thang + '|' + r.hang_rank) > 1));
      return rows;
    },
    lop: (r) => (r.dong_hang ? 'dong-hang' : ''),
    ve: (rows) => {
      const cuoi = rows.reduce((m, r) => (r.thang > m ? r.thang : m), '');
      const k = rows.filter((r) => r.thang === cuoi);
      return bieuDoCot(k.map((r) => r.ten_ch), k.map((r) => r.doanh_thu), `Doanh thu tháng ${thangHienThi(cuoi)}`);
    },
  },
  'luy-ke': {
    ten: 'Doanh thu lũy kế',
    mota: 'Doanh thu cộng dồn từ tháng 1 của mỗi năm, tính riêng từng cửa hàng.',
    cot: [
      { k: 'thang', nhan: 'Tháng', ve: thangHienThi },
      { k: 'ten_ch', nhan: 'Cửa hàng' },
      { k: 'doanh_thu', nhan: 'Doanh thu tháng', so: true, ve: tien },
      { k: 'luy_ke', nhan: 'Lũy kế trong năm', so: true, ve: tien },
    ],
    ve: (rows) => bieuDoDuong(rows, 'luy_ke', 'Doanh thu lũy kế trong năm'),
  },
  'tang-truong': {
    ten: 'Tăng trưởng',
    mota: 'So với tháng trước và cùng kỳ năm trước. Dấu "—" nghĩa là không áp dụng (chưa có kỳ so sánh hoặc kỳ trước bằng 0).',
    cot: [
      { k: 'thang', nhan: 'Tháng', ve: thangHienThi },
      { k: 'ten_ch', nhan: 'Cửa hàng' },
      { k: 'doanh_thu', nhan: 'Doanh thu', so: true, ve: tien },
      { k: 'ky_truoc', nhan: 'Tháng trước', so: true, ve: tien },
      { k: 'tang_truong_thang', nhan: '% so với tháng trước', so: true, ve: phanTram },
      { k: 'cung_ky', nhan: 'Cùng kỳ năm trước', so: true, ve: tien },
      { k: 'tang_truong_nam', nhan: '% so với cùng kỳ', so: true, ve: phanTram },
      { k: 'ky_sau', nhan: 'Tháng sau', so: true, ve: tien },
    ],
    ve: (rows) => bieuDoDuong(rows, 'tang_truong_thang', 'Tăng trưởng so với tháng trước (%)', true),
  },
  'nhan-vien': {
    ten: 'Nhân viên nổi bật',
    mota: 'Top nhân viên theo doanh thu trong từng cửa hàng và từng tháng.',
    cot: [
      { k: 'thang', nhan: 'Tháng', ve: thangHienThi },
      { k: 'ten_ch', nhan: 'Cửa hàng' },
      { k: 'stt', nhan: 'Thứ tự', so: true },
      { k: 'ho_ten', nhan: 'Nhân viên' },
      { k: 'doanh_thu', nhan: 'Doanh thu', so: true, ve: tien },
      { k: 'ty_trong', nhan: 'Tỷ trọng trong cửa hàng', so: true, ve: (v) => (v == null ? '—' : v + '%') },
    ],
    ve: (rows) => {
      const cuoi = rows.reduce((m, r) => (r.thang > m ? r.thang : m), '');
      const k = rows.filter((r) => r.thang === cuoi);
      return bieuDoCot(k.map((r) => `${r.ho_ten} (${r.ten_ch.replace('CF ', '')})`), k.map((r) => r.doanh_thu), `Doanh thu nhân viên tháng ${thangHienThi(cuoi)}`);
    },
  },
  'ty-trong': {
    ten: 'Tỷ trọng và xu hướng',
    mota: 'Phần đóng góp của từng cửa hàng vào doanh thu cả chuỗi và trung bình trượt 3 tháng (chỉ tính khi đủ 3 tháng dữ liệu).',
    cot: [
      { k: 'thang', nhan: 'Tháng', ve: thangHienThi },
      { k: 'ten_ch', nhan: 'Cửa hàng' },
      { k: 'doanh_thu', nhan: 'Doanh thu', so: true, ve: tien },
      { k: 'ty_trong', nhan: 'Tỷ trọng toàn chuỗi', so: true, ve: (v) => (v == null ? '—' : v + '%') },
      { k: 'tb_truot_3', nhan: 'Trung bình trượt 3 tháng', so: true, ve: tien },
    ],
    ve: (rows) => bieuDoDuong(rows, 'tb_truot_3', 'Trung bình trượt 3 tháng'),
  },
};

async function viewBaoCao(root) {
  const cuaHang = await api('/cua-hang');
  if (!boLoc.den) {
    const k = await api('/bao-cao/khoang-thang');
    if (k.den) {
      boLoc.den = k.den;
      const [y, m] = k.den.split('-').map(Number);
      const d = new Date(y, m - 1 - 11, 1);
      const batDau = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      boLoc.tu = batDau < k.tu ? k.tu : batDau;
    }
  }

  const ketQua = el('div');
  const tabs = el('div', { class: 'thanh-tab' });
  const form = el('form', { class: 'bo-loc' });

  const inCh = chonCuaHang(cuaHang, boLoc.ma_ch, true);
  const inTu = el('input', { type: 'month', value: boLoc.tu });
  const inDen = el('input', { type: 'month', value: boLoc.den });
  const inTop = el('input', { type: 'number', min: 1, max: 10, value: boLoc.top, style: 'width:80px' });
  const truongTop = truong('Top nhân viên', inTop);

  async function tai() {
    boLoc.ma_ch = inCh.value; boLoc.tu = inTu.value; boLoc.den = inDen.value; boLoc.top = inTop.value || 3;
    truongTop.style.display = boLoc.loai === 'nhan-vien' ? '' : 'none';
    tabs.replaceChildren(
      ...Object.entries(LOAI_BC).map(([k, v]) =>
        el('button', { type: 'button', 'aria-pressed': String(k === boLoc.loai), onclick: () => { boLoc.loai = k; tai(); } }, v.ten))
    );
    const loai = LOAI_BC[boLoc.loai];
    huyBieuDo();
    ketQua.replaceChildren(el('p', { class: 'phu' }, 'Đang tải...'));
    await chayAnToan(async () => {
      let rows = await api(`/bao-cao/${boLoc.loai}` + qs({ ma_ch: boLoc.ma_ch, tu: boLoc.tu, den: boLoc.den, top: boLoc.loai === 'nhan-vien' ? boLoc.top : '' }));
      if (loai.xuLy) rows = loai.xuLy(rows);
      const canvas = el('canvas');
      ketQua.replaceChildren(
        el('p', { class: 'phu' }, loai.mota),
        rows.length
          ? el('div', { class: 'the' }, el('div', { class: 'khung-bieu-do' }, canvas))
          : null,
        el('div', { class: 'the' }, bang(loai.cot, rows, { lop: loai.lop, rong: 'Không có dữ liệu trong khoảng thời gian đã chọn.' }))
      );
      if (rows.length) veBieuDo(canvas, loai.ve(rows));
    });
  }

  form.append(
    truong('Cửa hàng', inCh), truong('Từ tháng', inTu), truong('Đến tháng', inDen), truongTop,
    el('button', { type: 'submit' }, 'Xem báo cáo')
  );
  form.addEventListener('submit', (e) => { e.preventDefault(); tai(); });

  root.append(dauTrang('Báo cáo doanh thu', 'Phân tích bằng hàm cửa sổ của Oracle: xếp hạng, lũy kế, tăng trưởng, tỷ trọng.'), el('div', { class: 'the' }, form, tabs), ketQua);
  tai();
}

/* ---------- Lập hóa đơn ---------- */
async function viewLapHoaDon(root) {
  const [cuaHang, sanPham] = await Promise.all([api('/cua-hang'), api('/san-pham?dang_ban=1')]);
  const hoatDong = cuaHang.filter((c) => c.trang_thai === 'HOAT_DONG');
  const gio = new Map(); // ma_sp -> so_luong

  const inCh = chonCuaHang(hoatDong, hoatDong[0]?.ma_ch, false);
  const inNv = el('select', { name: 'ma_nv' });
  const inNgay = el('input', { type: 'datetime-local', value: bayGioLocal(), max: bayGioLocal() });
  const inSp = el('select', null, sanPham.map((s) => el('option', { value: s.ma_sp }, `${s.ten_sp} - ${tien(s.gia_niem_yet)}`)));
  const inSl = el('input', { type: 'number', min: 1, step: 1, value: 1, style: 'width:80px' });
  const vungGio = el('div');
  const nutLap = el('button', { type: 'button' }, 'Lập hóa đơn');

  async function taiNhanVien() {
    const ds = await api('/nhan-vien' + qs({ ma_ch: inCh.value, dang_lam: 1 }));
    inNv.replaceChildren(...ds.map((n) => el('option', { value: n.ma_nv }, `${n.ho_ten} (${nhan(n.chuc_vu)})`)));
  }

  function veGio() {
    const dong = [...gio].map(([ma, sl]) => {
      const sp = sanPham.find((s) => String(s.ma_sp) === String(ma));
      return { ma_sp: ma, ten_sp: sp.ten_sp, so_luong: sl, don_gia: sp.gia_niem_yet, thanh_tien: sl * sp.gia_niem_yet };
    });
    const tong = dong.reduce((t, d) => t + d.thanh_tien, 0);
    vungGio.replaceChildren(
      bang(
        [
          { k: 'ten_sp', nhan: 'Sản phẩm' },
          { k: 'so_luong', nhan: 'SL', so: true },
          { k: 'don_gia', nhan: 'Đơn giá', so: true, ve: tien },
          { k: 'thanh_tien', nhan: 'Thành tiền', so: true, ve: tien },
          { k: 'ma_sp', nhan: '', ve: (v) => el('button', { type: 'button', class: 'nguy-hiem nho', onclick: () => { gio.delete(v); veGio(); } }, 'Bỏ') },
        ],
        dong,
        { rong: 'Chưa chọn sản phẩm nào.' }
      ),
      el('div', { class: 'tong' }, el('span', null, 'Tổng cộng'), el('span', null, tien(tong)))
    );
    nutLap.disabled = !dong.length;
  }

  inCh.addEventListener('change', () => chayAnToan(taiNhanVien));
  nutLap.addEventListener('click', () =>
    chayAnToan(async () => {
      nutLap.disabled = true;
      try {
        const r = await api('/hoa-don', {
          method: 'POST',
          body: {
            ma_ch: inCh.value, ma_nv: inNv.value, ngay_lap: inNgay.value,
            chi_tiet: [...gio].map(([ma_sp, so_luong]) => ({ ma_sp, so_luong })),
          },
        });
        thongBao(`Đã lập hóa đơn #${r.ma_hd}.`);
        gio.clear();
        inNgay.value = bayGioLocal();
      } finally {
        veGio();
      }
    })
  );

  root.append(
    el('h1', null, 'Lập hóa đơn'),
    el('p', { class: 'phu' }, 'Giá được lấy theo giá niêm yết tại thời điểm lập. Hóa đơn thuộc kỳ đã chốt sẽ bị từ chối.'),
    el('div', { class: 'luoi-2' },
      el('div', { class: 'the form-luoi' },
        truong('Cửa hàng', inCh), truong('Nhân viên lập', inNv), truong('Ngày giờ lập', inNgay),
        el('div', { class: 'bo-loc', style: 'margin:0' },
          truong('Sản phẩm', inSp), truong('Số lượng', inSl),
          el('button', {
            type: 'button', class: 'phu-nut',
            onclick: () => {
              const sl = Number(inSl.value);
              if (!Number.isInteger(sl) || sl < 1) return thongBao('Số lượng phải là số nguyên lớn hơn 0.', true);
              gio.set(inSp.value, (gio.get(inSp.value) || 0) + sl);
              veGio();
            },
          }, 'Thêm vào hóa đơn'))),
      el('div', { class: 'the' }, el('h2', null, 'Chi tiết hóa đơn'), vungGio, el('div', { class: 'hang-nut' }, nutLap))
    )
  );
  await taiNhanVien();
  veGio();
}

/* ---------- Danh sách hóa đơn ---------- */
async function viewHoaDon(root) {
  const cuaHang = await api('/cua-hang');
  const inCh = chonCuaHang(cuaHang, '', true);
  const inTu = el('input', { type: 'date' });
  const inDen = el('input', { type: 'date' });
  const inTt = el('select', null,
    el('option', { value: '' }, 'Tất cả'), el('option', { value: 'HOAN_THANH' }, 'Hoàn thành'), el('option', { value: 'DA_HUY' }, 'Đã hủy'));
  const ketQua = el('div', { class: 'the' });

  async function moChiTiet(r) {
    await chayAnToan(async () => {
      const hd = await api('/hoa-don/' + r.ma_hd);
      const nutHuy = el('button', {
        type: 'button', class: 'nguy-hiem',
        disabled: hd.trang_thai === 'DA_HUY' || hd.da_chot_ky,
        onclick: () => {
          if (!confirm(`Hủy hóa đơn #${hd.ma_hd}? Hóa đơn hủy không còn được tính vào doanh thu.`)) return;
          chayAnToan(async () => {
            await api(`/hoa-don/${hd.ma_hd}/huy`, { method: 'POST' });
            thongBao(`Đã hủy hóa đơn #${hd.ma_hd}.`);
            dongHopThoai();
            tai();
          });
        },
      }, 'Hủy hóa đơn');
      hopThoai(
        `Hóa đơn #${hd.ma_hd}`,
        el('div', null,
          el('p', { class: 'phu' }, `${hd.ten_ch} · ${hd.ho_ten} · ${hd.ngay_lap} · `, el('span', { class: 'nhan-tt' + (hd.trang_thai === 'DA_HUY' ? ' xau' : '') }, nhan(hd.trang_thai))),
          bang(
            [
              { k: 'ten_sp', nhan: 'Sản phẩm' },
              { k: 'so_luong', nhan: 'SL', so: true },
              { k: 'don_gia', nhan: 'Đơn giá', so: true, ve: tien },
              { k: 'thanh_tien', nhan: 'Thành tiền', so: true, ve: tien },
            ],
            hd.chi_tiet
          ),
          el('div', { class: 'tong' }, el('span', null, 'Tổng cộng'), el('span', null, tien(hd.tong_tien))),
          hd.da_chot_ky ? el('p', { class: 'ghi-chu' }, 'Hóa đơn thuộc kỳ đã chốt nên không thể hủy.') : null
        ),
        [nutHuy]
      );
    });
  }

  async function tai() {
    ketQua.replaceChildren(el('p', { class: 'phu' }, 'Đang tải...'));
    await chayAnToan(async () => {
      const rows = await api('/hoa-don' + qs({ ma_ch: inCh.value, tu: inTu.value, den: inDen.value, trang_thai: inTt.value, limit: 200 }));
      ketQua.replaceChildren(
        bang(
          [
            { k: 'ma_hd', nhan: 'Mã', so: true },
            { k: 'ngay_lap', nhan: 'Ngày lập' },
            { k: 'ten_ch', nhan: 'Cửa hàng' },
            { k: 'ho_ten', nhan: 'Nhân viên' },
            { k: 'tong_tien', nhan: 'Tổng tiền', so: true, ve: tien },
            { k: 'trang_thai', nhan: 'Trạng thái', ve: (v) => el('span', { class: 'nhan-tt' + (v === 'DA_HUY' ? ' xau' : '') }, nhan(v)) },
          ],
          rows,
          { bam: moChiTiet, lop: (r) => (r.trang_thai === 'DA_HUY' ? 'huy' : ''), rong: 'Không có hóa đơn phù hợp.' }
        ),
        el('p', { class: 'ghi-chu' }, `Hiển thị tối đa 200 hóa đơn mới nhất. Bấm vào một dòng để xem chi tiết.`)
      );
    });
  }

  const form = el('form', { class: 'bo-loc' },
    truong('Cửa hàng', inCh), truong('Từ ngày', inTu), truong('Đến ngày', inDen), truong('Trạng thái', inTt),
    el('button', { type: 'submit' }, 'Lọc'));
  form.addEventListener('submit', (e) => { e.preventDefault(); tai(); });
  root.append(el('h1', null, 'Hóa đơn'), el('div', { class: 'the' }, form), ketQua);
  tai();
}

/* ---------- Chốt kỳ ---------- */
async function viewChotKy(root) {
  const ds = el('div', { class: 'the' });
  const inThang = el('input', { type: 'month', required: true });
  const inNguoi = el('input', { type: 'text', value: 'Quản lý', maxlength: 50 });
  const inGhiChu = el('input', { type: 'text', maxlength: 200, placeholder: 'Không bắt buộc' });

  async function tai() {
    await chayAnToan(async () => {
      const rows = await api('/ky-chot-so');
      ds.replaceChildren(
        el('h2', null, 'Các kỳ đã chốt'),
        bang(
          [
            { k: 'thang_ky', nhan: 'Tháng', ve: thangHienThi },
            { k: 'ngay_chot', nhan: 'Chốt lúc' },
            { k: 'nguoi_chot', nhan: 'Người chốt' },
            { k: 'ghi_chu', nhan: 'Ghi chú' },
          ],
          rows,
          { rong: 'Chưa chốt kỳ nào.' }
        )
      );
    });
  }

  const form = el('form', { class: 'the form-luoi' },
    el('h2', null, 'Chốt một kỳ'),
    el('p', { class: 'ghi-chu', style: 'margin:0' }, 'Sau khi chốt, không thể thêm, sửa, xóa hay hủy hóa đơn thuộc tháng đó. Thao tác này không hoàn tác được.'),
    truong('Tháng cần chốt', inThang), truong('Người chốt', inNguoi), truong('Ghi chú', inGhiChu),
    el('div', { class: 'hang-nut' }, el('button', { type: 'submit' }, 'Chốt kỳ')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!confirm(`Chốt kỳ ${thangHienThi(inThang.value)}? Không thể hoàn tác.`)) return;
    chayAnToan(async () => {
      await api('/ky-chot-so', { method: 'POST', body: { thang: inThang.value, nguoi_chot: inNguoi.value, ghi_chu: inGhiChu.value } });
      thongBao(`Đã chốt kỳ ${thangHienThi(inThang.value)}.`);
      inThang.value = ''; inGhiChu.value = '';
      tai();
    });
  });
  root.append(el('h1', null, 'Chốt kỳ'), el('div', { class: 'luoi-2' }, form, ds));
  tai();
}

/* ---------- Dữ liệu nền ---------- */
const TT_CH = [['HOAT_DONG', 'Hoạt động'], ['TAM_DONG', 'Tạm đóng'], ['DONG_CUA', 'Đóng cửa']];
const THUC_THE = {
  'cua-hang': {
    ten: 'Cửa hàng', khoa: 'ma_ch',
    cot: [
      { k: 'ma_ch', nhan: 'Mã', so: true }, { k: 'ten_ch', nhan: 'Tên' }, { k: 'khu_vuc', nhan: 'Khu vực' },
      { k: 'dia_chi', nhan: 'Địa chỉ' }, { k: 'ngay_khai_truong', nhan: 'Khai trương' },
      { k: 'trang_thai', nhan: 'Trạng thái', ve: nhan },
    ],
    truong: [
      { ten: 'ten_ch', nhan: 'Tên cửa hàng', batBuoc: true },
      { ten: 'dia_chi', nhan: 'Địa chỉ' }, { ten: 'khu_vuc', nhan: 'Khu vực' },
      { ten: 'ngay_khai_truong', nhan: 'Ngày khai trương', kieu: 'date', batBuoc: true },
      { ten: 'trang_thai', nhan: 'Trạng thái', kieu: 'select', chon: TT_CH, macDinh: 'HOAT_DONG' },
    ],
  },
  'nhan-vien': {
    ten: 'Nhân viên', khoa: 'ma_nv',
    cot: [
      { k: 'ma_nv', nhan: 'Mã', so: true }, { k: 'ho_ten', nhan: 'Họ tên' }, { k: 'ten_ch', nhan: 'Cửa hàng' },
      { k: 'chuc_vu', nhan: 'Chức vụ', ve: nhan }, { k: 'ngay_vao_lam', nhan: 'Vào làm' }, { k: 'trang_thai', nhan: 'Trạng thái', ve: nhan },
    ],
    truong: [
      { ten: 'ma_ch', nhan: 'Cửa hàng', kieu: 'select', chonTu: { url: '/cua-hang', gia: 'ma_ch', nhan: 'ten_ch' }, batBuoc: true },
      { ten: 'ho_ten', nhan: 'Họ tên', batBuoc: true },
      { ten: 'chuc_vu', nhan: 'Chức vụ', kieu: 'select', chon: [['QUAN_LY', 'Quản lý'], ['THU_NGAN', 'Thu ngân'], ['PHA_CHE', 'Pha chế'], ['PHUC_VU', 'Phục vụ']], macDinh: 'PHUC_VU' },
      { ten: 'ngay_vao_lam', nhan: 'Ngày vào làm', kieu: 'date', macDinh: 'HOM_NAY', batBuoc: true },
      { ten: 'trang_thai', nhan: 'Trạng thái', kieu: 'select', chon: [['DANG_LAM', 'Đang làm'], ['NGHI_VIEC', 'Nghỉ việc']], macDinh: 'DANG_LAM' },
    ],
  },
  'danh-muc': {
    ten: 'Danh mục', khoa: 'ma_dm',
    cot: [{ k: 'ma_dm', nhan: 'Mã', so: true }, { k: 'ten_dm', nhan: 'Tên danh mục' }],
    truong: [{ ten: 'ten_dm', nhan: 'Tên danh mục', batBuoc: true }],
  },
  'san-pham': {
    ten: 'Sản phẩm', khoa: 'ma_sp',
    cot: [
      { k: 'ma_sp', nhan: 'Mã', so: true }, { k: 'ten_sp', nhan: 'Tên sản phẩm' }, { k: 'ten_dm', nhan: 'Danh mục' },
      { k: 'gia_niem_yet', nhan: 'Giá niêm yết', so: true, ve: tien }, { k: 'trang_thai', nhan: 'Trạng thái', ve: nhan },
    ],
    truong: [
      { ten: 'ma_dm', nhan: 'Danh mục', kieu: 'select', chonTu: { url: '/danh-muc', gia: 'ma_dm', nhan: 'ten_dm' }, batBuoc: true },
      { ten: 'ten_sp', nhan: 'Tên sản phẩm', batBuoc: true },
      { ten: 'gia_niem_yet', nhan: 'Giá niêm yết (đ)', kieu: 'number', batBuoc: true },
      { ten: 'trang_thai', nhan: 'Trạng thái', kieu: 'select', chon: [['DANG_BAN', 'Đang bán'], ['NGUNG_BAN', 'Ngừng bán']], macDinh: 'DANG_BAN' },
    ],
  },
};
let theHienTai = 'cua-hang';

async function viewDuLieu(root) {
  const thanTab = el('div', { class: 'thanh-tab' });
  const noi = el('div', { class: 'the' });

  async function moForm(khoaThe, hang) {
    const cfg = THUC_THE[khoaThe];
    const form = el('form', { class: 'form-luoi' });
    for (const f of cfg.truong) {
      let input;
      if (f.kieu === 'select') {
        const luaChon = f.chon || (await api(f.chonTu.url)).map((x) => [x[f.chonTu.gia], x[f.chonTu.nhan]]);
        input = el('select', { name: f.ten }, luaChon.map(([v, t]) => el('option', { value: v }, t)));
        input.value = String(hang ? hang[f.ten] : f.macDinh ?? luaChon[0]?.[0] ?? '');
      } else {
        const mac = hang ? hang[f.ten] : f.macDinh === 'HOM_NAY' ? homNay() : '';
        input = el('input', { name: f.ten, type: f.kieu === 'date' ? 'date' : f.kieu === 'number' ? 'number' : 'text', required: !!f.batBuoc, value: mac ?? '', min: f.kieu === 'number' ? 1 : null });
      }
      form.append(truong(f.nhan, input));
    }
    const nutLuu = el('button', { type: 'submit' }, hang ? 'Lưu thay đổi' : 'Thêm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = {};
      for (const [k, v] of new FormData(form)) if (hang || v !== '') body[k] = v;
      chayAnToan(async () => {
        await api(`/${khoaThe}` + (hang ? '/' + hang[cfg.khoa] : ''), { method: hang ? 'PUT' : 'POST', body });
        thongBao(hang ? 'Đã lưu thay đổi.' : 'Đã thêm mới.');
        dongHopThoai();
        tai();
      });
    });
    form.append(el('div', { class: 'hang-nut' }, nutLuu, el('button', { type: 'button', class: 'phu-nut', onclick: dongHopThoai }, 'Hủy')));
    const d = $('#hop-thoai');
    d.replaceChildren(el('h2', null, (hang ? 'Sửa ' : 'Thêm ') + cfg.ten.toLowerCase()), form);
    if (!d.open) d.showModal();
  }

  async function tai() {
    thanTab.replaceChildren(
      ...Object.entries(THUC_THE).map(([k, v]) =>
        el('button', { type: 'button', 'aria-pressed': String(k === theHienTai), onclick: () => { theHienTai = k; tai(); } }, v.ten))
    );
    const cfg = THUC_THE[theHienTai];
    await chayAnToan(async () => {
      const rows = await api('/' + theHienTai);
      noi.replaceChildren(
        el('div', { class: 'bo-loc', style: 'margin-bottom:12px' },
          el('h2', { style: 'margin:0' }, `${cfg.ten} (${rows.length})`),
          el('button', { type: 'button', onclick: () => chayAnToan(() => moForm(theHienTai, null)) }, `Thêm ${cfg.ten.toLowerCase()}`)),
        bang(
          [...cfg.cot, { k: cfg.khoa, nhan: '', ve: (_, r) => el('button', { type: 'button', class: 'phu-nut nho', onclick: () => chayAnToan(() => moForm(theHienTai, r)) }, 'Sửa') }],
          rows
        )
      );
    });
  }

  root.append(el('h1', null, 'Dữ liệu nền'), thanTab, noi);
  tai();
}

/* ---------- Nhật ký ---------- */
async function viewNhatKy(root) {
  const inHd = el('input', { type: 'number', min: 1, placeholder: 'Tất cả', style: 'width:120px' });
  const inHanhDong = el('select', null, el('option', { value: '' }, 'Tất cả'),
    ...['INSERT', 'UPDATE', 'DELETE'].map((v) => el('option', { value: v }, nhan(v))));
  const ketQua = el('div', { class: 'the' });

  async function tai() {
    await chayAnToan(async () => {
      const rows = await api('/nhat-ky' + qs({ ma_hd: inHd.value, hanh_dong: inHanhDong.value, limit: 200 }));
      ketQua.replaceChildren(
        bang(
          [
            { k: 'thoi_gian', nhan: 'Thời gian' },
            { k: 'ma_hd', nhan: 'Hóa đơn', so: true },
            { k: 'hanh_dong', nhan: 'Hành động', ve: nhan },
            { k: 'nguoi_thuc_hien', nhan: 'Người thực hiện' },
            { k: 'noi_dung_cu', nhan: 'Trước' },
            { k: 'noi_dung_moi', nhan: 'Sau' },
          ],
          rows,
          { rong: 'Chưa có thay đổi nào được ghi lại. Dữ liệu mẫu được nạp khi trigger nhật ký đang tắt; hãy lập hoặc hủy một hóa đơn để thấy nhật ký.' }
        )
      );
    });
  }
  const form = el('form', { class: 'bo-loc' }, truong('Mã hóa đơn', inHd), truong('Hành động', inHanhDong), el('button', { type: 'submit' }, 'Lọc'));
  form.addEventListener('submit', (e) => { e.preventDefault(); tai(); });
  root.append(el('h1', null, 'Nhật ký thay đổi hóa đơn'), el('div', { class: 'the' }, form), ketQua);
  tai();
}

/* ---------- Điều hướng ---------- */
const VIEWS = {
  'tong-quan': viewTongQuan, 'bao-cao': viewBaoCao, 'lap-hoa-don': viewLapHoaDon, 'hoa-don': viewHoaDon,
  'chot-ky': viewChotKy, 'du-lieu': viewDuLieu, 'nhat-ky': viewNhatKy,
};

async function dieuHuong() {
  const ten = location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'tong-quan';
  document.querySelectorAll('.menu a').forEach((a) => a.classList.toggle('dang-chon', a.getAttribute('href') === '#' + ten));
  huyBieuDo();
  if ($('#hop-thoai').open) $('#hop-thoai').close();
  const root = $('#noi-dung');
  root.replaceChildren();
  await chayAnToan(() => VIEWS[ten](root));
}

window.addEventListener('hashchange', dieuHuong);
kiemTraKetNoi();
dieuHuong();
