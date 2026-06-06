let currentPage = 1;
let currentFilter = 'all';
let searchTerm = '';
let allTransactions = [];
let paginationData = null;

document.addEventListener('DOMContentLoaded', async () => {
  const token = API.getToken();
  if (!token) { window.location.href = 'auth.html'; return; }

  try {
    const me = await API.me();
    const user = me.user;
    if (user.role === 'admin') { window.location.href = 'admin.html'; return; }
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

  document.getElementById('searchTransaction').addEventListener('input', (e) => {
    searchTerm = e.target.value.toLowerCase();
    currentPage = 1;
    loadTransactions();
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      currentPage = 1;
      loadTransactions();
    });
  });

  document.getElementById('btnExport').addEventListener('click', exportCSV);

  loadTransactions();
});

async function loadTransactions() {
  const params = new URLSearchParams({ page: currentPage, limit: 20 });
  if (currentFilter === 'recharge') params.set('type', 'deposit');

  try {
    const d = await API.wallet.transactions('?' + params.toString());
    allTransactions = d.transactions || [];
    paginationData = d.pagination || null;
    renderTable();
  } catch (err) {
    document.getElementById('transactionTableBody').innerHTML =
      '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-muted);">Erreur : ' + err.message + '</td></tr>';
  }
}

function renderTable() {
  const tbody = document.getElementById('transactionTableBody');
  const empty = document.getElementById('emptyState');

  let filtered = allTransactions;

  if (searchTerm) {
    filtered = filtered.filter(tx =>
      (tx.description || '').toLowerCase().includes(searchTerm) ||
      (Math.abs(tx.amount).toString() + ' sats').includes(searchTerm) ||
      (tx.reference || '').toLowerCase().includes(searchTerm)
    );
  }

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
  } else {
    empty.style.display = 'none';
    tbody.innerHTML = filtered.map(tx => {
      const isIn = tx.type === 'deposit';
      const isCommission = tx.type === 'commission';
      const typeLabel = isCommission ? 'Commission' : 'Recharge';
      const typeIcon = isCommission ? 'percentage' : 'bolt';
      const statusLabels = { completed: 'Complété', pending: 'En attente', failed: 'Échoué' };
      return '<tr>' +
        '<td>' + formatDate(new Date(tx.createdAt)) + '</td>' +
        '<td>' + (tx.description || 'Recharge Lightning') + '</td>' +
        '<td><span class="type-icon ' + tx.type + '"><i class="ti ti-' + typeIcon + '"></i></span> ' + typeLabel + '</td>' +
        '<td style="font-family:monospace;font-size:0.75rem;color:var(--text-muted);">' + (tx.reference ? tx.reference.slice(0, 16) + '...' : '—') + '</td>' +
        '<td><span class="status-badge ' + tx.status + '">' + (statusLabels[tx.status] || tx.status) + '</span></td>' +
        '<td class="text-right"><span class="amount-' + (isCommission ? 'neg' : 'pos') + '">' + (isCommission ? '-' : '+') + Math.abs(tx.amount).toLocaleString() + ' sats</span></td>' +
        '</tr>';
    }).join('');
  }

  renderPagination();
}

function renderPagination() {
  const bar = document.getElementById('paginationBar');
  if (!paginationData || paginationData.pages <= 1) {
    bar.innerHTML = '';
    return;
  }

  const p = paginationData;
  let html = '';
  html += '<button class="page-btn" onclick="goPage(' + (p.page - 1) + ')" ' + (p.page <= 1 ? 'disabled' : '') + '><i class="ti ti-chevron-left"></i></button>';
  for (let i = 1; i <= p.pages; i++) {
    if (i === p.page || i === 1 || i === p.pages || Math.abs(i - p.page) <= 1) {
      html += '<button class="page-btn ' + (i === p.page ? 'active' : '') + '" onclick="goPage(' + i + ')">' + i + '</button>';
    } else if (!html.endsWith('...')) {
      html += '<span style="color:var(--text-muted);font-size:0.8rem;">...</span>';
    }
  }
  html += '<button class="page-btn" onclick="goPage(' + (p.page + 1) + ')" ' + (p.page >= p.pages ? 'disabled' : '') + '><i class="ti ti-chevron-right"></i></button>';
  bar.innerHTML = html;
}

function goPage(p) {
  currentPage = p;
  loadTransactions();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function formatDate(d) {
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) + '<br/><span style="font-size:0.75rem;color:var(--text-muted);">' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '</span>';
}

function exportCSV() {
  if (!allTransactions.length) return;
  const rows = [['Date', 'Description', 'Type', 'Référence', 'Statut', 'Montant']];
  rows.push(...allTransactions.map(tx => [
    new Date(tx.createdAt).toISOString(),
    tx.description || 'Recharge Lightning',
    'Recharge',
    tx.reference || '',
    tx.status,
    '+' + Math.abs(tx.amount).toLocaleString() + ' sats'
  ]));
  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'transactions_mpay.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
