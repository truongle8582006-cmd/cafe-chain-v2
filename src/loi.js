// Chuyển lỗi Oracle thành thông báo tiếng Việt cho người dùng.
const LOI_NGHIEP_VU = {
  20001: 'Cửa hàng không hợp lệ hoặc không ở trạng thái hoạt động.',
  20002: 'Nhân viên không thuộc cửa hàng hoặc đã nghỉ việc.',
  20003: 'Sản phẩm không tồn tại hoặc đã ngừng bán.',
  20004: 'Số lượng không hợp lệ (phải là số nguyên lớn hơn 0).',
  20005: 'Hóa đơn phải có ít nhất một dòng chi tiết.',
  20006: 'Ngày lập không hợp lệ (ở tương lai hoặc trước ngày khai trương của cửa hàng).',
  20007: 'Kỳ báo cáo đã chốt, không được thêm, sửa hoặc xóa hóa đơn thuộc kỳ này.',
  20008: 'Hóa đơn không tồn tại hoặc đã bị hủy.',
  20009: 'Kỳ này đã được chốt trước đó.',
};

// Lỗi do người dùng nhập sai (kiểm tra ở tầng API).
function loiNhap(thongBao, status = 400) {
  const e = new Error(thongBao);
  e.nguoiDung = true;
  e.status = status;
  return e;
}

function dichLoi(err) {
  if (err.nguoiDung) return { status: err.status || 400, thongBao: err.message };
  const n = err.errorNum;
  if (LOI_NGHIEP_VU[n]) return { status: 409, thongBao: LOI_NGHIEP_VU[n] };
  switch (n) {
    case 1:
      return { status: 409, thongBao: 'Dữ liệu bị trùng (tên hoặc mã đã tồn tại).' };
    case 1400:
    case 1407:
      return { status: 400, thongBao: 'Thiếu thông tin bắt buộc.' };
    case 2290:
      return { status: 400, thongBao: 'Giá trị không hợp lệ (vi phạm ràng buộc dữ liệu).' };
    case 2291:
      return { status: 400, thongBao: 'Mã tham chiếu không tồn tại (cửa hàng, nhân viên, danh mục hoặc sản phẩm).' };
    case 2292:
      return { status: 409, thongBao: 'Không thể xóa vì còn dữ liệu liên quan.' };
    case 12899:
      return { status: 400, thongBao: 'Giá trị nhập quá dài.' };
    case 1861:
    case 1843:
    case 1847:
    case 1830:
      return { status: 400, thongBao: 'Ngày/tháng không đúng định dạng.' };
    case 1017:
      return { status: 503, thongBao: 'Không đăng nhập được Oracle: kiểm tra DB_USER/DB_PASSWORD trong .env và đã chạy npm run db:init chưa.' };
    case 12541:
    case 12514:
    case 12545:
      return { status: 503, thongBao: 'Không kết nối được Oracle. Kiểm tra container Docker đã chạy xong chưa.' };
    default:
      console.error(err);
      return { status: 500, thongBao: 'Lỗi hệ thống: ' + (err.message || 'không rõ nguyên nhân') };
  }
}

module.exports = { dichLoi, loiNhap, LOI_NGHIEP_VU };
