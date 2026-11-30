-- =====================================================================
-- 03_du_lieu_mau.sql - Dữ liệu mẫu (khoảng 30.000 hóa đơn, 24 tháng 2024-2025)
-- Các tình huống biên được cài sẵn:
--   * Cửa hàng 7 khai trương 01/07/2024 (các tháng trước đó không có dòng nào)
--   * Cửa hàng 8 tạm ngừng bán trong tháng 03/2025 (doanh thu 0 -> tăng trưởng NULL tháng sau)
--   * Cửa hàng 1 và 2 có doanh thu BẰNG NHAU trong 06/2024 (đồng hạng RANK / DENSE_RANK)
--   * Khoảng 2% hóa đơn ở trạng thái DA_HUY (không tính vào doanh thu)
--   * Các kỳ 01/2024 - 06/2025 đã được chốt sổ
-- =====================================================================

-- Tắt trigger khi nạp dữ liệu hàng loạt cho nhanh (bật lại ở cuối script).
ALTER TRIGGER TRG_HD_KHOA_KY DISABLE
/
ALTER TRIGGER TRG_CTHD_KHOA_KY DISABLE
/
ALTER TRIGGER TRG_HD_NHAT_KY DISABLE
/

-- Danh mục, sản phẩm, cửa hàng, nhân viên
DECLARE
    TYPE t_ds IS VARRAY(20) OF VARCHAR2(30);
    v_ho  t_ds := t_ds('Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Võ', 'Đặng', 'Bùi');
    v_dem t_ds := t_ds('Văn', 'Thị', 'Minh', 'Ngọc', 'Quốc', 'Thanh');
    v_ten t_ds := t_ds('An', 'Bình', 'Cường', 'Dũng', 'Hà', 'Hạnh', 'Khoa', 'Lan',
                       'Linh', 'Minh', 'Nam', 'Phúc', 'Quân', 'Trang', 'Vy', 'Yến');
    v_i   NUMBER := 0;

    PROCEDURE them_sp(p_dm VARCHAR2, p_ten VARCHAR2, p_gia NUMBER) IS
    BEGIN
        INSERT INTO SAN_PHAM (MA_DM, TEN_SP, GIA_NIEM_YET)
        SELECT MA_DM, p_ten, p_gia FROM DANH_MUC WHERE TEN_DM = p_dm;
    END;

    PROCEDURE them_ch(p_ten VARCHAR2, p_dia_chi VARCHAR2, p_khu_vuc VARCHAR2, p_ngay DATE) IS
    BEGIN
        INSERT INTO CUA_HANG (TEN_CH, DIA_CHI, KHU_VUC, NGAY_KHAI_TRUONG)
        VALUES (p_ten, p_dia_chi, p_khu_vuc, p_ngay);
    END;
