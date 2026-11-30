// Dữ liệu nền: cửa hàng, nhân viên, danh mục, sản phẩm.
const express = require('express');
const db = require('../db');
const { loiNhap } = require('../loi');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;

// Dựng phần cột/giá trị/bind cho INSERT hoặc UPDATE từ mô tả trường.
// che_do = 'them' | 'sua'. Tên cột lấy từ cấu hình cố định (không từ người dùng).
function xayBind(truong, body, cheDo) {
  const cot = [];
  const bieuThuc = [];
  const binds = {};
  for (const f of truong) {
    let v = body[f.ten];
    if (v === undefined) {
      if (cheDo === 'them' && f.macDinh !== undefined) v = f.macDinh;
      else if (cheDo === 'them' && f.batBuoc) throw loiNhap(`Thiếu thông tin: ${f.nhan}.`);
      else continue;
    }
    if (v === '' || v === null) {
      if (f.batBuoc) throw loiNhap(`Thiếu thông tin: ${f.nhan}.`);
      v = null;
    }
    const tenBind = 'p_' + f.ten;
    if (f.kieu === 'so') {
      if (v !== null && !Number.isFinite(Number(v))) throw loiNhap(`${f.nhan} phải là số.`);
      binds[tenBind] = db.so(v);
      bieuThuc.push(':' + tenBind);
    } else if (f.kieu === 'ngay') {
      if (v !== null && !RE_NGAY.test(String(v))) throw loiNhap(`${f.nhan} phải có dạng YYYY-MM-DD.`);
      binds[tenBind] = db.chuoi(v);
      bieuThuc.push(`TO_DATE(:${tenBind}, 'YYYY-MM-DD')`);
    } else {
      binds[tenBind] = db.chuoi(v === null ? null : String(v).trim());
      bieuThuc.push(':' + tenBind);
    }
    cot.push(f.cot);
  }
  return { cot, bieuThuc, binds };
}

function taoCrud({ duong, bang, khoa, truong, tenKhoaBind }) {
  router.post(
    duong,
    wrap(async (req, res) => {
      const { cot, bieuThuc, binds } = xayBind(truong, req.body || {}, 'them');
      binds.id = { dir: db.oracledb.BIND_OUT, type: db.oracledb.NUMBER };
      const r = await db.chay(
        `INSERT INTO ${bang} (${cot.join(', ')}) VALUES (${bieuThuc.join(', ')}) RETURNING ${khoa} INTO :id`,
        binds
      );
      res.status(201).json({ [tenKhoaBind]: r.outBinds.id[0] });
    })
  );
  router.put(
    duong + '/:id',
    wrap(async (req, res) => {
      const { cot, bieuThuc, binds } = xayBind(truong, req.body || {}, 'sua');
      if (!cot.length) throw loiNhap('Không có thông tin nào để cập nhật.');
      binds.id = db.so(req.params.id);
      const set = cot.map((c, i) => `${c} = ${bieuThuc[i]}`).join(', ');
      const r = await db.chay(`UPDATE ${bang} SET ${set} WHERE ${khoa} = :id`, binds);
      if (!r.rowsAffected) throw loiNhap('Không tìm thấy bản ghi.', 404);
      res.json({ ok: true });
    })
  );
}

// ---- Cửa hàng ----
router.get(
  '/cua-hang',
  wrap(async (req, res) => {
    res.json(
      await db.truyVan(
        `SELECT MA_CH, TEN_CH, DIA_CHI, KHU_VUC,
                TO_CHAR(NGAY_KHAI_TRUONG, 'YYYY-MM-DD') AS NGAY_KHAI_TRUONG, TRANG_THAI
           FROM CUA_HANG ORDER BY MA_CH`
      )
    );
  })
);
taoCrud({
  duong: '/cua-hang',
  bang: 'CUA_HANG',
  khoa: 'MA_CH',
  tenKhoaBind: 'ma_ch',
  truong: [
    { ten: 'ten_ch', cot: 'TEN_CH', nhan: 'Tên cửa hàng', batBuoc: true },
    { ten: 'dia_chi', cot: 'DIA_CHI', nhan: 'Địa chỉ' },
    { ten: 'khu_vuc', cot: 'KHU_VUC', nhan: 'Khu vực' },
    { ten: 'ngay_khai_truong', cot: 'NGAY_KHAI_TRUONG', nhan: 'Ngày khai trương', kieu: 'ngay', batBuoc: true },
    { ten: 'trang_thai', cot: 'TRANG_THAI', nhan: 'Trạng thái', macDinh: 'HOAT_DONG', batBuoc: true },
  ],
});

