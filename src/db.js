// Kết nối Oracle qua connection pool (node-oracledb, chế độ Thin - không cần Instant Client).
require('dotenv').config();
const oracledb = require('oracledb');

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

let pool;

async function khoiTao() {
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '1521';
  const service = process.env.DB_SERVICE || 'FREEPDB1';
  pool = await oracledb.createPool({
    user: process.env.DB_USER || 'cafe',
    password: process.env.DB_PASSWORD || 'Cafe_2026',
    connectString: `${host}:${port}/${service}`,
    poolMin: 2,
    poolMax: 10,
    poolIncrement: 1,
    poolTimeout: 60,
  });
}

async function dong() {
  if (pool) await pool.close(5);
}

function thuongHoa(rows) {
  return (rows || []).map((r) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v]))
  );
}

// Biến bind có kiểu rõ ràng (tránh lỗi suy luận kiểu khi giá trị là NULL).
const chuoi = (v) => ({ dir: oracledb.BIND_IN, type: oracledb.STRING, val: v == null || v === '' ? null : String(v) });
const so = (v) => ({
  dir: oracledb.BIND_IN,
  type: oracledb.NUMBER,
  val: v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v),
});

async function layKetNoi() {
  const conn = await pool.getConnection();
  conn.clientId = 'cafe-web'; // hiện trong NGUOI_THUC_HIEN của nhật ký
  return conn;
}

// Một câu lệnh, tự commit.
async function chay(sql, binds = {}, opts = {}) {
  const conn = await layKetNoi();
  try {
    return await conn.execute(sql, binds, { autoCommit: true, ...opts });
  } finally {
    await conn.close();
  }
}

async function truyVan(sql, binds = {}) {
  const r = await chay(sql, binds, { autoCommit: false });
  return thuongHoa(r.rows);
}

// Nhiều bước trong một giao dịch: commit nếu thành công, rollback nếu lỗi.
async function giaoDich(fn) {
  const conn = await layKetNoi();
  try {
    const kq = await fn(conn);
    await conn.commit();
    return kq;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    await conn.close();
  }
}

// Gọi thủ tục trả về SYS_REFCURSOR qua biến bind :kq.
async function goiCursor(sql, binds) {
  const conn = await layKetNoi();
  try {
    const r = await conn.execute(sql, { ...binds, kq: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } });
    const rs = r.outBinds.kq;
    try {
      return thuongHoa(await rs.getRows());
    } finally {
      await rs.close();
    }
  } finally {
    await conn.close();
  }
}

module.exports = { oracledb, khoiTao, dong, chay, truyVan, giaoDich, goiCursor, chuoi, so };
