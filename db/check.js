/*
 * npm run db:check - Kiểm tra nhanh toàn bộ hệ thống đã sẵn sàng chưa.
 * In ra từng mục [OK] / [LỖI] để biết chính xác chỗ nào hỏng.
 */
require('dotenv').config();
const oracledb = require('oracledb');
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

const cs = `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '1521'}/${process.env.DB_SERVICE || 'FREEPDB1'}`;
let loi = 0;
const ok = (m) => console.log(`[OK]   ${m}`);
const sai = (m) => { loi++; console.log(`[LỖI] ${m}`); };

async function main() {
  let conn;
  try {
    conn = await oracledb.getConnection({
      user: process.env.DB_USER || 'cafe',
      password: process.env.DB_PASSWORD || 'Cafe_2026',
      connectString: cs,
    });
    ok(`Kết nối Oracle (${cs}) bằng user ${(process.env.DB_USER || 'cafe').toUpperCase()}`);
  } catch (e) {
    sai(`Không kết nối được: ${e.message}`);
    console.log('\nGợi ý: 1) docker ps  -> thấy container Oracle đang "Up"?   2) đã chạy npm run db:init chưa?');
    console.log('       3) ORACLE_PWD / DB_USER / DB_PASSWORD trong file .env có đúng không?');
    process.exit(1);
  }

  try {
    for (const b of ['CUA_HANG', 'NHAN_VIEN', 'DANH_MUC', 'SAN_PHAM', 'HOA_DON', 'CHI_TIET_HOA_DON', 'KY_CHOT_SO', 'NHAT_KY_HOA_DON']) {
      const r = await conn.execute(`SELECT COUNT(*) AS N FROM ${b}`);
      (b === 'NHAT_KY_HOA_DON' || r.rows[0].N > 0) ? ok(`${b}: ${r.rows[0].N} dòng`) : sai(`${b}: rỗng (chạy lại npm run db:init)`);
    }

    const kh = await conn.execute(`SELECT object_type, object_name FROM user_objects WHERE status <> 'VALID'`);
    kh.rows.length ? kh.rows.forEach((x) => sai(`Đối tượng không hợp lệ: ${x.OBJECT_TYPE} ${x.OBJECT_NAME}`)) : ok('Package, view, trigger đều VALID');

    const tg = await conn.execute(`SELECT trigger_name, status FROM user_triggers ORDER BY 1`);
    tg.rows.forEach((x) => (x.STATUS === 'ENABLED' ? ok(`Trigger ${x.TRIGGER_NAME} đang bật`) : sai(`Trigger ${x.TRIGGER_NAME} đang TẮT`)));

    const v = await conn.execute(`SELECT COUNT(*) AS N FROM V_DT_CH_THANG`);
    v.rows[0].N > 0 ? ok(`View V_DT_CH_THANG: ${v.rows[0].N} dòng (cửa hàng x tháng)`) : sai('View V_DT_CH_THANG rỗng');

    const bc = await conn.execute(
      `BEGIN PKG_DOANH_THU.sp_bao_cao_xep_hang(NULL, DATE '2024-06-01', DATE '2024-06-01', :kq); END;`,
      { kq: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    const rows = await bc.outBinds.kq.getRows();
    await bc.outBinds.kq.close();
    const dongHang = rows.filter((x) => x.HANG_RANK === 1);
    rows.length ? ok(`Báo cáo xếp hạng 06/2024: ${rows.length} cửa hàng, ${dongHang.length} cửa hàng đồng hạng nhất (mong đợi 2)`) : sai('Báo cáo xếp hạng không trả dữ liệu');

    // Thử khóa kỳ: lập hóa đơn vào tháng đã chốt phải bị từ chối bằng ORA-20007.
    const nv = await conn.execute(`SELECT MIN(MA_NV) AS MA_NV FROM NHAN_VIEN WHERE MA_CH = 1`);
    const sp = await conn.execute(`SELECT MIN(MA_SP) AS MA_SP FROM SAN_PHAM`);
    try {
      await conn.execute(
        `BEGIN PKG_DOANH_THU.sp_ghi_nhan_hoa_don(1, :nv, DATE '2025-03-15', :ct, :id); END;`,
        {
          nv: nv.rows[0].MA_NV,
          ct: JSON.stringify([{ ma_sp: sp.rows[0].MA_SP, so_luong: 1 }]),
          id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        }
      );
      await conn.rollback();
      sai('Lập hóa đơn vào kỳ đã chốt (03/2025) KHÔNG bị chặn');
    } catch (e) {
      e.errorNum === 20007 ? ok('Khóa kỳ hoạt động: lập hóa đơn 15/03/2025 bị chặn (ORA-20007)') : sai(`Khóa kỳ trả lỗi lạ: ${e.message}`);
    }
  } catch (e) {
    sai(e.message);
  } finally {
    await conn.close();
  }

  console.log(loi ? `\nCó ${loi} mục lỗi, xem các dòng [LỖI] ở trên.` : '\nTẤT CẢ ĐỀU TỐT. Chạy: npm start  -> mở http://localhost:3000');
  process.exit(loi ? 1 : 0);
}
main();
