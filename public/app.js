const { createApp, ref, reactive, computed, onMounted } = Vue;
const { createRouter, createWebHashHistory } = VueRouter;

const STATUS_TEXT = {
  pending: '待确认',
  confirmed: '已确认',
  completed: '已完成',
  cancelled: '已取消'
};

const SERVICES = [
  '企业官网改版',
  '预约报名系统',
  'H5 互动小游戏',
  '小程序 / Web 工具站',
  'Cocos 小游戏适配',
  '其他需求'
];

function todayStr() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

async function api(path, options) {
  options = options || {};
  const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
  const token = localStorage.getItem('booking_token');
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(path, Object.assign({}, options, { headers: headers }));
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  if (!res.ok) {
    if (res.status === 401) localStorage.removeItem('booking_token');
    throw new Error((data && data.message) || '请求失败，请稍后重试');
  }
  return data;
}

/* ---------------- 首页：预约 + 查询 ---------------- */
const BookingPage = {
  template: `
  <div>
    <div class="container">
      <section class="hero">
        <div>
          <span class="eyebrow">WEB 全栈 DEMO · 预约 / 报名 / 客户线索</span>
          <h1>把预约和报名，<br/>收进一个<span>能管的后台</span>。</h1>
          <p>用户在线提交预约，后台登录后查看、筛选、改状态、导出 Excel。前端 Vue 3，后端 Node.js/Express，数据库 SQLite，登录用 JWT。适合企业展示、预约报名、活动登记、客户线索收集等场景。</p>
          <div class="hero-actions">
            <button class="btn btn-primary" type="button" @click="scrollToForm">立即预约</button>
            <a class="btn btn-ghost" href="#/admin/login">进入管理后台</a>
          </div>
        </div>
        <div class="hero-card">
          <h3>这个 Demo 包含什么</h3>
          <div class="mini-row"><span>用户端提交预约</span><strong>Vue 3</strong></div>
          <div class="mini-row"><span>手机号查询进度</span><strong>REST API</strong></div>
          <div class="mini-row"><span>后台登录鉴权</span><strong>JWT</strong></div>
          <div class="mini-row"><span>筛选 / 改状态 / 删除</span><strong>SQLite</strong></div>
          <div class="mini-row" style="border-bottom:none"><span>导出 CSV（Excel 可开）</span><strong>一键导出</strong></div>
        </div>
      </section>

      <section class="section">
        <div class="section-title">
          <div>
            <h2>可承接的服务类型</h2>
            <p>下面这些都可以按需求定制，Demo 里先用预约场景演示</p>
          </div>
        </div>
        <div class="grid-3">
          <div class="card service-card">
            <div class="icon">🌐</div>
            <h3>企业展示 / 官网</h3>
            <p>响应式页面、产品展示、表单收集、SEO 基础、部署上线。</p>
            <div class="price">¥800 – 3000 起</div>
          </div>
          <div class="card service-card">
            <div class="icon">📅</div>
            <h3>预约 / 报名 / 后台</h3>
            <p>用户提交、后台登录、筛选导出、状态流转、权限与数据统计。</p>
            <div class="price">¥3000 – 15000 起</div>
          </div>
          <div class="card service-card">
            <div class="icon">🎮</div>
            <h3>H5 小游戏 / 互动</h3>
            <p>Canvas / Cocos 玩法、互动营销、移动端适配、性能优化。</p>
            <div class="price">¥1500 – 8000 起</div>
          </div>
        </div>
      </section>

      <section class="section" id="booking-form">
        <div class="grid-2">
          <div class="card form-card">
            <h2>提交预约</h2>
            <p class="sub">填完提交，后台立刻能看到；提交后会返回预约编号。</p>
            <div v-if="message" class="notice ok">{{ message }}</div>
            <div v-if="error" class="notice err">{{ error }}</div>
            <form @submit.prevent="submit">
              <div class="form-row">
                <div class="field">
                  <label>姓名</label>
                  <input v-model.trim="form.name" placeholder="怎么称呼你" maxlength="30" />
                </div>
                <div class="field">
                  <label>手机号</label>
                  <input v-model.trim="form.phone" placeholder="11 位手机号" maxlength="11" />
                </div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label>服务类型</label>
                  <select v-model="form.service">
                    <option value="">请选择</option>
                    <option v-for="s in services" :key="s" :value="s">{{ s }}</option>
                  </select>
                </div>
                <div class="field">
                  <label>预约日期</label>
                  <input type="date" v-model="form.date" :min="minDate" />
                </div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label>预约时间</label>
                  <input type="time" v-model="form.time" />
                </div>
                <div class="field">
                  <label>备注（选填）</label>
                  <input v-model.trim="form.notes" placeholder="简单说下需求" maxlength="100" />
                </div>
              </div>
              <div class="field full" style="margin-bottom:16px">
                <label>需求说明（选填）</label>
                <textarea v-model.trim="form.notes2" placeholder="可以补充页面、功能、预算、上线时间等"></textarea>
              </div>
              <button class="btn btn-primary" type="submit" :disabled="submitting">
                {{ submitting ? '提交中…' : '提交预约' }}
              </button>
            </form>
          </div>

          <div class="card form-card">
            <h2>查询我的预约</h2>
            <p class="sub">输入提交时用的手机号，查看当前处理状态。</p>
            <div class="form-row" style="grid-template-columns:1fr auto; align-items:end">
              <div class="field">
                <label>手机号</label>
                <input v-model.trim="lookupPhone" placeholder="11 位手机号" maxlength="11" @keyup.enter="lookup" />
              </div>
              <button class="btn btn-primary" type="button" @click="lookup" :disabled="lookingUp">
                {{ lookingUp ? '查询中…' : '查询' }}
              </button>
            </div>
            <div v-if="lookupError" class="notice err" style="margin-top:14px">{{ lookupError }}</div>
            <div v-if="lookupDone && lookupList.length === 0" class="notice info" style="margin-top:14px">这个手机号还没有预约记录。</div>
            <div class="lookup-list" v-if="lookupList.length">
              <div class="lookup-item" v-for="b in lookupList" :key="b.id">
                <div>
                  <strong>{{ b.service }}</strong>
                  <div class="meta">预约时间：{{ b.date }} {{ b.time }} · 编号 #{{ b.id }}</div>
                </div>
                <span class="badge" :class="b.status">{{ statusText(b.status) }}</span>
              </div>
            </div>
            <div class="notice info" style="margin-top:18px">
              提示：后台演示账号 <strong>admin / admin123</strong>，登录后可看到所有预约并改状态、导出 CSV。
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
  `,
  setup() {
    const services = SERVICES;
    const minDate = todayStr();
    const form = reactive({
      name: '',
      phone: '',
      service: '',
      date: '',
      time: '',
      notes: '',
      notes2: ''
    });
    const submitting = ref(false);
    const message = ref('');
    const error = ref('');
    const lookupPhone = ref('');
    const lookupList = ref([]);
    const lookupDone = ref(false);
    const lookupError = ref('');
    const lookingUp = ref(false);

    function statusText(s) {
      return STATUS_TEXT[s] || s;
    }

    function scrollToForm() {
      const el = document.getElementById('booking-form');
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth' });
    }

    async function submit() {
      message.value = '';
      error.value = '';
      const notes = [form.notes, form.notes2].filter(Boolean).join('；').slice(0, 500);
      submitting.value = true;
      try {
        const data = await api('/api/bookings', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            phone: form.phone,
            service: form.service,
            date: form.date,
            time: form.time,
            notes: notes
          })
        });
        message.value = '预约提交成功，编号 #' + data.booking.id + '，当前状态：待确认。';
        form.name = '';
        form.phone = '';
        form.service = '';
        form.date = '';
        form.time = '';
        form.notes = '';
        form.notes2 = '';
      } catch (e) {
        error.value = e.message;
      } finally {
        submitting.value = false;
      }
    }

    async function lookup() {
      lookupError.value = '';
      lookupDone.value = false;
      lookupList.value = [];
      if (!/^1[3-9]\d{9}$/.test(lookupPhone.value)) {
        lookupError.value = '请输入正确的 11 位手机号';
        return;
      }
      lookingUp.value = true;
      try {
        const data = await api('/api/bookings/lookup?phone=' + encodeURIComponent(lookupPhone.value));
        lookupList.value = data.list || [];
        lookupDone.value = true;
      } catch (e) {
        lookupError.value = e.message;
      } finally {
        lookingUp.value = false;
      }
    }

    return {
      services,
      minDate,
      form,
      submitting,
      message,
      error,
      lookupPhone,
      lookupList,
      lookupDone,
      lookupError,
      lookingUp,
      statusText,
      scrollToForm,
      submit,
      lookup
    };
  }
};

