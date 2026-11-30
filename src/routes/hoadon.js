// Hóa đơn, chốt kỳ, nhật ký.
const express = require('express');
const db = require('../db');
const { loiNhap } = require('../loi');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;
const RE_NGAY_GIO = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/;
const RE_THANG = /^\d{4}-\d{2}$/;
const TRANG_THAI_HD = ['HOAN_THANH', 'DA_HUY'];

// Giờ hiện tại theo múi giờ Việt Nam, dạng 'YYYY-MM-DD HH24:MI:SS'.
function bayGio() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function chuanHoaNgayLap(v) {
  if (v === undefined || v === null || v === '') return bayGio();
  const s = String(v).trim();
  if (RE_NGAY.test(s)) return `${s} 00:00:00`;
  const m = RE_NGAY_GIO.exec(s);
  if (m) return `${m[1]} ${m[2]}${m[3] || ':00'}`;
  throw loiNhap('Ngày lập phải có dạng YYYY-MM-DD hoặc YYYY-MM-DDTHH:MM.');
}

// ---- Hóa đơn ----
router.get(
  '/hoa-don',
  wrap(async (req, res) => {
    const { ma_ch, tu, den, trang_thai } = req.query;
    if (tu && !RE_NGAY.test(tu)) throw loiNhap('Tham số "tu" phải có dạng YYYY-MM-DD.');
    if (den && !RE_NGAY.test(den)) throw loiNhap('Tham số "den" phải có dạng YYYY-MM-DD.');
    if (trang_thai && !TRANG_THAI_HD.includes(trang_thai)) throw loiNhap('Trạng thái hóa đơn không hợp lệ.');
    const gioiHan = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
    res.json(
      await db.truyVan(
        `SELECT hd.MA_HD, hd.MA_CH, ch.TEN_CH, hd.MA_NV, nv.HO_TEN,
                TO_CHAR(hd.NGAY_LAP, 'YYYY-MM-DD HH24:MI') AS NGAY_LAP, hd.TRANG_THAI,
                (SELECT NVL(SUM(ct.THANH_TIEN), 0) FROM CHI_TIET_HOA_DON ct WHERE ct.MA_HD = hd.MA_HD) AS TONG_TIEN
           FROM HOA_DON hd
           JOIN CUA_HANG ch ON ch.MA_CH = hd.MA_CH
           JOIN NHAN_VIEN nv ON nv.MA_NV = hd.MA_NV
          WHERE (:ma_ch IS NULL OR hd.MA_CH = :ma_ch)
            AND (:tu IS NULL OR hd.NGAY_LAP >= TO_DATE(:tu, 'YYYY-MM-DD'))
            AND (:den IS NULL OR hd.NGAY_LAP < TO_DATE(:den, 'YYYY-MM-DD') + 1)
            AND (:tt IS NULL OR hd.TRANG_THAI = :tt)
          ORDER BY hd.NGAY_LAP DESC, hd.MA_HD DESC
          FETCH FIRST :gh ROWS ONLY`,
        { ma_ch: db.so(ma_ch), tu: db.chuoi(tu), den: db.chuoi(den), tt: db.chuoi(trang_thai), gh: db.so(gioiHan) }
      )
    );
  })
);

router.get(
  '/hoa-don/:id',
  wrap(async (req, res) => {
    const id = db.so(req.params.id);
    const [hd] = await db.truyVan(
      `SELECT hd.MA_HD, hd.MA_CH, ch.TEN_CH, hd.MA_NV, nv.HO_TEN,
              TO_CHAR(hd.NGAY_LAP, 'YYYY-MM-DD HH24:MI') AS NGAY_LAP, hd.TRANG_THAI,
              (SELECT 1 FROM KY_CHOT_SO k WHERE k.THANG_KY = TRUNC(hd.NGAY_LAP, 'MM')) AS DA_CHOT_KY
         FROM HOA_DON hd
         JOIN CUA_HANG ch ON ch.MA_CH = hd.MA_CH
         JOIN NHAN_VIEN nv ON nv.MA_NV = hd.MA_NV
        WHERE hd.MA_HD = :id`,
      { id }
    );
    if (!hd) throw loiNhap('Không tìm thấy hóa đơn.', 404);
    const chiTiet = await db.truyVan(
      `SELECT ct.MA_SP, sp.TEN_SP, ct.SO_LUONG, ct.DON_GIA, ct.THANH_TIEN
         FROM CHI_TIET_HOA_DON ct JOIN SAN_PHAM sp ON sp.MA_SP = ct.MA_SP
        WHERE ct.MA_HD = :id ORDER BY sp.TEN_SP`,
      { id }
    );
    hd.da_chot_ky = !!hd.da_chot_ky;
    res.json({ ...hd, chi_tiet: chiTiet, tong_tien: chiTiet.reduce((t, x) => t + x.thanh_tien, 0) });
  })
);

