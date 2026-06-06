const API = (() => {
  let token = localStorage.getItem('token');

  async function request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(path, { ...options, headers });
    if (res.status === 401) {
      localStorage.clear();
      window.location.reload();
      throw new Error('Session expired');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Error ${res.status}`);
    return data;
  }

  return {
    setToken(t) { token = t; localStorage.setItem('token', t); },
    clearToken() { token = null; localStorage.removeItem('token'); },
    getToken() { return token; },

    register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    me: () => request('/api/auth/me'),

    cards: {
      mine: () => request('/api/cards/mine'),
      freeze: () => request('/api/cards/freeze', { method: 'PATCH' }),
      unfreeze: () => request('/api/cards/unfreeze', { method: 'PATCH' }),
    },

    wallet: {
      depositInvoice: (amountUsd) => request('/api/wallet/deposit/invoice', { method: 'POST', body: JSON.stringify({ amountUsd }) }),
      confirmDeposit: (paymentHash, cardType) => request('/api/wallet/deposit/confirm', { method: 'POST', body: JSON.stringify({ paymentHash, cardType }) }),
      balance: () => request('/api/wallet/balance'),
      transactions: (params) => request('/api/wallet/transactions' + params),
    },

    admin: {
      dashboard: () => request('/api/admin/dashboard'),
      users: () => request('/api/admin/users'),
      userDetail: (id) => request('/api/admin/users/' + id),
      commissions: () => request('/api/admin/commissions'),
    },
  };
})();

const Toast = {
  show(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 4000);
  }
};

const App = {
  user: null,
  card: null,
  chosenType: null,
  firstInvoice: null,
  rechargeInvoice: null,

  async init() {
    if (!API.getToken()) {
      this.showAuth();
      return;
    }
    try {
      const d = await API.me();
      this.user = d.user;
      this.updateUserUI();
      await this.loadDashboard();
    } catch {
      API.clearToken();
      this.showAuth();
    }
  },

  showAuth() {
    const auth = document.getElementById('authScreen');
    if (!auth) { window.location.href = 'auth.html'; return; }
    auth.classList.add('active');
    const dash = document.getElementById('dashboardScreen');
    if (dash) dash.classList.remove('active');
    document.querySelectorAll('.screen').forEach(s => {
      if (s.id !== 'authScreen' && s.id !== 'dashboardScreen') s.classList.remove('active');
    });
  },

  showDashboard() {
    const dash = document.getElementById('dashboardScreen');
    if (!dash) { window.location.href = 'index.html'; return; }
    const auth = document.getElementById('authScreen');
    if (auth) auth.classList.remove('active');
    dash.classList.add('active');
    document.querySelectorAll('.screen').forEach(s => {
      if (s.id !== 'dashboardScreen' && s.id !== 'authScreen') s.classList.remove('active');
    });
  },

  updateUserUI() {
    const nameEl = document.getElementById('userName');
    const avatarEl = document.querySelector('.navbar-profile .avatar');
    const profileNameEl = document.querySelector('.navbar-profile span');
    if (this.user) {
      const initials = this.user.name.split(' ').map(n => n[0]).join('').toUpperCase();
      if (avatarEl) avatarEl.textContent = initials;
      if (profileNameEl) profileNameEl.textContent = this.user.name.split(' ')[0];
      if (nameEl) nameEl.textContent = this.user.name;
      if (this.user.role === 'admin') document.getElementById('adminMenuItem')?.classList.remove('hidden');
    }
  },

  async loadDashboard() {
    try {
      const cardData = await API.cards.mine();
      this.card = cardData.card;
      this.renderCard();
      this.refreshBalance();
      this.showDashboard();
      this.showSection('overview');
      this.updateStats();
      this.loadRecentTransactions();
    } catch {
      this.card = null;
      this.showDashboard();
      this.showSection('cards');
    }
  },

  /* ── AUTH ─────────────────────────────── */

  initAuth() {
    document.querySelectorAll('.toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        document.getElementById(btn.dataset.mode + 'Form').classList.add('active');
      });
    });
    document.querySelectorAll('.toggle-password').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        if (!input) return;
        input.type = input.type === 'password' ? 'text' : 'password';
        btn.textContent = input.type === 'password' ? '👁️' : '🙈';
      });
    });
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value;
      const password = document.getElementById('loginPassword').value;
      if (!email || !password) { Toast.show('Please fill in all fields', 'error'); return; }
      try {
        const d = await API.login({ email, password });
        API.setToken(d.token);
        this.user = d.user;
        this.updateUserUI();
        await this.loadDashboard();
        Toast.show(`Welcome back, ${d.user.name.split(' ')[0]}!`, 'success');
      } catch (err) { Toast.show(err.message, 'error'); }
    });
    document.getElementById('signupForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('signupName').value;
      const email = document.getElementById('signupEmail').value;
      const password = document.getElementById('signupPassword').value;
      const confirm = document.getElementById('signupConfirm').value;
      if (!name || !email || !password || !confirm) { Toast.show('Please fill in all fields', 'error'); return; }
      if (password !== confirm) { Toast.show('Passwords do not match', 'error'); return; }
      if (password.length < 8) { Toast.show('Password must be at least 8 characters', 'error'); return; }
      try {
        const d = await API.register({ name, email, password });
        API.setToken(d.token);
        this.user = d.user;
        this.updateUserUI();
        await this.loadDashboard();
        Toast.show('Account created successfully!', 'success');
      } catch (err) { Toast.show(err.message, 'error'); }
    });
  },

  logout() {
    if (confirm('Are you sure you want to logout?')) {
      API.clearToken();
      window.location.reload();
    }
  },

  /* ── SECTIONS ─────────────────────────── */

  showSection(section) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(section + 'Section');
    if (el) el.classList.add('active');
    document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
    const item = document.querySelector(`.sidebar-item[data-section="${section}"]`);
    if (item) item.classList.add('active');

    if (section === 'overview') { this.updateStats(); this.loadRecentTransactions(); }
    if (section === 'transactions') this.loadTransactions();
    if (section === 'admin-dashboard') this.loadAdminDashboard();
    if (section === 'admin-users') this.loadAdminUsers();
    if (section === 'admin-commissions') this.loadAdminCommissions();
  },

  initSidebar() {
    document.querySelectorAll('.sidebar-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        this.showSection(item.dataset.section);
      });
    });
    document.getElementById('logoutBtn')?.addEventListener('click', () => this.logout());
    document.getElementById('createCardHero')?.addEventListener('click', () => this.showSection('cards'));
    document.getElementById('addFundsHero')?.addEventListener('click', () => this.showSection('wallet'));
  },

  /* ── CARD ─────────────────────────────── */

  formatCardNumber(n) {
    if (!n) return '•••• •••• •••• ••••';
    return n.replace(/(.{4})/g, '$1 ').trim();
  },

  renderCard() {
    const c = this.card;
    if (!c) return;
    const cardEl = document.getElementById('physicalCard');
    if (cardEl) {
      cardEl.className = 'physical-card ' + c.type + (c.status === 'frozen' ? ' frozen' : '');
      document.getElementById('cardTypeLabel').textContent = c.type.toUpperCase();
      document.getElementById('cardNumberDisplay').textContent = this.formatCardNumber(c.cardNumber);
      document.getElementById('cardExpiry').textContent = c.expiryDate || '--/--';
      document.getElementById('cardCvv').textContent = c.cvv || '---';
      document.getElementById('balanceDisplay').textContent = '$' + c.balance.toFixed(2);
      document.getElementById('cardInfoType').textContent = c.type;
      document.getElementById('cardInfoStatus').textContent = c.status;
      document.getElementById('cardInfoNumber').textContent = this.formatCardNumber(c.cardNumber);
      document.getElementById('cardInfoCvv').textContent = c.cvv;
      document.getElementById('freezeBtn').textContent = c.status === 'frozen' ? '▶ Unfreeze' : '🔒 Freeze';
    }
    Object.assign(document.getElementById('overviewBalance') || {}, { textContent: c.balance.toFixed(2) });
    Object.assign(document.getElementById('walletBalance') || {}, { textContent: c.balance.toFixed(2) });
    const navBalance = document.querySelector('.balance-amount span');
    if (navBalance) navBalance.textContent = c.balance.toFixed(2);
  },

  async toggleFreeze() {
    const btn = document.getElementById('freezeBtn');
    const isFrozen = btn.textContent.includes('Unfreeze');
    try {
      if (isFrozen) { await API.cards.unfreeze(); Toast.show('Card unfrozen', 'success'); }
      else { await API.cards.freeze(); Toast.show('Card frozen', 'info'); }
      const d = await API.cards.mine();
      this.card = d.card;
      this.renderCard();
    } catch (err) { Toast.show(err.message, 'error'); }
  },

  toggleCardInfo() {
    const el = document.getElementById('cardInfo');
    const btn = document.getElementById('toggleInfoBtn');
    const visible = el.classList.toggle('hidden');
    btn.textContent = visible ? 'Show full details' : 'Hide details';
  },

  /* ── CARD TYPE SELECTION (first deposit) ─── */

  chooseType(type) {
    this.chosenType = type;
    document.querySelectorAll('.card-type-option').forEach(o => o.classList.remove('selected'));
    document.querySelector(`.card-type-option[data-type="${type}"]`)?.classList.add('selected');
    Toast.show(`Selected ${type.toUpperCase()} card. First deposit to activate.`, 'info');
  },

  /* ── WALLET / DEPOSIT ───────────────── */

  async createDepositInvoice() {
    const amount = parseFloat(document.getElementById('depositAmount').value);
    if (!amount || amount <= 0) { Toast.show('Enter a valid amount', 'error'); return; }
    try {
      const d = await API.wallet.depositInvoice(amount);
      const invoiceBlock = document.getElementById('depositInvoiceBlock');
      invoiceBlock.classList.remove('hidden');
      document.getElementById('depositInvoiceText').textContent = d.invoice;
      document.getElementById('depositInvoiceAmount').textContent = '$' + amount.toFixed(2);
      document.getElementById('depositInvoiceExpiry').textContent = 'Expires at ' + new Date(d.expiresAt).toLocaleTimeString();
      document.getElementById('depositQrcode').innerHTML = '';
      new QRCode(document.getElementById('depositQrcode'), { text: d.invoice, width: 220, height: 220 });
      this.rechargeInvoice = d;
      document.getElementById('depositGenerateBtn').disabled = true;
      document.getElementById('depositGenerateBtn').textContent = 'Generated ✓';
      Toast.show('Invoice generated! Pay with your Lightning wallet.', 'success');
    } catch (err) { Toast.show(err.message, 'error'); }
  },

  async confirmDeposit() {
    if (!this.rechargeInvoice) { Toast.show('Generate an invoice first', 'error'); return; }
    try {
      const d = await API.wallet.confirmDeposit(this.rechargeInvoice.paymentHash, this.card ? null : (this.chosenType || 'visa'));
      if (d.status === 'completed') {
        const msg = d.cardCreated ? `Card ${d.card.type.toUpperCase()} activated with $${d.netAmount.toFixed(2)}!` : `+$${d.netAmount.toFixed(2)} (commission: $${d.commission.toFixed(2)})`;
        Toast.show(msg, 'success');
        this.rechargeInvoice = null;
        this.card = d.card;
        this.renderCard();
        document.getElementById('depositInvoiceBlock').classList.add('hidden');
        document.getElementById('depositGenerateBtn').disabled = false;
        document.getElementById('depositGenerateBtn').textContent = 'Generate Invoice';
        if (this.chosenType) this.chosenType = null;
        this.showSection('overview');
      } else {
        Toast.show('Waiting for payment confirmation...', 'info');
      }
    } catch (err) { Toast.show(err.message, 'error'); }
  },

  copyInvoice(elId) {
    const text = document.getElementById(elId).textContent;
    navigator.clipboard.writeText(text).then(() => Toast.show('Copied!', 'success')).catch(() => Toast.show('Copy manually', 'error'));
  },

  async refreshBalance() {
    if (!this.card) return;
    try {
      const d = await API.wallet.balance();
      this.card.balance = d.balance;
      this.renderCard();
    } catch {}
  },

  /* ── STATS ────────────────────────────── */

  async updateStats() {
    if (!this.card) return;
    const statsEl = document.getElementById('overviewStats');
    if (!statsEl) return;
    const deposits = this.card.balance; 
    const fees = 0;
    statsEl.innerHTML = `
      <div class="stat-card">
        <div class="stat-icon">💰</div>
        <div class="stat-content">
          <div class="stat-label">Card Balance</div>
          <div class="stat-value">$<span class="stat-amount">${this.card.balance.toFixed(2)}</span></div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">💳</div>
        <div class="stat-content">
          <div class="stat-label">Card Type</div>
          <div class="stat-value" style="font-size:1.4rem;text-transform:uppercase">${this.card.type}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">🔒</div>
        <div class="stat-content">
          <div class="stat-label">Status</div>
          <div class="stat-value" style="font-size:1.4rem">${this.card.status}</div>
        </div>
      </div>
    `;
  },

  /* ── TRANSACTIONS ─────────────────────── */

  async loadRecentTransactions() {
    const el = document.getElementById('recentTxList');
    if (!el) return;
    try {
      const d = await API.wallet.transactions('?limit=5');
      if (!d.transactions?.length) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">No transactions yet.</p>'; return; }
      el.innerHTML = d.transactions.map(t => `
        <div class="table-row">
          <div class="tx-merchant"><span class="tx-icon">${t.type === 'deposit' ? '⚡' : '🔧'}</span><span>${t.description || t.type}</span></div>
          <div class="tx-type">${t.type}</div>
          <div class="tx-amount ${t.amount >= 0 ? 'positive' : 'negative'}">${t.amount >= 0 ? '+' : ''}$${Math.abs(t.amount).toFixed(2)}</div>
          <div class="tx-status ${t.status}">${t.status}</div>
          <div class="tx-date">${new Date(t.createdAt).toLocaleDateString('fr-FR')}</div>
        </div>
      `).join('');
    } catch { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Could not load transactions.</p>'; }
  },

  async loadTransactions() {
    const el = document.getElementById('txList');
    if (!el) return;
    const page = parseInt(document.getElementById('txPageInput')?.value) || 1;
    const type = document.getElementById('txTypeFilter')?.value || '';
    let params = '?page=' + page + '&limit=10';
    if (type) params += '&type=' + type;

    el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Loading...</p>';
    try {
      const d = await API.wallet.transactions(params);
      if (!d.transactions?.length) {
        el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">No transactions found.</p>';
        document.getElementById('txPagination').innerHTML = '';
        return;
      }
      el.innerHTML = d.transactions.map(t => `
        <div class="table-row">
          <div class="tx-merchant"><span class="tx-icon">${t.type === 'deposit' ? '⚡' : '🔧'}</span><span>${t.description || t.type}</span></div>
          <div class="tx-type">${t.type}</div>
          <div class="tx-amount ${t.amount >= 0 ? 'positive' : 'negative'}">${t.amount >= 0 ? '+' : ''}$${Math.abs(t.amount).toFixed(2)}</div>
          <div class="tx-status ${t.status}">${t.status}</div>
          <div class="tx-date">${new Date(t.createdAt).toLocaleDateString('fr-FR')}</div>
        </div>
      `).join('');
      let p = '';
      for (let i = 1; i <= d.pagination.pages; i++)
        p += `<button class="${i === page ? 'active' : ''}" onclick="document.getElementById('txPageInput').value=${i};App.loadTransactions()">${i}</button>`;
      document.getElementById('txPagination').innerHTML = p;
    } catch (err) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Error: ' + err.message + '</p>'; }
  },

  /* ── ADMIN ────────────────────────────── */

  async loadAdminDashboard() {
    try {
      const d = await API.admin.dashboard();
      document.getElementById('adminStats').innerHTML = `
        <div class="stat-card"><div class="stat-icon">👥</div><div class="stat-content"><div class="stat-label">Users</div><div class="stat-value">${d.stats.totalUsers}</div></div></div>
        <div class="stat-card"><div class="stat-icon">💳</div><div class="stat-content"><div class="stat-label">Active Cards</div><div class="stat-value">${d.stats.totalCards}</div></div></div>
        <div class="stat-card"><div class="stat-icon">💰</div><div class="stat-content"><div class="stat-label">Commissions</div><div class="stat-value">$${d.stats.totalCommissions.toFixed(2)}</div></div></div>
      `;
      const el = document.getElementById('adminRecentTx');
      if (!d.recentTransactions?.length) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">No recent transactions.</p>'; return; }
      el.innerHTML = d.recentTransactions.map(t => `
        <div class="table-row">
          <div class="tx-merchant"><span>${t.user?.name || '—'}</span></div>
          <div class="tx-type">${t.type}</div>
          <div class="tx-amount ${t.amount >= 0 ? 'positive' : 'negative'}">${t.amount >= 0 ? '+' : ''}$${Math.abs(t.amount).toFixed(2)}</div>
          <div class="tx-status ${t.status}">${t.status}</div>
          <div class="tx-date">${new Date(t.createdAt).toLocaleDateString('fr-FR')}</div>
        </div>
      `).join('');
    } catch (err) { document.getElementById('adminStats').innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Error: ' + err.message + '</p>'; }
  },

  async loadAdminUsers() {
    const el = document.getElementById('adminUserList');
    el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Loading...</p>';
    try {
      const d = await API.admin.users();
      const search = (document.getElementById('adminUserSearch')?.value || '').toLowerCase();
      let users = d.users;
      if (search) users = users.filter(u => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search));
      if (!users.length) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">No users found.</p>'; return; }
      el.innerHTML = users.map(u => `
        <div class="user-item" onclick="App.showAdminUserDetail(${u.id})" style="cursor:pointer;display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border)">
          <div><strong>${u.name}</strong><div style="color:var(--text-secondary);font-size:0.85rem">${u.email}</div></div>
          <div style="text-align:right"><span class="badge ${u.role}">${u.role}</span><div style="color:var(--text-secondary);font-size:0.8rem;margin-top:2px">${new Date(u.createdAt).toLocaleDateString('fr-FR')}</div></div>
        </div>
      `).join('');
    } catch (err) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Error: ' + err.message + '</p>'; }
  },

  async showAdminUserDetail(id) {
    const el = document.getElementById('adminUserDetail');
    el.classList.remove('hidden');
    el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Loading...</p>';
    try {
      const d = await API.admin.userDetail(id);
      const cardHtml = d.card ? `
        <div class="physical-card ${d.card.type}" style="margin:12px 0;padding:16px;min-height:auto;color:#fff;border-radius:12px;background:linear-gradient(135deg,#1a1a2e,#000)">
          <div style="display:flex;justify-content:space-between">
            <span>${d.card.type.toUpperCase()}</span>
            <span>$${d.card.balance.toFixed(2)}</span>
          </div>
          <div style="font-size:1.1rem;letter-spacing:2px;margin:8px 0;font-family:monospace">${this.formatCardNumber(d.card.cardNumber)}</div>
          <div style="display:flex;gap:16px;font-size:0.8rem">
            <span>Exp: ${d.card.expiryDate || '—'}</span>
            <span>CVV: ${d.card.cvv || '—'}</span>
            <span>${d.card.status}</span>
          </div>
        </div>
      ` : '<p class="text-muted" style="color:var(--text-secondary)">No card</p>';
      const txHtml = d.transactions?.length ? d.transactions.slice(0, 10).map(t => `
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:0.85rem">
          <span>${new Date(t.createdAt).toLocaleDateString('fr-FR')}</span>
          <span>${t.type}</span>
          <span style="color:${t.amount >= 0 ? 'var(--success)' : 'var(--text-primary)'}">${t.amount >= 0 ? '+' : ''}$${Math.abs(t.amount).toFixed(2)}</span>
          <span>${t.status}</span>
        </div>
      `).join('') : '<p class="text-muted" style="color:var(--text-secondary)">No transactions</p>';
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center"><h3>${d.user.name}</h3><button class="btn btn-small" onclick="document.getElementById('adminUserDetail').classList.add('hidden')">✕ Close</button></div>
        <p><strong>Email:</strong> ${d.user.email}</p>
        <p><strong>Role:</strong> ${d.user.role}</p>
        <p><strong>Registered:</strong> ${new Date(d.user.createdAt).toLocaleDateString('fr-FR')}</p>
        <hr style="border-color:var(--border);margin:16px 0">
        <h4 style="margin:8px 0">Card</h4>${cardHtml}
        <hr style="border-color:var(--border);margin:16px 0">
        <h4 style="margin:8px 0">Recent Transactions</h4>${txHtml}
      `;
    } catch (err) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Error: ' + err.message + '</p>'; }
  },

  async loadAdminCommissions() {
    const el = document.getElementById('adminCommissionList');
    el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Loading...</p>';
    try {
      const d = await API.admin.commissions();
      const total = d.commissions.reduce((s, c) => s + c.amount, 0);
      document.getElementById('adminCommissionStats').innerHTML = `
        <div class="stat-card"><div class="stat-icon">📋</div><div class="stat-content"><div class="stat-label">Transactions</div><div class="stat-value">${d.commissions.length}</div></div></div>
        <div class="stat-card"><div class="stat-icon">💰</div><div class="stat-content"><div class="stat-label">Total</div><div class="stat-value">$${total.toFixed(2)}</div></div></div>
      `;
      if (!d.commissions.length) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">No commissions.</p>'; return; }
      el.innerHTML = d.commissions.map(c => `
        <div class="table-row">
          <div class="tx-merchant"><span>${c.user?.name || c.user?.email || '—'}</span></div>
          <div class="tx-type">Commission</div>
          <div class="tx-amount positive">+$${c.amount.toFixed(2)}</div>
          <div class="tx-status completed">${(c.rate * 100).toFixed(1)}%</div>
          <div class="tx-date">${new Date(c.createdAt).toLocaleDateString('fr-FR')}</div>
        </div>
      `).join('');
    } catch (err) { el.innerHTML = '<p class="text-muted" style="color:var(--text-secondary)">Error: ' + err.message + '</p>'; }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style');
  s.textContent = `
    .hidden { display: none !important; }
    .btn-full { width: 100%; }
    .badge { font-size:0.75rem; padding:2px 10px; border-radius:20px; background:var(--border); }
    .badge.completed, .badge.active { background:rgba(46,204,113,0.2); color:var(--success); }
    .badge.pending, .badge.frozen { background:rgba(247,147,26,0.2); color:var(--accent-primary); }
    .badge.failed, .badge.closed { background:rgba(255,95,87,0.2); color:var(--error); }
    .badge.admin { background:var(--accent-primary); color:var(--bg-primary); }
    .badge.user { background:var(--surface); color:var(--text-secondary); }
    .card-type-option.selected { border-color: var(--accent-primary); box-shadow: 0 0 20px rgba(247,147,26,0.2); }
    .pagination { display:flex;gap:6px;justify-content:center;margin-top:16px;flex-wrap:wrap; }
    .pagination button { background:var(--surface);color:var(--text-primary);border:1px solid var(--border);padding:6px 14px;border-radius:6px;cursor:pointer; }
    .pagination button.active { background:var(--accent-primary);color:var(--bg-primary);border-color:var(--accent-primary); }
    .physical-card { padding:24px;border-radius:16px;color:#fff;position:relative;overflow:hidden;min-height:200px;display:flex;flex-direction:column;justify-content:space-between;font-family:'Courier New',monospace; }
    .physical-card.visa { background:linear-gradient(135deg,#1a1f71 0%,#2a3f9e 100%); }
    .physical-card.mastercard { background:linear-gradient(135deg,#eb001b 0%,#f57921 100%); }
    .physical-card.frozen { filter:grayscale(0.8);opacity:0.7; }
    .form-msg { padding:10px 14px;border-radius:8px;font-size:0.85rem;display:none;margin-top:12px; }
    .form-msg.success { display:block;background:rgba(46,204,113,0.15);color:var(--success); }
    .form-msg.error { display:block;background:rgba(255,95,87,0.15);color:var(--error); }
    .qr-container { background:#fff;padding:16px;border-radius:12px;display:flex;justify-content:center;margin:12px 0; }
    .invoice-request { display:flex;gap:8px;align-items:center;background:var(--surface);padding:10px 14px;border-radius:8px;margin:8px 0; }
    .invoice-request code { flex:1;word-break:break-all;font-size:0.75rem;color:var(--text-secondary); }
    .amount-input-group { display:flex;align-items:center;background:var(--surface);border:1px solid var(--border);border-radius:10px;margin-bottom:12px; }
    .amount-currency { padding:0 0 0 16px;font-size:1.4rem;font-weight:700;color:var(--text-secondary); }
    .amount-input-group input { border:none;background:transparent;font-size:1.8rem;padding:16px;font-weight:700;color:var(--text-primary);width:100%; }
    .card-row { display:flex;gap:16px;margin-bottom:16px; }
    .balance-card { flex:1;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:24px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center; }
    .card-info-grid { display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0;font-size:0.85rem; }
    .card-info-grid > div { background:var(--bg-secondary);padding:10px 14px;border-radius:8px; }
    .card-info-grid .label { display:block;color:var(--text-secondary);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px; }
    @media(max-width:768px){.card-row{flex-direction:column;}}
    .ripple { position:absolute;border-radius:50%;background:rgba(255,255,255,0.5);transform:scale(0);animation:ripple-animation 0.6s ease-out;pointer-events:none; }
    @keyframes ripple-animation { to { transform:scale(4);opacity:0; } }
  `;
  document.head.appendChild(s);

  App.initAuth();
  App.initSidebar();
  App.init();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
  });

  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', function (e) {
      const ripple = document.createElement('span');
      const rect = this.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const x = e.clientX - rect.left - size / 2;
      const y = e.clientY - rect.top - size / 2;
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = x + 'px';
      ripple.style.top = y + 'px';
      ripple.classList.add('ripple');
      this.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    });
  });
});