// ---- Nhân viên ----
router.get(
  '/nhan-vien',
  wrap(async (req, res) => {
    res.json(
      await db.truyVan(
        `SELECT nv.MA_NV, nv.MA_CH, ch.TEN_CH, nv.HO_TEN, nv.CHUC_VU,
                TO_CHAR(nv.NGAY_VAO_LAM, 'YYYY-MM-DD') AS NGAY_VAO_LAM, nv.TRANG_THAI
           FROM NHAN_VIEN nv JOIN CUA_HANG ch ON ch.MA_CH = nv.MA_CH
          WHERE (:ma_ch IS NULL OR nv.MA_CH = :ma_ch)
            AND (:dang_lam IS NULL OR nv.TRANG_THAI = 'DANG_LAM')
          ORDER BY nv.MA_CH, nv.MA_NV`,
        { ma_ch: db.so(req.query.ma_ch), dang_lam: db.chuoi(req.query.dang_lam === '1' ? '1' : null) }
      )
    );
  })
);
taoCrud({
  duong: '/nhan-vien',
  bang: 'NHAN_VIEN',
  khoa: 'MA_NV',
  tenKhoaBind: 'ma_nv',
  truong: [
    { ten: 'ma_ch', cot: 'MA_CH', nhan: 'Cửa hàng', kieu: 'so', batBuoc: true },
    { ten: 'ho_ten', cot: 'HO_TEN', nhan: 'Họ tên', batBuoc: true },
    { ten: 'chuc_vu', cot: 'CHUC_VU', nhan: 'Chức vụ', macDinh: 'PHUC_VU', batBuoc: true },
    { ten: 'ngay_vao_lam', cot: 'NGAY_VAO_LAM', nhan: 'Ngày vào làm', kieu: 'ngay' },
    { ten: 'trang_thai', cot: 'TRANG_THAI', nhan: 'Trạng thái', macDinh: 'DANG_LAM', batBuoc: true },
  ],
});

// ---- Danh mục ----
router.get(
  '/danh-muc',
  wrap(async (req, res) => {
    res.json(await db.truyVan(`SELECT MA_DM, TEN_DM FROM DANH_MUC ORDER BY MA_DM`));
  })
);
taoCrud({
  duong: '/danh-muc',
  bang: 'DANH_MUC',
  khoa: 'MA_DM',
  tenKhoaBind: 'ma_dm',
  truong: [{ ten: 'ten_dm', cot: 'TEN_DM', nhan: 'Tên danh mục', batBuoc: true }],
});

// ---- Sản phẩm ----
router.get(
  '/san-pham',
  wrap(async (req, res) => {
    res.json(
      await db.truyVan(
        `SELECT sp.MA_SP, sp.MA_DM, dm.TEN_DM, sp.TEN_SP, sp.GIA_NIEM_YET, sp.TRANG_THAI
           FROM SAN_PHAM sp JOIN DANH_MUC dm ON dm.MA_DM = sp.MA_DM
          WHERE (:dang_ban IS NULL OR sp.TRANG_THAI = 'DANG_BAN')
          ORDER BY sp.MA_DM, sp.MA_SP`,
        { dang_ban: db.chuoi(req.query.dang_ban === '1' ? '1' : null) }
      )
    );
  })
);
taoCrud({
  duong: '/san-pham',
  bang: 'SAN_PHAM',
  khoa: 'MA_SP',
  tenKhoaBind: 'ma_sp',
  truong: [
    { ten: 'ma_dm', cot: 'MA_DM', nhan: 'Danh mục', kieu: 'so', batBuoc: true },
    { ten: 'ten_sp', cot: 'TEN_SP', nhan: 'Tên sản phẩm', batBuoc: true },
    { ten: 'gia_niem_yet', cot: 'GIA_NIEM_YET', nhan: 'Giá niêm yết', kieu: 'so', batBuoc: true },
    { ten: 'trang_thai', cot: 'TRANG_THAI', nhan: 'Trạng thái', macDinh: 'DANG_BAN', batBuoc: true },
  ],
});

module.exports = router;