router.post(
  '/hoa-don',
  wrap(async (req, res) => {
    const { ma_ch, ma_nv, ngay_lap, chi_tiet } = req.body || {};
    if (!Number.isInteger(Number(ma_ch)) || !Number.isInteger(Number(ma_nv))) {
      throw loiNhap('Thiếu cửa hàng hoặc nhân viên lập hóa đơn.');
    }
    if (!Array.isArray(chi_tiet) || chi_tiet.length === 0) {
      throw loiNhap('Hóa đơn phải có ít nhất một dòng chi tiết.');
    }
    const json = JSON.stringify(chi_tiet.map((d) => ({ ma_sp: Number(d.ma_sp), so_luong: Number(d.so_luong) })));
    const ngay = chuanHoaNgayLap(ngay_lap);
    const maHd = await db.giaoDich(async (conn) => {
      const r = await conn.execute(
        `BEGIN PKG_DOANH_THU.sp_ghi_nhan_hoa_don(:ma_ch, :ma_nv,
              TO_DATE(:ngay, 'YYYY-MM-DD HH24:MI:SS'), :ct, :ma_hd); END;`,
        {
          ma_ch: db.so(ma_ch),
          ma_nv: db.so(ma_nv),
          ngay: db.chuoi(ngay),
          ct: db.chuoi(json),
          ma_hd: { dir: db.oracledb.BIND_OUT, type: db.oracledb.NUMBER },
        }
      );
      return r.outBinds.ma_hd;
    });
    res.status(201).json({ ma_hd: maHd });
  })
);

router.post(
  '/hoa-don/:id/huy',
  wrap(async (req, res) => {
    await db.giaoDich((conn) =>
      conn.execute(`BEGIN PKG_DOANH_THU.sp_huy_hoa_don(:id); END;`, { id: db.so(req.params.id) })
    );
    res.json({ ok: true });
  })
);

// ---- Chốt kỳ ----
router.get(
  '/ky-chot-so',
  wrap(async (req, res) => {
    res.json(
      await db.truyVan(
        `SELECT TO_CHAR(THANG_KY, 'YYYY-MM') AS THANG_KY,
                TO_CHAR(NGAY_CHOT, 'YYYY-MM-DD HH24:MI') AS NGAY_CHOT, NGUOI_CHOT, GHI_CHU
           FROM KY_CHOT_SO ORDER BY THANG_KY DESC`
      )
    );
  })
);

router.post(
  '/ky-chot-so',
  wrap(async (req, res) => {
    const { thang, nguoi_chot, ghi_chu } = req.body || {};
    if (!RE_THANG.test(String(thang || ''))) throw loiNhap('Tháng chốt phải có dạng YYYY-MM.');
    await db.giaoDich((conn) =>
      conn.execute(`BEGIN PKG_DOANH_THU.sp_chot_ky(TO_DATE(:thang, 'YYYY-MM'), :nguoi, :ghi); END;`, {
        thang: db.chuoi(thang),
        nguoi: db.chuoi(nguoi_chot || 'Quản lý'),
        ghi: db.chuoi(ghi_chu),
      })
    );
    res.status(201).json({ ok: true });
  })
);

// ---- Nhật ký ----
router.get(
  '/nhat-ky',
  wrap(async (req, res) => {
    const { hanh_dong } = req.query;
    if (hanh_dong && !['INSERT', 'UPDATE', 'DELETE'].includes(hanh_dong)) throw loiNhap('Hành động không hợp lệ.');
    const gioiHan = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
    res.json(
      await db.truyVan(
        `SELECT MA_NK, MA_HD, HANH_DONG, TO_CHAR(THOI_GIAN, 'YYYY-MM-DD HH24:MI:SS') AS THOI_GIAN,
                NGUOI_THUC_HIEN, NOI_DUNG_CU, NOI_DUNG_MOI
           FROM NHAT_KY_HOA_DON
          WHERE (:ma_hd IS NULL OR MA_HD = :ma_hd)
            AND (:hd IS NULL OR HANH_DONG = :hd)
          ORDER BY MA_NK DESC
          FETCH FIRST :gh ROWS ONLY`,
        { ma_hd: db.so(req.query.ma_hd), hd: db.chuoi(hanh_dong), gh: db.so(gioiHan) }
      )
    );
  })
);

module.exports = router;