BEGIN
    INSERT INTO DANH_MUC (TEN_DM) VALUES ('Cà phê');
    INSERT INTO DANH_MUC (TEN_DM) VALUES ('Trà và trà sữa');
    INSERT INTO DANH_MUC (TEN_DM) VALUES ('Đá xay');
    INSERT INTO DANH_MUC (TEN_DM) VALUES ('Bánh ngọt');

    them_sp('Cà phê', 'Cà phê đen', 25000);
    them_sp('Cà phê', 'Cà phê sữa', 29000);
    them_sp('Cà phê', 'Bạc xỉu', 32000);
    them_sp('Cà phê', 'Americano', 39000);
    them_sp('Cà phê', 'Cappuccino', 45000);
    them_sp('Cà phê', 'Latte', 45000);
    them_sp('Cà phê', 'Espresso', 35000);
    them_sp('Cà phê', 'Cold brew', 49000);
    them_sp('Trà và trà sữa', 'Trà đào cam sả', 42000);
    them_sp('Trà và trà sữa', 'Trà vải', 42000);
    them_sp('Trà và trà sữa', 'Trà sen vàng', 45000);
    them_sp('Trà và trà sữa', 'Trà sữa trân châu', 45000);
    them_sp('Trà và trà sữa', 'Trà sữa matcha', 49000);
    them_sp('Trà và trà sữa', 'Trà chanh', 30000);
    them_sp('Trà và trà sữa', 'Trà gừng mật ong', 35000);
    them_sp('Trà và trà sữa', 'Hồng trà macchiato', 47000);
    them_sp('Đá xay', 'Cookies đá xay', 55000);
    them_sp('Đá xay', 'Matcha đá xay', 59000);
    them_sp('Đá xay', 'Chocolate đá xay', 55000);
    them_sp('Đá xay', 'Caramel đá xay', 59000);
    them_sp('Đá xay', 'Sinh tố bơ', 52000);
    them_sp('Đá xay', 'Sinh tố xoài', 49000);
    them_sp('Đá xay', 'Cà phê đá xay', 55000);
    them_sp('Đá xay', 'Dâu đá xay', 55000);
    them_sp('Bánh ngọt', 'Bánh tiramisu', 39000);
    them_sp('Bánh ngọt', 'Bánh mousse chanh dây', 39000);
    them_sp('Bánh ngọt', 'Bánh cheesecake', 42000);
    them_sp('Bánh ngọt', 'Croissant bơ', 32000);
    them_sp('Bánh ngọt', 'Bánh su kem', 25000);
    them_sp('Bánh ngọt', 'Bánh brownie', 35000);
    them_sp('Bánh ngọt', 'Bánh muffin việt quất', 30000);
    them_sp('Bánh ngọt', 'Bánh flan', 22000);

    them_ch('CF Nguyễn Huệ',     '12 Nguyễn Huệ, Bến Nghé',        'Quận 1',   DATE '2022-01-10');
    them_ch('CF Lê Văn Sỹ',      '215 Lê Văn Sỹ, Phường 13',       'Quận 3',   DATE '2022-06-15');
    them_ch('CF Phạm Văn Đồng',  '88 Phạm Văn Đồng, Hiệp Bình',    'Thủ Đức',  DATE '2022-11-20');
    them_ch('CF Võ Văn Ngân',    '47 Võ Văn Ngân, Linh Chiểu',     'Thủ Đức',  DATE '2023-03-05');
    them_ch('CF Cộng Hòa',       '300 Cộng Hòa, Phường 13',        'Tân Bình', DATE '2023-08-18');
    them_ch('CF Phan Xích Long', '102 Phan Xích Long, Phường 7',   'Phú Nhuận', DATE '2023-11-02');
    them_ch('CF Phú Mỹ Hưng',    '15 Nguyễn Lương Bằng, Tân Phú',  'Quận 7',   DATE '2024-07-01');
    them_ch('CF An Phú',         '66 Song Hành, An Phú',           'Thủ Đức',  DATE '2023-05-12');

    -- Mỗi cửa hàng 5 nhân viên: 1 quản lý, 1 thu ngân, 2 pha chế, 1 phục vụ
    FOR ch IN (SELECT MA_CH, NGAY_KHAI_TRUONG FROM CUA_HANG ORDER BY MA_CH) LOOP
        FOR k IN 1..5 LOOP
            v_i := v_i + 1;
            INSERT INTO NHAN_VIEN (MA_CH, HO_TEN, CHUC_VU, NGAY_VAO_LAM)
            VALUES (ch.MA_CH,
                    v_ho(MOD(v_i * 3, 8) + 1) || ' ' || v_dem(MOD(v_i * 5, 6) + 1) || ' ' || v_ten(MOD(v_i * 7, 16) + 1),
                    CASE k WHEN 1 THEN 'QUAN_LY' WHEN 2 THEN 'THU_NGAN' WHEN 5 THEN 'PHUC_VU' ELSE 'PHA_CHE' END,
                    ch.NGAY_KHAI_TRUONG);
        END LOOP;
    END LOOP;
    COMMIT;
END;
/

-- Sinh hóa đơn 24 tháng (có yếu tố mùa vụ và xu hướng tăng nhẹ)
DECLARE
    TYPE t_so IS TABLE OF NUMBER INDEX BY PLS_INTEGER;
    v_nv      t_so;   -- (ma_ch * 10 + số thứ tự 1..5) -> ma_nv
    v_sp_id   t_so;   -- vị trí 1..n -> ma_sp
    v_gia     t_so;   -- vị trí 1..n -> giá niêm yết
    v_dung    t_so;   -- sản phẩm đã chọn trong hóa đơn hiện tại
    v_n_sp    NUMBER := 0;
    v_thang   DATE;
    v_so_ngay NUMBER;
    v_so_hd   NUMBER;
    v_ngay    DATE;
    v_ma_hd   NUMBER;
    v_dong    NUMBER;
    v_vt      NUMBER;
    v_pi      NUMBER := ACOS(-1);