/* ---------------- 后台登录 ---------------- */
const AdminLogin = {
  template: `
  <div class="container">
    <div class="login-wrap">
      <div class="card login-card">
        <h1>管理后台登录</h1>
        <p>登录后查看预约、改状态、导出 CSV。</p>
        <div v-if="error" class="notice err">{{ error }}</div>
        <form @submit.prevent="login">
          <div class="field">
            <label>账号</label>
            <input v-model.trim="username" placeholder="admin" autocomplete="username" />
          </div>
          <div class="field">
            <label>密码</label>
            <input v-model.trim="password" type="password" placeholder="admin123" autocomplete="current-password" />
          </div>
          <button class="btn btn-primary" type="submit" :disabled="loading">
            {{ loading ? '登录中…' : '登录' }}
          </button>
        </form>
        <div class="login-hint">演示账号：admin / admin123</div>
      </div>
    </div>
  </div>
  `,
  setup() {
    const username = ref('admin');
    const password = ref('');
    const error = ref('');
    const loading = ref(false);
    const router = VueRouter.useRouter();

    async function login() {
      error.value = '';
      loading.value = true;
      try {
        const data = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: username.value, password: password.value })
        });
        localStorage.setItem('booking_token', data.token);
        localStorage.setItem('booking_admin', data.username);
        router.push('/admin');
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }

    return { username, password, error, loading, login };
  }
};

