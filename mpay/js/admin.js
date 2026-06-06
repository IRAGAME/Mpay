let allUsers = [];
let allTx = [];
let currentUserId = null;

function updateClock() {
  const el = document.getElementById('currentTime');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 1000);

function formatDate(d) {
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatDateShort(d) {
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function statusBadge(status) {
  if (status === 'active') return '<span class="badge badge-green"><span class="dot" style="background:var(--accent);width:4px;height:4px;"></span> Active</span>';
  if (status === 'frozen') return '<span class="badge badge-gold"><i class="ti ti-snowflake" style="font-size:0.7rem"></i> Gelée</span>';
  if (status === 'completed') return '<span class="badge badge-green"><span class="dot" style="background:var(--accent);width:4px;height:4px;"></span> Complété</span>';
  if (status === 'pending') return '<span class="badge badge-gold"><i class="ti ti-clock" style="font-size:0.7rem"></i> En attente</span>';
  if (status === 'failed') return '<span class="badge" style="background:rgba(248,113,113,0.1);color:#f87171;border:1px solid rgba(248,113,113,0.2)"><i class="ti ti-alert-circle" style="font-size:0.7rem"></i> Échoué</span>';
  if (status === 'closed') return '<span class="badge" style="background:rgba(100,100,120,0.1);color:#8892a4;border:1px solid rgba(100,100,120,0.2)">Fermée</span>';
  return '<span class="badge">' + status + '</span>';
}

function showToast(message, type) {
  const existing = document.querySelector('.admin-toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'admin-toast';
  const bg = type === 'success' ? '#00E5A0' : type === 'error' ? '#f87171' : '#a78bfa';
  toast.style.cssText = 'position:fixed;bottom:24px;right:24px;padding:14px 20px;border-radius:12px;background:' + bg + ';color:#0a0a14;font-weight:600;font-size:0.85rem;z-index:9999;box-shadow:0 8px 32px rgba(0,0,0,0.4);display:flex;align-items:center;gap:10px;max-width:360px;animation:slideUp 0.3s ease';
  toast.innerHTML = '<i class="ti ti-' + (type === 'success' ? 'circle-check' : type === 'error' ? 'alert-circle' : 'info-circle') + '"></i> ' + message;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.3s'; setTimeout(() => toast.remove(), 300); }, 3000);
}

async function apiRequest(action) {
  try {
    const result = await action();
    showToast(result.message || 'Action réussie', 'success');
    return result;
  } catch (err) {
    showToast(err.message || 'Erreur', 'error');
    throw err;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const token = API.getToken();
  if (!token) { window.location.href = 'auth.html'; return; }

  try {
    const me = await API.me();
    const user = me.user;
    if (user.role !== 'admin') { window.location.href = 'dashboard.html'; return; }
    currentUserId = user.id;
    setupRoleNav(user);
    document.querySelector('.user-name').textContent = user.name;
    document.querySelector('.user-email').textContent = user.email;
    const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase();
    document.querySelector('.user-avatar').textContent = initials;
  } catch {
    API.clearToken();
    window.location.href = 'auth.html';
    return;
  }

  loadDashboard();
});

async function loadDashboard() {
  try {
    const d = await API.admin.dashboard();
    const stats = d.stats || {};
    const txs = d.recentTransactions || [];
    const users = d.users || [];

    allUsers = users;
    allTx = txs;

    renderStats(stats);
    renderUsers(users);
    renderRecentTx(txs);
  } catch (err) {
    document.getElementById('usersBody').innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--text-muted)">Erreur de chargement : ' + err.message + '</td></tr>';
  }
}

function renderStats(stats) {
  document.getElementById('statTotalUsers').textContent = stats.totalUsers || 0;
  document.getElementById('statTotalCards').textContent = stats.totalCards || 0;
  document.getElementById('statTotalDeposits').textContent = stats.totalDeposits || 0;
  document.getElementById('statTotalVolume').textContent = (stats.totalVolume || 0).toLocaleString() + ' sats';
  document.getElementById('statTotalRevenue').textContent = (stats.totalRevenue || 0).toLocaleString() + ' sats';
  document.getElementById('statCommissionCount').textContent = (stats.totalCommissions || 0) + ' commission(s)';
  document.getElementById('statRevenueRate').textContent = '1%';
}

function renderUsers(users) {
  const tbody = document.getElementById('usersBody');
  if (!users || users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--text-muted)">Aucun utilisateur</td></tr>';
    document.getElementById('usersCount').textContent = '0 utilisateur(s)';
    return;
  }

  tbody.innerHTML = users.map(u => {
    const cardInfo = u.Cards && u.Cards.length > 0 ? u.Cards[0] : {};
    const balance = cardInfo.balance !== undefined ? '$' + cardInfo.balance.toFixed(2) : '—';
    const cardStatus = cardInfo.status ? statusBadge(cardInfo.status) : '<span class="badge" style="background:rgba(100,100,120,0.1);color:#8892a4;border:1px solid rgba(100,100,120,0.2)">Aucune</span>';
    const roleBadge = u.role === 'admin'
      ? '<span class="badge" style="background:rgba(139,92,246,0.1);color:#a78bfa;border:1px solid rgba(139,92,246,0.2)"><i class="ti ti-shield-lock" style="font-size:0.7rem"></i> Admin</span>'
      : '<span class="badge" style="background:rgba(59,130,246,0.1);color:#60a5fa;border:1px solid rgba(59,130,246,0.2)">Utilisateur</span>';

    return '<tr onclick="openUser(' + u.id + ')">' +
      '<td><div class="user-cell"><div class="user-cell-avatar">' + (u.name ? u.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '--') + '</div><div class="user-cell-info"><div class="user-cell-name">' + (u.name || '—') + '</div></div></div></td>' +
      '<td><span class="user-cell-email">' + (u.email || '—') + '</span></td>' +
      '<td>' + cardStatus + '</td>' +
      '<td><span class="cell-balance">' + balance + '</span></td>' +
      '<td>' + roleBadge + '</td>' +
      '<td><span class="cell-date">' + (u.createdAt ? formatDateShort(new Date(u.createdAt)) : '—') + '</span></td>' +
      '<td><button class="cell-view-btn" onclick="event.stopPropagation();openUser(' + u.id + ')"><i class="ti ti-eye"></i></button></td>' +
      '</tr>';
  }).join('');

  document.getElementById('usersCount').textContent = users.length + ' utilisateur(s)';
}

function filterUsers(query) {
  const q = query.toLowerCase().trim();
  const filtered = !q ? allUsers : allUsers.filter(u =>
    (u.name && u.name.toLowerCase().includes(q)) ||
    (u.email && u.email.toLowerCase().includes(q))
  );
  renderUsers(filtered);
}

function renderRecentTx(txs) {
  const list = document.getElementById('recentTxList');
  if (!txs || txs.length === 0) {
    list.innerHTML = '<div class="txn-item"><div class="txn-info"><div class="txn-name" style="color:var(--text-muted)">Aucune transaction</div></div></div>';
    return;
  }

  list.innerHTML = txs.slice(0, 10).map(tx => {
    const userName = tx.User ? tx.User.name || tx.User.email : 'Inconnu';
    const isIn = tx.type === 'deposit';
    return '<div class="txn-item">' +
      '<div class="txn-icon ' + (isIn ? 'txn-icon-in' : 'txn-icon-out') + '">' +
      '<i class="ti ti-' + (isIn ? 'arrow-down-left' : 'arrow-up-right') + '"></i></div>' +
      '<div class="txn-info"><div class="txn-name">' + userName + '</div>' +
      '<div class="txn-date">' + (tx.createdAt ? formatDate(new Date(tx.createdAt)) : '—') + '</div></div>' +
      '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">' +
      '<div class="txn-amount ' + (isIn ? 'txn-amount-in' : 'txn-amount-out') + '">' +
      (isIn ? '+' : '-') + Math.abs(tx.amount || 0).toLocaleString() + ' sats</div>' +
      statusBadge(tx.status) +
      '</div></div>';
  }).join('');
}

async function openUser(userId) {
  const modal = document.getElementById('userModal');
  const body = document.getElementById('modalBody');
  const title = document.getElementById('modalUserName');
  modal.classList.remove('hidden');
  body.innerHTML = '<div class="modal-loading"><div class="spinner"></div> Chargement...</div>';
  title.textContent = 'Utilisateur #' + userId;

  try {
    const d = await API.admin.userDetail(userId);
    const user = d.user;
    const cards = d.cards || [];
    const txs = d.transactions || [];

    title.textContent = user.name || 'Utilisateur';

    const isSelf = user.id === currentUserId;

    let html = '<div class="user-detail-header">' +
      '<div class="user-detail-avatar">' + (user.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '--') + '</div>' +
      '<div class="user-detail-info">' +
      '<h3>' + (user.name || '—') + '</h3>' +
      '<span class="user-detail-email">' + (user.email || '—') + '</span>' +
      '<div style="margin-top:6px">' + (user.role === 'admin'
        ? '<span class="badge" style="background:rgba(139,92,246,0.1);color:#a78bfa;border:1px solid rgba(139,92,246,0.2)"><i class="ti ti-shield-lock"></i> Admin</span>'
        : '<span class="badge" style="background:rgba(59,130,246,0.1);color:#60a5fa;border:1px solid rgba(59,130,246,0.2)">Utilisateur</span>') +
      '</div></div></div>';

    html += '<div class="user-detail-section"><h4><i class="ti ti-credit-card" style="color:var(--accent)"></i> Cartes</h4>';
    if (cards.length > 0) {
      cards.forEach(card => {
        const isFrozen = card.status === 'frozen';
        html += '<div class="detail-card-info" style="margin-bottom:12px">' +
          '<div class="detail-card-row"><span>Type</span><strong>' + (card.type === 'visa' ? 'Visa' : 'Mastercard') + '</strong></div>' +
          '<div class="detail-card-row"><span>Numéro</span><strong>' + ((card.cardNumber || '').replace(/(.{4})/g, '$1 ').trim() || '—') + '</strong></div>' +
          '<div class="detail-card-row"><span>Statut</span>' + statusBadge(card.status) + '</div>' +
          '<div class="detail-card-row"><span>Solde</span><strong class="text-accent">' + (card.balance || 0).toLocaleString() + ' sats</strong></div>' +
          '<div class="detail-card-row"><span>Expiration</span><strong>' + (card.expiryDate || '—') + '</strong></div>';
        if (cards.length === 1) {
          html += '<div class="detail-actions" style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' +
            (isFrozen
              ? '<button class="btn btn-sm btn-accent" onclick="unfreezeUserCard(' + userId + ')"><i class="ti ti-snowflake"></i> Dégeler la carte</button>'
              : '<button class="btn btn-sm btn-gold" onclick="freezeUserCard(' + userId + ')"><i class="ti ti-snowflake"></i> Geler la carte</button>') +
            '</div>';
        }
        html += '</div>';
      });
    } else {
      html += '<p style="color:var(--text-muted);font-size:0.85rem">Aucune carte</p>';
    }
    html += '</div>';

    html += '<div class="user-detail-section"><h4><i class="ti ti-shield-lock" style="color:var(--gold)"></i> Administration</h4>' +
      '<div class="detail-card-info">' +
      '<div class="detail-card-row"><span>Rôle actuel</span><strong>' + (user.role === 'admin' ? 'Administrateur' : 'Utilisateur') + '</strong></div>' +
      '<div class="detail-actions" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
      (user.role === 'admin'
        ? '<button class="btn btn-sm btn-outline" onclick="demoteUser(' + userId + ')" ' + (isSelf ? 'disabled' : '') + '><i class="ti ti-arrow-down"></i> Rétrograder en utilisateur</button>'
        : '<button class="btn btn-sm btn-accent" onclick="promoteUser(' + userId + ')"><i class="ti ti-arrow-up"></i> Promouvoir administrateur</button>') +
      '</div>' +
      (isSelf ? '<p style="font-size:0.72rem;color:var(--text-muted);margin-top:6px">Vous ne pouvez pas modifier votre propre rôle administrateur.</p>' : '') +
      '</div></div>';

    html += '<div class="user-detail-section"><h4><i class="ti ti-history" style="color:var(--accent)"></i> Transactions (' + txs.length + ')</h4>';
    if (txs.length > 0) {
      html += '<div class="txn-list">';
      txs.slice(0, 20).forEach(tx => {
        const isIn = tx.type === 'deposit';
        html += '<div class="txn-item">' +
          '<div class="txn-icon ' + (isIn ? 'txn-icon-in' : 'txn-icon-out') + '">' +
          '<i class="ti ti-' + (isIn ? 'arrow-down-left' : 'arrow-up-right') + '"></i></div>' +
          '<div class="txn-info"><div class="txn-name">' + (tx.description || 'Recharge') + '</div>' +
          '<div class="txn-date">' + (tx.createdAt ? formatDate(new Date(tx.createdAt)) : '—') + '</div></div>' +
          '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">' +
          '<div class="txn-amount ' + (isIn ? 'txn-amount-in' : 'txn-amount-out') + '">' +
          (isIn ? '+' : '-') + Math.abs(tx.amount || 0).toLocaleString() + ' sats</div>' +
          statusBadge(tx.status) +
          '</div></div>';
      });
      html += '</div>';
    } else {
      html += '<p style="color:var(--text-muted);font-size:0.85rem">Aucune transaction</p>';
    }
    html += '</div>';

    body.innerHTML = html;
  } catch (err) {
    body.innerHTML = '<div style="text-align:center;padding:40px;color:#f87171"><i class="ti ti-alert-circle" style="font-size:2rem;display:block;margin-bottom:12px"></i>' + err.message + '</div>';
  }
}

async function freezeUserCard(userId) {
  await apiRequest(() => API.admin.freezeCard(userId));
  openUser(userId);
  loadDashboard();
}

async function unfreezeUserCard(userId) {
  await apiRequest(() => API.admin.unfreezeCard(userId));
  openUser(userId);
  loadDashboard();
}

async function promoteUser(userId) {
  await apiRequest(() => API.admin.updateRole(userId, 'admin'));
  openUser(userId);
  loadDashboard();
}

async function demoteUser(userId) {
  await apiRequest(() => API.admin.updateRole(userId, 'user'));
  openUser(userId);
  loadDashboard();
}

function closeModal() {
  document.getElementById('userModal').classList.add('hidden');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});
