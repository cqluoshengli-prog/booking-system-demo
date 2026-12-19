const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'booking.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    service TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    notes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );
`);

// 初始化默认管理员：admin / admin123
const admin = db.prepare('SELECT id FROM admins WHERE username = ?').get('admin');
if (!admin) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run('admin', hash);
}

// 首次运行写入几条演示数据，方便直接看到后台效果
const count = db.prepare('SELECT COUNT(*) AS c FROM bookings').get().c;
if (count === 0) {
  const insert = db.prepare(
    'INSERT INTO bookings (name, phone, service, date, time, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const rows = [
    ['张先生', '13800000001', '企业官网改版', '2026-12-22', '10:00', '需要响应式 + SEO 基础', 'pending'],
    ['李女士', '13800000002', '预约报名系统', '2026-12-22', '14:00', '有后台管理和导出需求', 'confirmed'],
    ['王先生', '13800000003', 'H5 互动小游戏', '2026-12-23', '09:30', '活动抽奖玩法，两周内上线', 'pending'],
    ['赵女士', '13800000004', '小程序 / Web 工具站', '2026-12-23', '16:00', '先做 MVP，后续迭代', 'completed'],
    ['陈先生', '13800000005', 'Cocos 小游戏适配', '2026-12-24', '11:00', '横屏铺满 + 性能优化', 'pending'],
    ['刘女士', '13800000006', '数据管理后台', '2026-12-24', '15:30', '需要登录、筛选、导出 Excel', 'cancelled']
  ];
  const tx = db.transaction((list) => list.forEach((r) => insert.run(...r)));
  tx(rows);
}

module.exports = db;
