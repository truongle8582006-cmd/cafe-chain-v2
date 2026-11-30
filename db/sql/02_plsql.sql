-- =====================================================================
-- 02_plsql.sql - View, package PKG_DOANH_THU và các trigger
-- =====================================================================

-- Doanh thu theo cửa hàng x tháng. Dùng PARTITION OUTER JOIN để tháng không có
-- hóa đơn vẫn xuất hiện với doanh thu 0 (cần cho LAG/LEAD và lũy kế).
-- Lịch tháng chạy từ tháng có hóa đơn đầu tiên đến tháng có hóa đơn mới nhất.
CREATE OR REPLACE VIEW V_DT_CH_THANG AS
WITH thang AS (
    SELECT ADD_MONTHS(b.dau, LEVEL - 1) AS thang
    FROM (SELECT TRUNC(MIN(NGAY_LAP), 'MM') AS dau,
                 TRUNC(MAX(NGAY_LAP), 'MM') AS cuoi
          FROM HOA_DON) b
    CONNECT BY LEVEL <= MONTHS_BETWEEN(b.cuoi, b.dau) + 1
),
dt_tho AS (
    SELECT hd.MA_CH,
           TRUNC(hd.NGAY_LAP, 'MM') AS thang,
           SUM(ct.THANH_TIEN)       AS doanh_thu
    FROM HOA_DON hd
    JOIN CHI_TIET_HOA_DON ct ON ct.MA_HD = hd.MA_HD
    WHERE hd.TRANG_THAI = 'HOAN_THANH'
    GROUP BY hd.MA_CH, TRUNC(hd.NGAY_LAP, 'MM')
),
lap AS (
    SELECT dt.MA_CH, t.thang, NVL(dt.doanh_thu, 0) AS doanh_thu
    FROM thang t
    LEFT JOIN dt_tho dt PARTITION BY (MA_CH) ON (dt.thang = t.thang)
)
SELECT ch.MA_CH, ch.TEN_CH, l.thang AS THANG, l.doanh_thu AS DOANH_THU
FROM lap l
JOIN CUA_HANG ch ON ch.MA_CH = l.MA_CH
WHERE l.thang >= TRUNC(ch.NGAY_KHAI_TRUONG, 'MM')
/

CREATE OR REPLACE PACKAGE PKG_DOANH_THU AS
    FUNCTION fn_ky_da_chot(p_ngay IN DATE) RETURN NUMBER;
    FUNCTION fn_doanh_thu_thang(p_ma_ch IN NUMBER, p_thang IN DATE) RETURN NUMBER;
    FUNCTION fn_tang_truong(p_hien_tai IN NUMBER, p_ky_truoc IN NUMBER) RETURN NUMBER;

    -- p_chi_tiet là mảng JSON, mỗi phần tử gồm hai khóa ma_sp và so_luong
    PROCEDURE sp_ghi_nhan_hoa_don(
        p_ma_ch IN NUMBER, p_ma_nv IN NUMBER, p_ngay_lap IN DATE,
        p_chi_tiet IN VARCHAR2, p_ma_hd OUT NUMBER);
    PROCEDURE sp_huy_hoa_don(p_ma_hd IN NUMBER);
    PROCEDURE sp_chot_ky(p_thang IN DATE, p_nguoi_chot IN VARCHAR2, p_ghi_chu IN VARCHAR2 DEFAULT NULL);

    PROCEDURE sp_bao_cao_xep_hang  (p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR);
    PROCEDURE sp_bao_cao_luy_ke    (p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR);
    PROCEDURE sp_bao_cao_tang_truong(p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR);
    PROCEDURE sp_bao_cao_nhan_vien (p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_top IN NUMBER, p_kq OUT SYS_REFCURSOR);
    PROCEDURE sp_bao_cao_ty_trong  (p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR);
END PKG_DOANH_THU;
/

