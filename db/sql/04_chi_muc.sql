-- =====================================================================
-- 04_chi_muc.sql - Chỉ mục tối ưu (chạy bằng node db/setup.js --index)
-- Cách đo trước/sau (Chương 4 của báo cáo):
--   EXPLAIN PLAN FOR <truy vấn xếp hạng cửa hàng theo tháng>;
--   SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY);
-- Chạy node db/setup.js --drop-index để quay lại trạng thái chưa có chỉ mục.
-- =====================================================================

CREATE INDEX IDX_HD_CH_NGAY ON HOA_DON (MA_CH, NGAY_LAP)
/
CREATE INDEX IDX_HD_THANG_CH ON HOA_DON (TRUNC(NGAY_LAP, 'MM'), MA_CH)
/
CREATE INDEX IDX_HD_NV ON HOA_DON (MA_NV)
/
CREATE INDEX IDX_CTHD_SP ON CHI_TIET_HOA_DON (MA_SP)
/
CREATE INDEX IDX_NV_CH ON NHAN_VIEN (MA_CH)
/
CREATE INDEX IDX_SP_DM ON SAN_PHAM (MA_DM)
/
BEGIN
    DBMS_STATS.GATHER_SCHEMA_STATS(USER);
END;
/
