require('dotenv').config();
const path = require('path');
const express = require('express');
const db = require('./db');
const { dichLoi } = require('./loi');

const app = express();
app.use(express.json({ limit: '200kb' }));

app.use(express.static(path.join(__dirname, '..', 'public')));
// Chart.js phục vụ từ node_modules để chạy được khi không có Internet.
// (chart.js 4 không cho require('chart.js/package.json'), nên lấy thư mục dist từ file chính.)
app.use('/vendor/chart', express.static(path.dirname(require.resolve('chart.js'))));

app.get('/api/suc-khoe', async (req, res, next) => {
  try {
    const [r] = await db.truyVan('SELECT SYSDATE AS BAY_GIO FROM DUAL');
    res.json({ ok: true, bay_gio_csdl: r.bay_gio });
  } catch (err) {
    next(err);
  }
});

app.use('/api', require('./routes/danhmuc'));
app.use('/api', require('./routes/hoadon'));
app.use('/api', require('./routes/baocao'));

app.use('/api', (req, res) => res.status(404).json({ loi: 'Không tìm thấy API này.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400) {
    return res.status(400).json({ loi: 'Dữ liệu gửi lên không phải JSON hợp lệ.' });
  }
  const { status, thongBao } = dichLoi(err);
  res.status(status).json({ loi: thongBao });
});

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await db.khoiTao();
  } catch (err) {
    console.error('Không tạo được connection pool:', err.message);
    console.error('Kiểm tra Docker đã chạy, đã `npm run db:init` và file .env đúng chưa.');
    process.exit(1);
  }
  const server = app.listen(PORT, () => console.log(`Server chạy tại http://localhost:${PORT}`));
  const tat = async () => {
    server.close();
    await db.dong().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', tat);
  process.on('SIGTERM', tat);
})();