CREATE OR REPLACE PACKAGE BODY PKG_DOANH_THU AS

    FUNCTION fn_ky_da_chot(p_ngay IN DATE) RETURN NUMBER IS
        v_dem NUMBER;
    BEGIN
        SELECT COUNT(*) INTO v_dem FROM KY_CHOT_SO WHERE THANG_KY = TRUNC(p_ngay, 'MM');
        RETURN CASE WHEN v_dem > 0 THEN 1 ELSE 0 END;
    END fn_ky_da_chot;

    FUNCTION fn_doanh_thu_thang(p_ma_ch IN NUMBER, p_thang IN DATE) RETURN NUMBER IS
        v_kq NUMBER;
    BEGIN
        SELECT NVL(SUM(ct.THANH_TIEN), 0)
          INTO v_kq
          FROM HOA_DON hd
          JOIN CHI_TIET_HOA_DON ct ON ct.MA_HD = hd.MA_HD
         WHERE hd.MA_CH = p_ma_ch
           AND hd.TRANG_THAI = 'HOAN_THANH'
           AND hd.NGAY_LAP >= TRUNC(p_thang, 'MM')
           AND hd.NGAY_LAP <  ADD_MONTHS(TRUNC(p_thang, 'MM'), 1);
        RETURN v_kq;
    END fn_doanh_thu_thang;

    -- Tăng trưởng (%) so với kỳ trước; NULL nếu không có kỳ trước hoặc kỳ trước bằng 0.
    FUNCTION fn_tang_truong(p_hien_tai IN NUMBER, p_ky_truoc IN NUMBER) RETURN NUMBER IS
    BEGIN
        IF p_ky_truoc IS NULL OR p_ky_truoc = 0 THEN
            RETURN NULL;
        END IF;
        RETURN ROUND((p_hien_tai - p_ky_truoc) / p_ky_truoc * 100, 2);
    END fn_tang_truong;

    PROCEDURE sp_ghi_nhan_hoa_don(
        p_ma_ch IN NUMBER, p_ma_nv IN NUMBER, p_ngay_lap IN DATE,
        p_chi_tiet IN VARCHAR2, p_ma_hd OUT NUMBER) IS
        v_ch      CUA_HANG%ROWTYPE;
        v_dem     NUMBER;
        v_loi     NUMBER;
        v_dong    NUMBER;
        v_gia     SAN_PHAM.GIA_NIEM_YET%TYPE;
        v_tt      SAN_PHAM.TRANG_THAI%TYPE;
        -- Hệ thống chạy theo giờ Việt Nam, không phụ thuộc múi giờ của máy chủ CSDL.
        v_bay_gio DATE := CAST(SYSTIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh' AS DATE);
    BEGIN
        SAVEPOINT sp_dau;

        BEGIN
            SELECT * INTO v_ch FROM CUA_HANG WHERE MA_CH = p_ma_ch;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20001, 'Cửa hàng không hợp lệ hoặc không ở trạng thái hoạt động');
        END;
        IF v_ch.TRANG_THAI <> 'HOAT_DONG' THEN
            RAISE_APPLICATION_ERROR(-20001, 'Cửa hàng không hợp lệ hoặc không ở trạng thái hoạt động');
        END IF;

        SELECT COUNT(*) INTO v_dem
          FROM NHAN_VIEN
         WHERE MA_NV = p_ma_nv AND MA_CH = p_ma_ch AND TRANG_THAI = 'DANG_LAM';
        IF v_dem = 0 THEN
            RAISE_APPLICATION_ERROR(-20002, 'Nhân viên không thuộc cửa hàng hoặc đã nghỉ việc');
        END IF;

        IF p_ngay_lap IS NULL OR p_ngay_lap > v_bay_gio
           OR TRUNC(p_ngay_lap) < v_ch.NGAY_KHAI_TRUONG THEN
            RAISE_APPLICATION_ERROR(-20006, 'Ngày lập không hợp lệ (ở tương lai hoặc trước ngày khai trương)');
        END IF;

        IF fn_ky_da_chot(p_ngay_lap) = 1 THEN
            RAISE_APPLICATION_ERROR(-20007, 'Kỳ báo cáo đã chốt, không được thêm, sửa, xóa hóa đơn');
        END IF;

        SELECT CASE WHEN p_chi_tiet IS JSON THEN 1 ELSE 0 END INTO v_dem FROM DUAL;
        IF v_dem = 0 THEN
            RAISE_APPLICATION_ERROR(-20005, 'Hóa đơn phải có ít nhất một dòng chi tiết');
        END IF;

        SELECT COUNT(*),
               COUNT(CASE WHEN ma_sp IS NULL OR so_luong IS NULL OR so_luong <= 0
                               OR so_luong <> TRUNC(so_luong) THEN 1 END)
          INTO v_dong, v_loi
          FROM JSON_TABLE(p_chi_tiet, '$[*]'
                 COLUMNS (ma_sp    NUMBER PATH '$.ma_sp',
                          so_luong NUMBER PATH '$.so_luong'));
        IF v_dong = 0 THEN
            RAISE_APPLICATION_ERROR(-20005, 'Hóa đơn phải có ít nhất một dòng chi tiết');
        END IF;
        IF v_loi > 0 THEN
            RAISE_APPLICATION_ERROR(-20004, 'Số lượng không hợp lệ (phải là số nguyên lớn hơn 0)');
        END IF;

        INSERT INTO HOA_DON (MA_CH, MA_NV, NGAY_LAP, TRANG_THAI)
        VALUES (p_ma_ch, p_ma_nv, p_ngay_lap, 'HOAN_THANH')
        RETURNING MA_HD INTO p_ma_hd;

        -- Gộp các dòng trùng sản phẩm; đơn giá chụp lại từ giá niêm yết tại thời điểm bán.
        FOR r IN (SELECT ma_sp, SUM(so_luong) AS so_luong
                    FROM JSON_TABLE(p_chi_tiet, '$[*]'
                           COLUMNS (ma_sp    NUMBER PATH '$.ma_sp',
                                    so_luong NUMBER PATH '$.so_luong'))
                   GROUP BY ma_sp) LOOP
            BEGIN
                SELECT GIA_NIEM_YET, TRANG_THAI INTO v_gia, v_tt
                  FROM SAN_PHAM WHERE MA_SP = r.ma_sp;
            EXCEPTION
                WHEN NO_DATA_FOUND THEN
                    RAISE_APPLICATION_ERROR(-20003, 'Sản phẩm không tồn tại hoặc đã ngừng bán');
            END;
            IF v_tt <> 'DANG_BAN' THEN
                RAISE_APPLICATION_ERROR(-20003, 'Sản phẩm không tồn tại hoặc đã ngừng bán');
            END IF;
            INSERT INTO CHI_TIET_HOA_DON (MA_HD, MA_SP, SO_LUONG, DON_GIA)
            VALUES (p_ma_hd, r.ma_sp, r.so_luong, v_gia);
        END LOOP;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK TO sp_dau;
            p_ma_hd := NULL;
            RAISE;
    END sp_ghi_nhan_hoa_don;

    PROCEDURE sp_huy_hoa_don(p_ma_hd IN NUMBER) IS
        v_tt HOA_DON.TRANG_THAI%TYPE;
    BEGIN
        BEGIN
            SELECT TRANG_THAI INTO v_tt FROM HOA_DON WHERE MA_HD = p_ma_hd FOR UPDATE;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20008, 'Hóa đơn không tồn tại hoặc đã hủy');
        END;
        IF v_tt = 'DA_HUY' THEN
            RAISE_APPLICATION_ERROR(-20008, 'Hóa đơn không tồn tại hoặc đã hủy');
        END IF;
        -- Nếu hóa đơn thuộc kỳ đã chốt, trigger TRG_HD_KHOA_KY sẽ từ chối (ORA-20007).
        UPDATE HOA_DON SET TRANG_THAI = 'DA_HUY' WHERE MA_HD = p_ma_hd;
    END sp_huy_hoa_don;

    PROCEDURE sp_chot_ky(p_thang IN DATE, p_nguoi_chot IN VARCHAR2, p_ghi_chu IN VARCHAR2 DEFAULT NULL) IS
    BEGIN
        INSERT INTO KY_CHOT_SO (THANG_KY, NGUOI_CHOT, GHI_CHU)
        VALUES (TRUNC(p_thang, 'MM'), p_nguoi_chot, p_ghi_chu);
    EXCEPTION
        WHEN DUP_VAL_ON_INDEX THEN
            RAISE_APPLICATION_ERROR(-20009, 'Kỳ này đã được chốt trước đó');
    END sp_chot_ky;

    -- 1. Xếp hạng cửa hàng theo doanh thu từng tháng (RANK và DENSE_RANK).
    --    Hạng luôn tính trên toàn chuỗi; p_ma_ch chỉ lọc dòng hiển thị.
    PROCEDURE sp_bao_cao_xep_hang(p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_kq FOR
            SELECT ma_ch, ten_ch, TO_CHAR(thang, 'YYYY-MM') AS thang, doanh_thu, hang_rank, hang_dense
              FROM (SELECT ma_ch, ten_ch, thang, doanh_thu,
                           RANK()       OVER (PARTITION BY thang ORDER BY doanh_thu DESC) AS hang_rank,
                           DENSE_RANK() OVER (PARTITION BY thang ORDER BY doanh_thu DESC) AS hang_dense
                      FROM V_DT_CH_THANG)
             WHERE (p_tu  IS NULL OR thang >= TRUNC(p_tu,  'MM'))
               AND (p_den IS NULL OR thang <= TRUNC(p_den, 'MM'))
               AND (p_ma_ch IS NULL OR ma_ch = p_ma_ch)
             ORDER BY thang, hang_rank, ten_ch;
    END sp_bao_cao_xep_hang;

    -- 2. Doanh thu lũy kế từ đầu năm (cộng dồn từ tháng 1 của năm đó, kể cả khi
    --    khoảng lọc bắt đầu giữa năm).
    PROCEDURE sp_bao_cao_luy_ke(p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_kq FOR
            SELECT ma_ch, ten_ch, TO_CHAR(thang, 'YYYY-MM') AS thang, doanh_thu, luy_ke
              FROM (SELECT ma_ch, ten_ch, thang, doanh_thu,
                           SUM(doanh_thu) OVER (PARTITION BY ma_ch, EXTRACT(YEAR FROM thang)
                                                ORDER BY thang
                                                ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS luy_ke
                      FROM V_DT_CH_THANG)
             WHERE (p_tu  IS NULL OR thang >= TRUNC(p_tu,  'MM'))
               AND (p_den IS NULL OR thang <= TRUNC(p_den, 'MM'))
               AND (p_ma_ch IS NULL OR ma_ch = p_ma_ch)
             ORDER BY ten_ch, thang;
    END sp_bao_cao_luy_ke;

    -- 3. Tăng trưởng so với tháng trước (LAG 1), cùng kỳ năm trước (LAG 12) và tháng sau (LEAD 1).
    --    Kỳ trước bằng 0 hoặc không tồn tại -> NULL ("không áp dụng"), không phải 0%.
    PROCEDURE sp_bao_cao_tang_truong(p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_kq FOR
            SELECT ma_ch, ten_ch, TO_CHAR(thang, 'YYYY-MM') AS thang, doanh_thu,
                   ky_truoc, cung_ky, ky_sau,
                   ROUND((doanh_thu - ky_truoc) / NULLIF(ky_truoc, 0) * 100, 2) AS tang_truong_thang,
                   ROUND((doanh_thu - cung_ky)  / NULLIF(cung_ky,  0) * 100, 2) AS tang_truong_nam
              FROM (SELECT ma_ch, ten_ch, thang, doanh_thu,
                           LAG(doanh_thu, 1)  OVER (PARTITION BY ma_ch ORDER BY thang) AS ky_truoc,
                           LAG(doanh_thu, 12) OVER (PARTITION BY ma_ch ORDER BY thang) AS cung_ky,
                           LEAD(doanh_thu, 1) OVER (PARTITION BY ma_ch ORDER BY thang) AS ky_sau
                      FROM V_DT_CH_THANG)
             WHERE (p_tu  IS NULL OR thang >= TRUNC(p_tu,  'MM'))
               AND (p_den IS NULL OR thang <= TRUNC(p_den, 'MM'))
               AND (p_ma_ch IS NULL OR ma_ch = p_ma_ch)
             ORDER BY ten_ch, thang;
    END sp_bao_cao_tang_truong;

    -- 4. Top N nhân viên theo doanh thu trong từng cửa hàng và tháng.
    --    Lọc Top N ở truy vấn bao ngoài vì hàm cửa sổ chạy sau WHERE.
    PROCEDURE sp_bao_cao_nhan_vien(p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_top IN NUMBER, p_kq OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_kq FOR
            SELECT ma_ch, ten_ch, ma_nv, ho_ten, TO_CHAR(thang, 'YYYY-MM') AS thang,
                   doanh_thu, stt, hang, ty_trong
              FROM (SELECT d.ma_ch, ch.ten_ch, d.ma_nv, nv.ho_ten, d.thang, d.doanh_thu,
                           ROW_NUMBER() OVER (PARTITION BY d.ma_ch, d.thang ORDER BY d.doanh_thu DESC, d.ma_nv) AS stt,
                           RANK()       OVER (PARTITION BY d.ma_ch, d.thang ORDER BY d.doanh_thu DESC) AS hang,
                           ROUND(RATIO_TO_REPORT(d.doanh_thu) OVER (PARTITION BY d.ma_ch, d.thang) * 100, 2) AS ty_trong
                      FROM (SELECT hd.MA_CH AS ma_ch, hd.MA_NV AS ma_nv,
                                   TRUNC(hd.NGAY_LAP, 'MM') AS thang,
                                   SUM(ct.THANH_TIEN) AS doanh_thu
                              FROM HOA_DON hd
                              JOIN CHI_TIET_HOA_DON ct ON ct.MA_HD = hd.MA_HD
                             WHERE hd.TRANG_THAI = 'HOAN_THANH'
                             GROUP BY hd.MA_CH, hd.MA_NV, TRUNC(hd.NGAY_LAP, 'MM')) d
                      JOIN NHAN_VIEN nv ON nv.MA_NV = d.ma_nv
                      JOIN CUA_HANG  ch ON ch.MA_CH = d.ma_ch)
             WHERE stt <= NVL(p_top, 3)
               AND (p_tu  IS NULL OR thang >= TRUNC(p_tu,  'MM'))
               AND (p_den IS NULL OR thang <= TRUNC(p_den, 'MM'))
               AND (p_ma_ch IS NULL OR ma_ch = p_ma_ch)
             ORDER BY thang, ten_ch, stt;
    END sp_bao_cao_nhan_vien;

    -- 5. Tỷ trọng đóng góp của từng cửa hàng trong tháng (RATIO_TO_REPORT)
    --    và trung bình trượt 3 tháng (chỉ tính khi đủ 3 điểm dữ liệu).
    PROCEDURE sp_bao_cao_ty_trong(p_ma_ch IN NUMBER, p_tu IN DATE, p_den IN DATE, p_kq OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_kq FOR
            SELECT ma_ch, ten_ch, TO_CHAR(thang, 'YYYY-MM') AS thang, doanh_thu, ty_trong,
                   CASE WHEN so_diem >= 3 THEN tb_truot_3 END AS tb_truot_3
              FROM (SELECT ma_ch, ten_ch, thang, doanh_thu,
                           ROUND(RATIO_TO_REPORT(doanh_thu) OVER (PARTITION BY thang) * 100, 2) AS ty_trong,
                           ROUND(AVG(doanh_thu) OVER (PARTITION BY ma_ch ORDER BY thang
                                                      ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS tb_truot_3,
                           COUNT(*) OVER (PARTITION BY ma_ch ORDER BY thang
                                          ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS so_diem
                      FROM V_DT_CH_THANG)
             WHERE (p_tu  IS NULL OR thang >= TRUNC(p_tu,  'MM'))
               AND (p_den IS NULL OR thang <= TRUNC(p_den, 'MM'))
               AND (p_ma_ch IS NULL OR ma_ch = p_ma_ch)
             ORDER BY thang, ty_trong DESC, ten_ch;
    END sp_bao_cao_ty_trong;

END PKG_DOANH_THU;
/

-- Khóa kỳ: chặn thêm/sửa/xóa hóa đơn thuộc tháng đã chốt (kể cả khi sửa NGAY_LAP sang kỳ đã chốt).
CREATE OR REPLACE TRIGGER TRG_HD_KHOA_KY
BEFORE INSERT OR UPDATE OR DELETE ON HOA_DON
FOR EACH ROW
BEGIN
    IF (INSERTING OR UPDATING) AND PKG_DOANH_THU.fn_ky_da_chot(:NEW.NGAY_LAP) = 1 THEN
        RAISE_APPLICATION_ERROR(-20007, 'Kỳ báo cáo đã chốt, không được thêm, sửa, xóa hóa đơn');
    END IF;
    IF (UPDATING OR DELETING) AND PKG_DOANH_THU.fn_ky_da_chot(:OLD.NGAY_LAP) = 1 THEN
        RAISE_APPLICATION_ERROR(-20007, 'Kỳ báo cáo đã chốt, không được thêm, sửa, xóa hóa đơn');
    END IF;
END;
/

-- Khóa kỳ ở mức chi tiết: không cho sửa dòng chi tiết của hóa đơn thuộc kỳ đã chốt.
CREATE OR REPLACE TRIGGER TRG_CTHD_KHOA_KY
BEFORE INSERT OR UPDATE OR DELETE ON CHI_TIET_HOA_DON
FOR EACH ROW
DECLARE
    v_ngay DATE;
BEGIN
    SELECT NGAY_LAP INTO v_ngay FROM HOA_DON WHERE MA_HD = NVL(:NEW.MA_HD, :OLD.MA_HD);
    IF PKG_DOANH_THU.fn_ky_da_chot(v_ngay) = 1 THEN
        RAISE_APPLICATION_ERROR(-20007, 'Kỳ báo cáo đã chốt, không được thêm, sửa, xóa hóa đơn');
    END IF;
END;
/

-- Nhật ký thay đổi hóa đơn (ai, khi nào, giá trị cũ/mới).
CREATE OR REPLACE TRIGGER TRG_HD_NHAT_KY
AFTER INSERT OR UPDATE OR DELETE ON HOA_DON
FOR EACH ROW
DECLARE
    v_hanh_dong VARCHAR2(10);
    v_cu        VARCHAR2(500);
    v_moi       VARCHAR2(500);
BEGIN
    IF INSERTING THEN
        v_hanh_dong := 'INSERT';
    ELSIF UPDATING THEN
        v_hanh_dong := 'UPDATE';
    ELSE
        v_hanh_dong := 'DELETE';
    END IF;

    IF UPDATING OR DELETING THEN
        v_cu := 'MA_CH=' || :OLD.MA_CH || '; MA_NV=' || :OLD.MA_NV
             || '; NGAY_LAP=' || TO_CHAR(:OLD.NGAY_LAP, 'YYYY-MM-DD HH24:MI:SS')
             || '; TRANG_THAI=' || :OLD.TRANG_THAI;
    END IF;
    IF INSERTING OR UPDATING THEN
        v_moi := 'MA_CH=' || :NEW.MA_CH || '; MA_NV=' || :NEW.MA_NV
              || '; NGAY_LAP=' || TO_CHAR(:NEW.NGAY_LAP, 'YYYY-MM-DD HH24:MI:SS')
              || '; TRANG_THAI=' || :NEW.TRANG_THAI;
    END IF;

    INSERT INTO NHAT_KY_HOA_DON (MA_HD, HANH_DONG, NGUOI_THUC_HIEN, NOI_DUNG_CU, NOI_DUNG_MOI)
    VALUES (COALESCE(:NEW.MA_HD, :OLD.MA_HD), v_hanh_dong,
            NVL(SYS_CONTEXT('USERENV', 'CLIENT_IDENTIFIER'), SYS_CONTEXT('USERENV', 'SESSION_USER')),
            v_cu, v_moi);
END;
/
