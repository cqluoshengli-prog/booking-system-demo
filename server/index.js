const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'booking-demo-secret-change-me';
const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function signToken(admin) {
  return jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, { expiresIn: '8h' });
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.indexOf('Bearer ') === 0 ? header.slice(7) : '';
  if (!token) return res.status(401).json({ message: '请先登录' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    return next();
  } catch (err) {
    return res.status(401).json({ message: '登录已过期，请重新登录' });
  }
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// 登录
app.post('/api/auth/login', (req, res) => {
  const username = clean(req.body && req.body.username);
  const password = clean(req.body && req.body.password);
  if (!username || !password) return res.status(400).json({ message: '请输入账号和密码' });
  const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return res.status(401).json({ message: '账号或密码错误' });
  }
  res.json({ token: signToken(admin), username: admin.username });
});

// 提交预约（公开）
app.post('/api/bookings', (req, res) => {
  const name = clean(req.body && req.body.name);
  const phone = clean(req.body && req.body.phone);
  const service = clean(req.body && req.body.service);
  const date = clean(req.body && req.body.date);
  const time = clean(req.body && req.body.time);
  const notes = clean(req.body && req.body.notes).slice(0, 500);

  if (name.length < 2 || name.length > 30) return res.status(400).json({ message: '请填写 2-30 个字的姓名' });
  if (!/^1[3-9]\d{9}$/.test(phone)) return res.status(400).json({ message: '请填写正确的 11 位手机号' });
  if (!service) return res.status(400).json({ message: '请选择服务类型' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ message: '请选择预约日期' });
  if (!/^\d{2}:\d{2}$/.test(time)) return res.status(400).json({ message: '请选择预约时间' });

  const info = db
    .prepare('INSERT INTO bookings (name, phone, service, date, time, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(name, phone, service, date, time, notes, 'pending');

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ message: '预约提交成功', booking });
});

// 按手机号查询自己的预约（公开）
app.get('/api/bookings/lookup', (req, res) => {
  const phone = clean(req.query && req.query.phone);
  if (!/^1[3-9]\d{9}$/.test(phone)) return res.status(400).json({ message: '请填写正确的手机号' });
  const list = db
    .prepare('SELECT id, name, phone, service, date, time, notes, status, created_at FROM bookings WHERE phone = ? ORDER BY date DESC, time DESC')
    .all(phone);
  res.json({ list });
});

// 后台列表（需要登录）
app.get('/api/admin/bookings', auth, (req, res) => {
  const status = clean(req.query && req.query.status);
  const keyword = clean(req.query && req.query.keyword);
  const clauses = [];
  const params = [];
  if (status && STATUSES.indexOf(status) >= 0) {
    clauses.push('status = ?');
    params.push(status);
  }
  if (keyword) {
    clauses.push('(name LIKE ? OR phone LIKE ? OR service LIKE ?)');
    const like = '%' + keyword + '%';
    params.push(like, like, like);
  }
  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
  const list = db
    .prepare('SELECT * FROM bookings ' + where + ' ORDER BY date DESC, time DESC, id DESC')
    .all(...params);
  res.json({ list });
});

// 后台统计
app.get('/api/admin/stats', auth, (req, res) => {
  const rows = db.prepare('SELECT status, COUNT(*) AS c FROM bookings GROUP BY status').all();
  const stats = { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  rows.forEach((r) => {
    stats[r.status] = r.c;
    stats.total += r.c;
  });
  const today = new Date();
  const todayStr =
    today.getFullYear() +
    '-' +
    String(today.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(today.getDate()).padStart(2, '0');
  const todayCount = db.prepare('SELECT COUNT(*) AS c FROM bookings WHERE date = ?').get(todayStr).c;
  stats.today = todayCount;
  res.json(stats);
});

// 修改状态
app.patch('/api/admin/bookings/:id/status', auth, (req, res) => {
  const id = Number(req.params.id);
  const status = clean(req.body && req.body.status);
  if (STATUSES.indexOf(status) < 0) return res.status(400).json({ message: '状态不合法' });
  const info = db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, id);
  if (!info.changes) return res.status(404).json({ message: '预约不存在' });
  res.json({ message: '状态已更新', booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) });
});

// 删除
app.delete('/api/admin/bookings/:id', auth, (req, res) => {
  const info = db.prepare('DELETE FROM bookings WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return res.status(404).json({ message: '预约不存在' });
  res.json({ message: '已删除' });
});

// 导出 CSV（Excel 可直接打开）
app.get('/api/admin/bookings/export.csv', auth, (req, res) => {
  const list = db.prepare('SELECT * FROM bookings ORDER BY date DESC, time DESC, id DESC').all();
  const statusText = { pending: '待确认', confirmed: '已确认', completed: '已完成', cancelled: '已取消' };
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = ['ID,姓名,手机号,服务类型,预约日期,预约时间,备注,状态,提交时间'];
  list.forEach((b) => {
    lines.push(
      [b.id, esc(b.name), esc(b.phone), esc(b.service), esc(b.date), esc(b.time), esc(b.notes), esc(statusText[b.status] || b.status), esc(b.created_at)].join(',')
    );
  });
  const csv = '\uFEFF' + lines.join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="bookings.csv"');
  res.send(csv);
});

// 非 API 路由回退到前端
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('Booking demo server running: http://localhost:' + PORT);
  console.log('Admin login: admin / admin123');
});
