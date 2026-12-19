# 轻预约 · 预约报名管理系统 Demo

GitHub 仓库：https://github.com/cqluoshengli-prog/booking-system-demo

一个可运行的全栈 Demo：用户在线提交预约/报名，后台登录后查看、筛选、改状态、导出 CSV。

- 前端：Vue 3 + Vue Router（hash 路由，响应式）
- 后端：Node.js + Express 4
- 数据库：SQLite（better-sqlite3，本地文件 `data/booking.db`）
- 登录：JWT + bcryptjs 密码哈希
- 部署：单 Node 进程同时托管前端静态文件和 API

> 说明：为了兼容 Node 12 环境，前端使用 Vue 3 的 global build（免构建，文件在 `public/vendor/`）；生产环境可换成 Vite 构建，页面逻辑不变。

## 截图

![首页](screenshots/home.jpg)

![管理后台](screenshots/admin.jpg)

## 功能

### 用户端 `/`
- 提交预约：姓名、手机号、服务类型、日期、时间、备注
- 表单校验：姓名 2–30 字、手机号 11 位、日期/时间格式
- 提交成功返回预约编号
- 按手机号查询自己的预约及当前状态（待确认 / 已确认 / 已完成 / 已取消）

### 管理后台 `/admin`
- 登录：`admin / admin123`（JWT，8 小时过期）
- 统计卡片：总预约、待确认、已确认、已完成、已取消、今日预约
- 列表：按状态筛选、按姓名/手机号/服务搜索
- 操作：确认、完成、取消、删除
- 一键导出 CSV（带 BOM，Excel 可直接打开）
- 未登录访问自动跳转登录页；401 自动清理 token

## 目录结构

```
booking-system/
├─ server/
│  ├─ index.js        # Express 入口 + REST API
│  └─ db.js           # SQLite 初始化、默认管理员、演示数据
├─ public/
│  ├─ index.html
│  ├─ style.css
│  ├─ app.js          # Vue 3 页面（首页/登录/后台）
│  └─ vendor/         # vue.global.prod.js、vue-router.global.prod.js
├─ data/              # 运行后生成 booking.db
├─ package.json
└─ README.md
```

## 运行

要求：Node.js 12 及以上（已在 Node 12.22.12 验证）。

```bash
npm install
npm start
```

打开：

- 用户端：http://localhost:3000
- 管理后台：http://localhost:3000/#/admin/login
- 演示账号：`admin / admin123`

首次启动会自动建表、创建管理员，并写入 6 条演示预约。

## API

| 方法 | 路径 | 说明 | 鉴权 |
|---|---|---|---|
| GET | `/api/health` | 健康检查 | 否 |
| POST | `/api/auth/login` | 登录，返回 JWT | 否 |
| POST | `/api/bookings` | 提交预约 | 否 |
| GET | `/api/bookings/lookup?phone=` | 按手机号查询预约 | 否 |
| GET | `/api/admin/bookings?status=&keyword=` | 后台列表/筛选/搜索 | 是 |
| GET | `/api/admin/stats` | 后台统计 | 是 |
| PATCH | `/api/admin/bookings/:id/status` | 修改状态 | 是 |
| DELETE | `/api/admin/bookings/:id` | 删除预约 | 是 |
| GET | `/api/admin/bookings/export.csv` | 导出 CSV | 是 |

鉴权方式：请求头 `Authorization: Bearer <token>`。

## 数据库表

```sql
bookings(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
)

admins(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
)
```

## 部署建议

- 单机部署：服务器安装 Node 12+，`npm install --production`，用 pm2 守护 `node server/index.js`，Nginx 反向代理到 3000 端口。
- 数据备份：备份 `data/booking.db` 即可。
- 安全：生产环境请修改默认管理员密码，并设置环境变量 `JWT_SECRET`。
- 如需多端/多实例：把 SQLite 换成 MySQL/PostgreSQL，接口层不用改。

## 可扩展方向

- 预约时间段冲突校验、可预约时段配置
- 短信/邮件通知（阿里云短信、SMTP）
- 管理端多角色（管理员/客服）与操作日志
- 导出 Excel（xlsx）而不是 CSV
- 前台改成 Vite 工程化构建，接入 TypeScript