BEGIN
    DBMS_RANDOM.SEED(2026);

    FOR r IN (SELECT MA_CH, MA_NV, ROW_NUMBER() OVER (PARTITION BY MA_CH ORDER BY MA_NV) AS rn FROM NHAN_VIEN) LOOP
        v_nv(r.MA_CH * 10 + r.rn) := r.MA_NV;
    END LOOP;
    FOR r IN (SELECT MA_SP, GIA_NIEM_YET FROM SAN_PHAM ORDER BY MA_SP) LOOP
        v_n_sp := v_n_sp + 1;
        v_sp_id(v_n_sp) := r.MA_SP;
        v_gia(v_n_sp)   := r.GIA_NIEM_YET;
    END LOOP;

    FOR m IN 0..23 LOOP
        v_thang   := ADD_MONTHS(DATE '2024-01-01', m);
        v_so_ngay := EXTRACT(DAY FROM LAST_DAY(v_thang));

        FOR ch IN (SELECT MA_CH, NGAY_KHAI_TRUONG FROM CUA_HANG ORDER BY MA_CH) LOOP
            CONTINUE WHEN v_thang < TRUNC(ch.NGAY_KHAI_TRUONG, 'MM');
            CONTINUE WHEN ch.MA_CH = 8 AND v_thang = DATE '2025-03-01';

            v_so_hd := ROUND((100 + 12 * ch.MA_CH)
                             * (1 + 0.15 * SIN((m + 1) * v_pi / 6))
                             * (1 + 0.012 * m));

            FOR i IN 1..v_so_hd LOOP
                v_ngay := v_thang + TRUNC(DBMS_RANDOM.VALUE(0, v_so_ngay)) + DBMS_RANDOM.VALUE(7, 21) / 24;

                INSERT INTO HOA_DON (MA_CH, MA_NV, NGAY_LAP, TRANG_THAI)
                VALUES (ch.MA_CH,
                        v_nv(ch.MA_CH * 10 + TRUNC(DBMS_RANDOM.VALUE(1, 6))),
                        v_ngay,
                        CASE WHEN DBMS_RANDOM.VALUE < 0.02 THEN 'DA_HUY' ELSE 'HOAN_THANH' END)
                RETURNING MA_HD INTO v_ma_hd;

                v_dong := TRUNC(DBMS_RANDOM.VALUE(1, 6));
                v_dung.DELETE;
                FOR j IN 1..v_dong LOOP
                    LOOP
                        v_vt := TRUNC(DBMS_RANDOM.VALUE(1, v_n_sp + 1));
                        EXIT WHEN NOT v_dung.EXISTS(v_vt);
                    END LOOP;
                    v_dung(v_vt) := 1;
                    INSERT INTO CHI_TIET_HOA_DON (MA_HD, MA_SP, SO_LUONG, DON_GIA)
                    VALUES (v_ma_hd, v_sp_id(v_vt), TRUNC(DBMS_RANDOM.VALUE(1, 4)), v_gia(v_vt));
                END LOOP;
            END LOOP;
        END LOOP;
        COMMIT;
    END LOOP;
END;
/

-- Cài tình huống đồng hạng: bù một hóa đơn để doanh thu 06/2024 của cửa hàng 1 và 2 bằng nhau
DECLARE
    v1    NUMBER;
    v2    NUMBER;
    v_ch  NUMBER;
    v_nv  NUMBER;
    v_hd  NUMBER;
    FUNCTION dt(p_ch NUMBER) RETURN NUMBER IS
        v NUMBER;
    BEGIN
        SELECT NVL(SUM(ct.THANH_TIEN), 0) INTO v
          FROM HOA_DON hd JOIN CHI_TIET_HOA_DON ct ON ct.MA_HD = hd.MA_HD
         WHERE hd.MA_CH = p_ch AND hd.TRANG_THAI = 'HOAN_THANH'
           AND hd.NGAY_LAP >= DATE '2024-06-01' AND hd.NGAY_LAP < DATE '2024-07-01';
        RETURN v;
    END;
BEGIN
    v1 := dt(1);
    v2 := dt(2);
    IF v1 <> v2 THEN
        v_ch := CASE WHEN v1 < v2 THEN 1 ELSE 2 END;
        SELECT MIN(MA_NV) INTO v_nv FROM NHAN_VIEN WHERE MA_CH = v_ch;
        INSERT INTO HOA_DON (MA_CH, MA_NV, NGAY_LAP, TRANG_THAI)
        VALUES (v_ch, v_nv, DATE '2024-06-30' + 22 / 24, 'HOAN_THANH')
        RETURNING MA_HD INTO v_hd;
        INSERT INTO CHI_TIET_HOA_DON (MA_HD, MA_SP, SO_LUONG, DON_GIA)
        VALUES (v_hd, 1, 1, ABS(v1 - v2));
    END IF;
    COMMIT;
END;
/

ALTER TRIGGER TRG_HD_KHOA_KY ENABLE
/
ALTER TRIGGER TRG_CTHD_KHOA_KY ENABLE
/
ALTER TRIGGER TRG_HD_NHAT_KY ENABLE
/

-- Chốt sổ 18 kỳ đầu (01/2024 - 06/2025)
INSERT INTO KY_CHOT_SO (THANG_KY, NGUOI_CHOT, GHI_CHU)
SELECT ADD_MONTHS(DATE '2024-01-01', LEVEL - 1), 'admin', 'Chốt dữ liệu mẫu'
  FROM DUAL
CONNECT BY LEVEL <= 18
/

COMMIT
/

BEGIN
    DBMS_STATS.GATHER_SCHEMA_STATS(USER);
END;
/
