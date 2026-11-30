// Báo cáo phân tích doanh thu (gọi các thủ tục trong PKG_DOANH_THU).
const express = require('express');
const db = require('../db');
const { loiNhap } = require('../loi');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const RE_THANG = /^\d{4}-\d{2}$/;

// Tên thủ tục lấy từ danh sách cố định.
const BAO_CAO = {
  'xep-hang': 'sp_bao_cao_xep_hang',
  'luy-ke': 'sp_bao_cao_luy_ke',
  'tang-truong': 'sp_bao_cao_tang_truong',
  'nhan-vien': 'sp_bao_cao_nhan_vien',
  'ty-trong': 'sp_bao_cao_ty_trong',
};

router.get(
  '/bao-cao/khoang-thang',
  wrap(async (req, res) => {
    const [r] = await db.truyVan(
      `SELECT TO_CHAR(MIN(NGAY_LAP), 'YYYY-MM') AS TU, TO_CHAR(MAX(NGAY_LAP), 'YYYY-MM') AS DEN FROM HOA_DON`
    );
    res.json(r);
  })
);

router.get(
  '/bao-cao/:loai',
  wrap(async (req, res) => {
    const thuTuc = BAO_CAO[req.params.loai];
    if (!thuTuc) throw loiNhap('Loại báo cáo không tồn tại.', 404);
    const { ma_ch, tu, den, top } = req.query;
    if (tu && !RE_THANG.test(tu)) throw loiNhap('Tham số "tu" phải có dạng YYYY-MM.');
    if (den && !RE_THANG.test(den)) throw loiNhap('Tham số "den" phải có dạng YYYY-MM.');
    if (tu && den && tu > den) throw loiNhap('Tháng bắt đầu phải nhỏ hơn hoặc bằng tháng kết thúc.');

    const coTop = req.params.loai === 'nhan-vien';
    const binds = { ma_ch: db.so(ma_ch), tu: db.chuoi(tu), den: db.chuoi(den) };
    if (coTop) binds.top = db.so(Math.min(Math.max(parseInt(top, 10) || 3, 1), 10));
    const sql = `BEGIN PKG_DOANH_THU.${thuTuc}(:ma_ch, TO_DATE(:tu, 'YYYY-MM'), TO_DATE(:den, 'YYYY-MM')${
      coTop ? ', :top' : ''
    }, :kq); END;`;
    res.json(await db.goiCursor(sql, binds));
  })
);

module.exports = router;
