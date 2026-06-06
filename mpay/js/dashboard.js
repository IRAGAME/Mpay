function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  sidebar.classList.toggle('open');
  overlay.classList.toggle('open');
}

function updateClock() {
  const el = document.getElementById('currentTime');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 1000);

function formatDate(d) {
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

async function loadDashboard() {
  const token = API.getToken();
  if (!token) { window.location.href = 'auth.html'; return; }

  try {
    const d = await API.me();
    const user = d.user;
    localStorage.setItem('user', JSON.stringify(user));
    document.querySelector('.user-name').textContent = user.name;
    document.querySelector('.user-email').textContent = user.email;
    const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase();
    document.querySelector('.user-avatar').textContent = initials;
    if (user.role === 'admin') { window.location.href = 'admin.html'; return; }
    document.querySelector('.dash-title').textContent = 'Bonjour, ' + user.name.split(' ')[0] + ' 👋';
    setupRoleNav(user);
  } catch {
    API.clearToken();
    window.location.href = 'auth.html';
    return;
  }

  try {
    const [cardData, txData] = await Promise.all([
      API.cards.mine().catch(() => ({ cards: [] })),
      API.wallet.transactions('?page=1&limit=10').catch(() => ({ transactions: [] })),
    ]);

    const cards = cardData.cards || [];
    const card = cards.length > 0 ? cards[0] : null;
    const balance = card ? card.balance : 0;
    const txs = txData.transactions || [];

    // Balance stat
    const statValues = document.querySelectorAll('.stat-card-value');
    if (statValues[0]) statValues[0].textContent = balance.toLocaleString() + ' sats';

    // Sats received (from completed deposits)
    const deposits = txs.filter(t => t.type === 'deposit' && t.status === 'completed');
    const totalSats = 0; // We don't have sats info, show deposits count instead
    if (statValues[1]) statValues[1].textContent = deposits.length;

    // Transaction count
    if (statValues[2]) statValues[2].textContent = txs.length;

    // Card type
    if (statValues[3]) {
      if (card) {
        statValues[3].textContent = card.type === 'visa' ? 'Visa' : 'Mastercard';
      } else {
        statValues[3].textContent = '—';
      }
    }

    // Card status
    const statSubs = document.querySelectorAll('.stat-card-sub');
    if (statSubs[3]) {
      if (card) {
        statSubs[3].innerHTML = '<span class="dot" style="background:var(--accent);width:5px;height:5px;"></span> ' + (card.status === 'active' ? 'Active' : card.status);
      } else {
        statSubs[3].textContent = 'Pas de carte';
      }
    }

    // Dashboard card preview
    const cardFront = document.getElementById('cardFront');
    if (card && cardFront) {
      document.getElementById('cardNumber').textContent = (card.cardNumber || '••••••••••••••••').replace(/(.{4})/g, '$1 ').trim();
      document.getElementById('cardHolder').textContent = user.name.toUpperCase();
      document.getElementById('cardExpiry').textContent = card.expiryDate || '••/••';
      document.getElementById('cardCvv').textContent = '•••';
      updateBrandLogo(card.type || 'visa');
      if (card.status === 'frozen') {
        cardFront.classList.add('frozen');
      } else {
        cardFront.classList.remove('frozen');
      }
    } else if (cardFront) {
      document.getElementById('cardNumber').textContent = '•••• •••• •••• ••••';
      document.getElementById('cardHolder').textContent = 'Pas de carte';
      document.getElementById('cardExpiry').textContent = '••/••';
      document.getElementById('cardCvv').textContent = '•••';
      cardFront.classList.remove('frozen');
    }

    // Recent transactions
    const txnList = document.querySelector('.txn-list');
    if (txnList && txs.length > 0) {
      txnList.innerHTML = txs.slice(0, 4).map(tx => {
        const isIn = tx.type === 'deposit';
        return '<div class="txn-item">' +
          '<div class="txn-icon ' + (isIn ? 'txn-icon-in' : 'txn-icon-out') + '">' +
          '<i class="ti ti-' + (isIn ? 'arrow-down-left' : 'arrow-up-right') + '"></i></div>' +
          '<div class="txn-info"><div class="txn-name">' + (tx.description || 'Recharge Lightning') + '</div>' +
          '<div class="txn-date">' + formatDate(new Date(tx.createdAt)) + '</div></div>' +
          '<div class="txn-amount ' + (isIn ? 'txn-amount-in' : 'txn-amount-out') + '">' +
          (isIn ? '+' : '-') + Math.abs(tx.amount).toLocaleString() + ' sats</div></div>';
      }).join('');
    }

    // Balance bar
    const barFill = document.querySelector('.stat-card-fill');
    if (barFill && card) {
      const pct = Math.min((balance / 1000) * 100, 100);
      barFill.style.width = pct + '%';
    }
    // First stat subtext: card type below balance
    if (statSubs[0] && card) {
      statSubs[0].textContent = 'Carte ' + (card.type === 'visa' ? 'Visa' : 'Mastercard');
    }

  } catch {}
}

function updateBrandLogo(type) {
  const logo = document.getElementById('cardBrandLogo');
  if (!logo) return;
  if (type === 'mastercard') {
    logo.className = 'brand-logo';
    logo.innerHTML = '<img src="img/master.webp" alt="Mastercard" class="brand-logo-img" />';
  } else {
    logo.className = 'brand-logo';
    logo.innerHTML = '<img src="img/visa.webp" alt="Visa" class="brand-logo-img" />';
  }
}

document.addEventListener('DOMContentLoaded', loadDashboard);
