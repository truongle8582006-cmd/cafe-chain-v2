/*
 * Cài đặt cơ sở dữ liệu:
 *   npm run db:init        Tạo lại user ứng dụng + chạy 01, 02, 03 (XÓA dữ liệu cũ của user đó)
 *   npm run db:index       Chạy 04_chi_muc.sql
 *   npm run db:drop-index  Chạy 05_bo_chi_muc.sql
 * Các file .sql dùng dấu "/" đứng một mình trên dòng để ngăn cách câu lệnh.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const oracledb = require('oracledb');

const cfg = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || '1521',
  service: process.env.DB_SERVICE || 'FREEPDB1',
  adminPwd: process.env.ORACLE_PWD || 'Oracle_123',
  user: (process.env.DB_USER || 'cafe').toUpperCase(),
  password: process.env.DB_PASSWORD || 'Cafe_2026',
};
const connectString = `${cfg.host}:${cfg.port}/${cfg.service}`;
const SQL_DIR = path.join(__dirname, 'sql');

if (!/^[A-Z][A-Z0-9_]*$/.test(cfg.user) || !/^[A-Za-z0-9_#$]+$/.test(cfg.password)) {
  console.error('DB_USER / DB_PASSWORD chỉ được chứa chữ, số, dấu gạch dưới.');
  process.exit(1);
}

const ngu = (ms) => new Promise((r) => setTimeout(r, ms));

function tachLenh(text) {
  return text
    .split(/^\s*\/\s*$/m)
    .map((s) => s.trim())
    .filter((s) => s.replace(/^--.*$/gm, '').trim() !== '');
}

// Trigger chứa :NEW / :OLD, driver có thể hiểu nhầm là biến bind -> chạy qua EXECUTE IMMEDIATE.
function chuanBi(lenh) {
  const sach = lenh.replace(/^(\s*--.*\n)+/, '').trim();
  if (/^CREATE\s+(OR\s+REPLACE\s+)?TRIGGER/i.test(sach)) {
    return `BEGIN EXECUTE IMMEDIATE '${sach.replace(/'/g, "''")}'; END;`;
  }
  return lenh;
}

async function chayFile(conn, ten) {
  const text = fs.readFileSync(path.join(SQL_DIR, ten), 'utf8');
  const lenhs = tachLenh(text);
  process.stdout.write(`→ ${ten} (${lenhs.length} câu lệnh) ... `);
  const t0 = Date.now();
  for (const lenh of lenhs) {
    try {
      await conn.execute(chuanBi(lenh));
    } catch (err) {
      console.error(`\nLỗi ở câu lệnh:\n${lenh.slice(0, 200)}\n\n${err.message}`);
      throw err;
    }
  }
  // CREATE PROCEDURE/PACKAGE/TRIGGER biên dịch lỗi không ném exception, nên kiểm tra USER_ERRORS.
  const loi = await conn.execute(
    `SELECT name, type, line, position, text FROM user_errors WHERE attribute = 'ERROR' ORDER BY name, type, sequence`
  );
  if (loi.rows.length) {
    console.error('\nLỗi biên dịch PL/SQL:');
    for (const r of loi.rows) console.error(`  ${r.TYPE} ${r.NAME} dòng ${r.LINE}:${r.POSITION} - ${r.TEXT}`);
    throw new Error('Biên dịch PL/SQL thất bại');
  }
  console.log(`xong (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

async function ketNoiAdmin() {
  for (let i = 1; i <= 60; i++) {
    try {
      return await oracledb.getConnection({ user: 'system', password: cfg.adminPwd, connectString });
    } catch (err) {
      if (i === 1) console.log(`Đang chờ Oracle (${connectString}) khởi động, lần đầu có thể mất vài phút...`);
      if (i === 60) throw err;
      await ngu(5000);
    }
  }
}

// Báo rõ lỗi xảy ra ở bước nào của phần quản trị.
async function buoc(ten, fn) {
  try {
    return await fn();
  } catch (err) {
    console.error(`\nLỗi ở bước "${ten}": ${err.message}`);
    throw err;
  }
}

// DBMS_RANDOM thuộc SYS: SYSTEM có thể không được cấp quyền (ORA-01031) -> thử lại bằng SYS.
// Thường PUBLIC đã có sẵn quyền này, nên nếu vẫn không cấp được thì chỉ cảnh báo.
async function capQuyenDbmsRandom(admin) {
  const sql = `GRANT EXECUTE ON DBMS_RANDOM TO ${cfg.user}`;
  try {
    await admin.execute(sql);
    return;
  } catch (err) {
    if (err.errorNum !== 1031) throw err;
  }
  try {
    const sys = await oracledb.getConnection({ user: 'sys', password: cfg.adminPwd, connectString, privilege: oracledb.SYSDBA });
    try {
      await sys.execute(sql);
      console.log('  (đã cấp quyền DBMS_RANDOM bằng SYS)');
    } finally {
      await sys.close();
    }
  } catch (err) {
    console.warn(`  (Cảnh báo) Không cấp được EXECUTE ON DBMS_RANDOM: ${err.message}`);
    console.warn('  Thường PUBLIC đã có sẵn quyền này nên có thể bỏ qua; nếu bước sinh dữ liệu báo lỗi DBMS_RANDOM thì nhắn lại.');
  }
}

async function main() {
  const arg = process.argv[2];
  oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

  if (arg === '--index' || arg === '--drop-index') {
    const conn = await oracledb.getConnection({ user: cfg.user, password: cfg.password, connectString });
    try {
      await chayFile(conn, arg === '--index' ? '04_chi_muc.sql' : '05_bo_chi_muc.sql');
    } finally {
      await conn.close();
    }
    return;
  }

  const admin = await ketNoiAdmin();
  try {
    const r = await admin.execute(`SELECT COUNT(*) AS N FROM dba_users WHERE username = :u`, { u: cfg.user });
    if (r.rows[0].N > 0) {
      console.log(`→ Xóa user ${cfg.user} cũ (nếu báo ORA-01940 hãy tắt server Node rồi chạy lại)`);
      await admin.execute(`DROP USER ${cfg.user} CASCADE`);
    }
    console.log(`→ Tạo user ${cfg.user}`);
    await buoc('tạo user', () =>
      admin.execute(
        `CREATE USER ${cfg.user} IDENTIFIED BY "${cfg.password}" DEFAULT TABLESPACE USERS QUOTA UNLIMITED ON USERS`
      )
    );
    await buoc('cấp quyền tạo bảng/package/trigger', () =>
      admin.execute(
        `GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE, CREATE TRIGGER, CREATE SEQUENCE TO ${cfg.user}`
      )
    );
    await capQuyenDbmsRandom(admin);
  } finally {
    await admin.close();
  }

  const conn = await oracledb.getConnection({ user: cfg.user, password: cfg.password, connectString });
  try {
    await chayFile(conn, '01_schema.sql');
    await chayFile(conn, '02_plsql.sql');
    await chayFile(conn, '03_du_lieu_mau.sql');
    const kq = await conn.execute(
      `SELECT (SELECT COUNT(*) FROM CUA_HANG) AS CH, (SELECT COUNT(*) FROM NHAN_VIEN) AS NV,
              (SELECT COUNT(*) FROM SAN_PHAM) AS SP, (SELECT COUNT(*) FROM HOA_DON) AS HD,
              (SELECT COUNT(*) FROM CHI_TIET_HOA_DON) AS CT FROM DUAL`
    );
    const k = kq.rows[0];
    console.log(`\nHoàn tất: ${k.CH} cửa hàng, ${k.NV} nhân viên, ${k.SP} sản phẩm, ${k.HD} hóa đơn, ${k.CT} dòng chi tiết.`);
    console.log('Chạy ứng dụng: npm start  →  http://localhost:3000');
  } finally {
    await conn.close();
  }
}

main().catch((err) => {
  console.error('\nThất bại:', err.message);
  process.exit(1);
});
