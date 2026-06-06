function logout() {
  API.clearToken();
  window.location.href = 'auth.html';
}

function setupRoleNav(user) {
  const navItems = document.querySelectorAll('.header-nav .nav-item');
  navItems.forEach(item => {
    const href = item.getAttribute('href');
    if (user.role === 'admin') {
      if (href !== 'admin.html' && href !== 'settings.html') {
        item.style.display = 'none';
      }
    } else {
      if (href === 'admin.html') {
        item.style.display = 'none';
      }
    }
  });
}

const API = (() => {
  let token = localStorage.getItem('token');
  async function request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Erreur ' + res.status);
    return data;
  }
  return {
    setToken(t) { token = t; localStorage.setItem('token', t); },
    clearToken() { token = null; localStorage.removeItem('token'); },
    getToken() { return token; },
    register: (b) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(b) }),
    login: (b) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(b) }),
    me: () => request('/api/auth/me'),
    updateProfile: (b) => request('/api/auth/profile', { method: 'PUT', body: JSON.stringify(b) }),
    cards: {
      mine: () => request('/api/cards/mine'),
      freeze: (t) => request('/api/cards/freeze', { method: 'PATCH', body: JSON.stringify({ cardType: t }) }),
      unfreeze: (t) => request('/api/cards/unfreeze', { method: 'PATCH', body: JSON.stringify({ cardType: t }) }),
    },
    admin: {
      dashboard: () => request('/api/admin/dashboard'),
      users: () => request('/api/admin/users'),
      userDetail: (id) => request('/api/admin/users/' + id),
      updateRole: (id, role) => request('/api/admin/users/' + id + '/role', { method: 'PATCH', body: JSON.stringify({ role }) }),
      freezeCard: (userId) => request('/api/admin/cards/' + userId + '/freeze', { method: 'PATCH' }),
      unfreezeCard: (userId) => request('/api/admin/cards/' + userId + '/unfreeze', { method: 'PATCH' }),
    },
    wallet: {
      depositInvoice: (a) => request('/api/wallet/deposit/invoice', { method: 'POST', body: JSON.stringify({ amountSats: a }) }),
      confirmDeposit: (h, t) => request('/api/wallet/deposit/confirm', { method: 'POST', body: JSON.stringify({ paymentHash: h, cardType: t }) }),
      activateCard: (h, t) => request('/api/wallet/deposit/activate', { method: 'POST', body: JSON.stringify({ paymentHash: h, cardType: t }) }),
      balance: () => request('/api/wallet/balance'),
      transactions: (p) => request('/api/wallet/transactions' + p),
    },
  };
})();
