function updateClock() {
  const el = document.getElementById('currentTime');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 1000);

let cardsMap = {};
let currentType = 'visa';
let revealed = false;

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
    document.getElementById('cardHolder').textContent = user.name.toUpperCase();
  } catch {
    API.clearToken();
    window.location.href = 'auth.html';
    return;
  }

  try {
    const d = await API.cards.mine();
    const cards = d.cards || [];
    cardsMap = {};
    cards.forEach(c => { cardsMap[c.type] = c; });
    currentType = cards.length > 0 ? cards[0].type : 'visa';
    document.querySelectorAll('.network-btn').forEach(btn => {
      btn.classList.toggle('active', btn.id === 'net' + currentType.charAt(0).toUpperCase() + currentType.slice(1));
    });
    renderCurrentCard();
  } catch {}
});

function renderCurrentCard() {
  const card = cardsMap[currentType];
  if (!card) {
    document.getElementById('cardNumber').textContent = '•••• •••• •••• ••••';
    document.getElementById('cardExpiry').textContent = '••/••';
    document.getElementById('cardCvv').textContent = '•••';
    document.querySelector('.rate-badge span:last-child').textContent = 'Statut : Non disponible';
    document.getElementById('btnFreeze').innerHTML = '<i class="ti ti-snowflake"></i> Bloquer la carte';
    document.getElementById('btnFreeze').disabled = true;
    updateBrandLogo(currentType);
    return;
  }
  document.getElementById('cardNumber').textContent = (card.cardNumber || '••••••••••••••••').replace(/(.{4})/g, '$1 ').trim();
  document.getElementById('cardExpiry').textContent = card.expiryDate || '••/••';
  document.getElementById('cardCvv').textContent = '•••';
  revealed = false;
  document.getElementById('btnReveal').innerHTML = '<i class="ti ti-eye"></i> Voir les infos';
  updateBrandLogo(card.type || 'visa');
  if (card.status === 'frozen') {
    document.getElementById('cardFront').classList.add('frozen');
    document.getElementById('btnFreeze').innerHTML = '<i class="ti ti-play"></i> Débloquer la carte';
  } else {
    document.getElementById('cardFront').classList.remove('frozen');
    document.getElementById('btnFreeze').innerHTML = '<i class="ti ti-snowflake"></i> Bloquer la carte';
  }
  document.getElementById('btnFreeze').disabled = false;
  document.querySelector('.rate-badge span:last-child').textContent = 'Statut : ' + (card.status === 'active' ? 'Sécurisé' : card.status === 'frozen' ? 'Bloqué' : card.status);
}

function updateBrandLogo(type) {
  const logo = document.getElementById('cardBrandLogo');
  if (type === 'mastercard') {
    logo.className = 'brand-logo';
    logo.innerHTML = '<img src="img/master.webp" alt="Mastercard" class="brand-logo-img" />';
  } else {
    logo.className = 'brand-logo';
    logo.innerHTML = '<img src="img/visa.webp" alt="Visa" class="brand-logo-img" />';
  }
}

document.getElementById('netVisa').addEventListener('click', () => {
  document.getElementById('netVisa').classList.add('active');
  document.getElementById('netMastercard').classList.remove('active');
  currentType = 'visa';
  renderCurrentCard();
});

document.getElementById('netMastercard').addEventListener('click', () => {
  document.getElementById('netMastercard').classList.add('active');
  document.getElementById('netVisa').classList.remove('active');
  currentType = 'mastercard';
  renderCurrentCard();
});

document.getElementById('btnReveal').addEventListener('click', () => {
  const card = cardsMap[currentType];
  if (!card) return;
  revealed = !revealed;
  if (revealed) {
    document.getElementById('cardCvv').textContent = card.cvv || '***';
    document.getElementById('btnReveal').innerHTML = '<i class="ti ti-eye-off"></i> Masquer les infos';
  } else {
    document.getElementById('cardCvv').textContent = '•••';
    document.getElementById('btnReveal').innerHTML = '<i class="ti ti-eye"></i> Voir les infos';
  }
});

function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch {}
  document.body.removeChild(ta);
  return Promise.resolve();
}

document.getElementById('btnCopyCardNumber').addEventListener('click', () => {
  const card = cardsMap[currentType];
  if (!card || !card.cardNumber) return;
  copyToClipboard(card.cardNumber).then(() => {
    const btn = document.getElementById('btnCopyCardNumber');
    const orig = btn.innerHTML;
    btn.innerHTML = '<i class="ti ti-check"></i> Copié !';
    setTimeout(() => { btn.innerHTML = orig; }, 2000);
  });
});

document.getElementById('btnFreeze').addEventListener('click', async () => {
  const card = cardsMap[currentType];
  if (!card) return;
  const isFrozen = card.status === 'frozen';
  const btn = document.getElementById('btnFreeze');
  btn.disabled = true;
  try {
    const d = isFrozen ? await API.cards.unfreeze(currentType) : await API.cards.freeze(currentType);
    card.status = d.card.status;
    renderCurrentCard();
  } catch (err) {
    alert(err.message);
  }
  btn.disabled = false;
});