/* ---------------- 管理后台 ---------------- */
const AdminDashboard = {
  template: `
  <div class="container">
    <div class="admin-head">
      <div>
        <h1>预约管理后台</h1>
        <p>共 {{ stats.total }} 条预约，今天 {{ stats.today }} 条；当前登录：{{ adminName }}</p>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost btn-sm" @click="loadAll">刷新</button>
        <button class="btn btn-ghost btn-sm" @click="exportCsv">导出 CSV</button>
        <button class="btn btn-danger btn-sm" @click="logout">退出</button>
      </div>
    </div>

    <div class="stats">
      <div class="stat"><div class="num">{{ stats.total }}</div><div class="label">总预约</div></div>
      <div class="stat pending"><div class="num">{{ stats.pending }}</div><div class="label">待确认</div></div>
      <div class="stat confirmed"><div class="num">{{ stats.confirmed }}</div><div class="label">已确认</div></div>
      <div class="stat completed"><div class="num">{{ stats.completed }}</div><div class="label">已完成</div></div>
      <div class="stat cancelled"><div class="num">{{ stats.cancelled }}</div><div class="label">已取消</div></div>
    </div>

    <div class="toolbar">
      <select v-model="filters.status" @change="loadList">
        <option value="">全部状态</option>
        <option value="pending">待确认</option>
        <option value="confirmed">已确认</option>
        <option value="completed">已完成</option>
        <option value="cancelled">已取消</option>
      </select>
      <input v-model.trim="filters.keyword" placeholder="搜索姓名 / 手机号 / 服务" @keyup.enter="loadList" />
      <button class="btn btn-primary btn-sm" @click="loadList">搜索</button>
      <div class="spacer"></div>
      <span style="font-size:12px;color:var(--muted)">当前显示 {{ list.length }} 条</span>
    </div>

    <div v-if="error" class="notice err">{{ error }}</div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>客户</th>
            <th>服务类型</th>
            <th>预约时间</th>
            <th>备注</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody v-if="list.length">
          <tr v-for="b in list" :key="b.id">
            <td>{{ b.id }}</td>
            <td>
              <strong>{{ b.name }}</strong>
              <div class="sub">{{ b.phone }}</div>
            </td>
            <td>{{ b.service }}</td>
            <td>
              {{ b.date }} {{ b.time }}
              <div class="sub">提交：{{ b.created_at }}</div>
            </td>
            <td style="max-width:220px">{{ b.notes || '—' }}</td>
            <td><span class="badge" :class="b.status">{{ statusText(b.status) }}</span></td>
            <td>
              <div class="actions">
                <button v-if="b.status === 'pending'" class="btn btn-ok btn-sm" @click="setStatus(b, 'confirmed')">确认</button>
                <button v-if="b.status === 'pending' || b.status === 'confirmed'" class="btn btn-ok btn-sm" @click="setStatus(b, 'completed')">完成</button>
                <button v-if="b.status !== 'cancelled'" class="btn btn-ghost btn-sm" @click="setStatus(b, 'cancelled')">取消</button>
                <button class="btn btn-danger btn-sm" @click="remove(b)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!list.length && !loading" class="empty">没有符合条件的预约</div>
      <div v-if="loading" class="empty">加载中…</div>
    </div>
  </div>
  `,
  setup() {
    const router = VueRouter.useRouter();
    const adminName = ref(localStorage.getItem('booking_admin') || 'admin');
    const stats = reactive({ total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0, today: 0 });
    const filters = reactive({ status: '', keyword: '' });
    const list = ref([]);
    const loading = ref(false);
    const error = ref('');

    function statusText(s) {
      return STATUS_TEXT[s] || s;
    }

    async function loadStats() {
      const data = await api('/api/admin/stats');
      Object.assign(stats, data);
    }

    async function loadList() {
      loading.value = true;
      error.value = '';
      try {
        const qs = [];
        if (filters.status) qs.push('status=' + encodeURIComponent(filters.status));
        if (filters.keyword) qs.push('keyword=' + encodeURIComponent(filters.keyword));
        const data = await api('/api/admin/bookings' + (qs.length ? '?' + qs.join('&') : ''));
        list.value = data.list || [];
      } catch (e) {
        error.value = e.message;
        if (e.message.indexOf('登录') >= 0) router.push('/admin/login');
      } finally {
        loading.value = false;
      }
    }

    async function loadAll() {
      try {
        await Promise.all([loadStats(), loadList()]);
      } catch (e) {
        error.value = e.message;
      }
    }

    async function setStatus(b, status) {
      error.value = '';
      try {
        await api('/api/admin/bookings/' + b.id + '/status', {
          method: 'PATCH',
          body: JSON.stringify({ status: status })
        });
        await loadAll();
      } catch (e) {
        error.value = e.message;
      }
    }

    async function remove(b) {
      if (!window.confirm('确定删除预约 #' + b.id + '（' + b.name + '）吗？')) return;
      error.value = '';
      try {
        await api('/api/admin/bookings/' + b.id, { method: 'DELETE' });
        await loadAll();
      } catch (e) {
        error.value = e.message;
      }
    }

    async function exportCsv() {
      error.value = '';
      try {
        const token = localStorage.getItem('booking_token') || '';
        const res = await fetch('/api/admin/bookings/export.csv', {
          headers: { Authorization: 'Bearer ' + token }
        });
        if (!res.ok) throw new Error('导出失败，请重新登录后再试');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bookings.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (e) {
        error.value = e.message;
      }
    }

    function logout() {
      localStorage.removeItem('booking_token');
      localStorage.removeItem('booking_admin');
      router.push('/admin/login');
    }

    onMounted(loadAll);

    return { adminName, stats, filters, list, loading, error, statusText, loadAll, loadList, setStatus, remove, exportCsv, logout };
  }
};

const routes = [
  { path: '/', component: BookingPage },
  { path: '/admin/login', component: AdminLogin },
  { path: '/admin', component: AdminDashboard, meta: { requiresAuth: true } }
];

const router = createRouter({
  history: createWebHashHistory(),
  routes: routes
});

router.beforeEach(function (to, from, next) {
  if (to.meta && to.meta.requiresAuth && !localStorage.getItem('booking_token')) {
    next('/admin/login');
  } else {
    next();
  }
});

const App = {
  template: `
  <div>
    <header class="topbar">
      <a class="logo" href="#/"><span class="logo-mark">约</span>轻预约</a>
      <nav class="nav-links">
        <a href="#/">预约首页</a>
        <a href="#/admin">管理后台</a>
      </nav>
    </header>
    <router-view></router-view>
    <footer class="footer">
      轻预约 Demo · Vue 3 + Node.js/Express + SQLite + JWT + REST API<br/>
      仅作全栈能力演示，数据保存在本地 data/booking.db
    </footer>
  </div>
  `
};

const app = createApp(App);
app.use(router);
app.mount('#app');
