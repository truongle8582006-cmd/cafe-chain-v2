# Cafe Chain v2 - giao diện mới

Dùng lại backend (Express + Oracle) và dữ liệu có sẵn trong Docker của bạn; chỉ thay giao diện (thư mục `public/`).

## Chạy trên Windows
1. Mở Docker Desktop, đảm bảo container `cafedb` đã có dữ liệu (đã từng chạy `npm run db:init` ở bản cũ).
2. Bấm đúp `start.bat` (tự bật `cafedb`, cài thư viện lần đầu, mở http://localhost:3000).

Hoặc dùng lệnh: `docker start cafedb` → `npm install` → `npm start`. Đợi ~1 phút sau khi bật container.

## Lưu ý
- `.env` đã khớp với container cũ (mật khẩu `Cafe2026`, user `cafeweb` / `Cafe_2026`). Nếu bạn đổi, sửa lại trong `.env`.
- Chỉ chạy `npm run db:init` khi DB chưa có dữ liệu (lệnh này xóa và tạo lại).
- Tắt bản cũ trước (cùng cổng 3000), hoặc đổi `PORT` trong `.env`.
