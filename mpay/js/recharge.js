const state = {
  amount: 10000,
  invoiceData: null,
  countdownInterval: null,
  paymentCheckInterval: null,
  cardType: 'visa',
  userCards: [],
};

function setAmount(value) {
  document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.preset-btn').forEach(btn => {
    if (btn.textContent.trim().replace(/\s/g, '') === value.toString()) btn.classList.add('active');
  });
  state.amount = value;
  const input = document.getElementById('customAmount');
  if (input) input.value = value;
}

function selectRechargeCard(type) {
  state.cardType = type;
  document.querySelectorAll('.recharge-card-option').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === type);
  });
}

function onAmountInput(val) {
  const num = parseFloat(val) || 0;
  state.amount = num;
  const presets = [1000, 10000, 100000, 1000000];
  document.querySelectorAll('.preset-btn').forEach((btn, i) => {
    btn.classList.toggle('active', presets[i] === num);
  });
}

async function generateInvoice() {
  if (!state.amount || state.amount <= 0) {
    alert('Veuillez saisir un montant valide en satoshis.');
    return;
  }

  try {
    const d = await API.wallet.depositInvoice(state.amount);
    state.invoiceData = d;

    showStep('stepQR');

    const invAmountSats = document.getElementById('invoiceAmountSats');
    const invInput = document.getElementById('invoiceInput');

    if (invAmountSats) invAmountSats.textContent = state.amount.toLocaleString() + ' sats';
    if (invInput) invInput.value = d.invoice;

    renderQR(d.invoice);
    startCountdown(15 * 60);

    if (state.paymentCheckInterval) clearInterval(state.paymentCheckInterval);
    state.paymentCheckInterval = setInterval(checkPayment, 5000);
  } catch (err) {
    alert(err.message);
  }
}

function renderQR(data) {
  const box = document.getElementById('qrBox');
  const canvas = document.getElementById('qrCanvas');
  if (!box || !canvas) return;
  box.classList.add('waiting');
  canvas.style.display = 'block';
  try {
    QRCode.toCanvas(canvas, data, {
      width: 192, margin: 1,
      color: { dark: '#000000', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    }, (err) => {
      if (err) { console.error(err); showQrError('Erreur de génération du QR.'); }
      box.classList.remove('waiting');
    });
  } catch (e) {
    console.error(e);
    showQrError("La bibliothèque QR n'est pas chargée.");
    box.classList.remove('waiting');
  }
}

function showQrError(msg) {
  const box = document.getElementById('qrBox');
  if (!box) return;
  box.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:30px 20px;"><i class="ti ti-alert-circle" style="font-size:2rem;color:#F87171;"></i><span style="color:#F87171;font-size:0.85rem;">' + msg + '</span></div>';
}

function startCountdown(seconds) {
  clearInterval(state.countdownInterval);
  const totalDuration = seconds;
  let remaining = seconds;
  const textEl = document.getElementById('countdownText');
  const barFill = document.getElementById('countdownBar');

  function tick() {
    const m = String(Math.floor(remaining / 60)).padStart(2, '0');
    const s = String(remaining % 60).padStart(2, '0');
    if (textEl) {
      textEl.textContent = 'Expire dans ' + m + ':' + s;
      if (remaining <= 60) textEl.style.color = '#F87171';
    }
    if (barFill) {
      const percentage = (remaining / totalDuration) * 100;
      barFill.style.width = percentage + '%';
    }
    if (remaining <= 0) {
      clearInterval(state.countdownInterval);
      if (textEl) textEl.textContent = 'Facture expirée';
      const box = document.getElementById('qrBox');
      if (box) box.classList.remove('waiting');
      if (state.paymentCheckInterval) {
        clearInterval(state.paymentCheckInterval);
        state.paymentCheckInterval = null;
      }
      const btn = document.querySelector('.btn-check');
      if (btn) {
        btn.innerHTML = '<i class="ti ti-refresh"></i> Nouvelle facture';
        btn.disabled = false;
        btn.onclick = () => { showStep('stepAmount'); };
      }
    }
    remaining--;
  }
  tick();
  state.countdownInterval = setInterval(tick, 1000);
}

async function checkPayment() {
  if (!state.invoiceData) return;
  const btn = document.querySelector('.btn-check');
  if (btn) {
    btn.innerHTML = '<i class="ti ti-loader-2 spin"></i> Vérification en cours...';
    btn.disabled = true;
  }
  try {
    const d = await API.wallet.confirmDeposit(state.invoiceData.paymentHash, state.cardType);
    if (d.status === 'completed') {
      if (state.paymentCheckInterval) { clearInterval(state.paymentCheckInterval); state.paymentCheckInterval = null; }
      state.invoiceData = null;
      showSuccess(d);
    } else if (d.status === 'failed') {
      clearInterval(state.countdownInterval);
      clearInterval(state.paymentCheckInterval);
      state.paymentCheckInterval = null;
      state.invoiceData = null;
      const box = document.getElementById('qrBox');
      if (box) box.classList.remove('waiting');
      const textEl = document.getElementById('countdownText');
      if (textEl) textEl.textContent = 'Facture expirée';
      if (btn) {
        btn.innerHTML = '<i class="ti ti-refresh"></i> Nouvelle facture';
        btn.disabled = false;
        btn.onclick = () => { showStep('stepAmount'); };
      }
    } else {
      if (btn) {
        btn.innerHTML = '<i class="ti ti-refresh"></i> Vérifier le paiement';
        btn.disabled = false;
      }
    }
  } catch {
    if (btn) {
      btn.innerHTML = '<i class="ti ti-refresh"></i> Vérifier le paiement';
      btn.disabled = false;
    }
  }
}

function showSuccess(data) {
  clearInterval(state.countdownInterval);
  const depositEl = document.getElementById('successDepositAmount');
  if (depositEl) depositEl.textContent = (state.amount || 0).toLocaleString() + ' sats';
  const commEl = document.getElementById('successCommission');
  if (commEl) commEl.textContent = '-' + (data.commissionAmount || 0).toLocaleString() + ' sats';
  const succAmount = document.getElementById('successAmount');
  const succBalance = document.getElementById('successBalance');
  if (succAmount) succAmount.textContent = '+' + (data.netAmount || state.amount).toLocaleString() + ' sats';
  if (succBalance) succBalance.textContent = ((data.card && data.card.balance) || state.amount).toLocaleString() + ' sats';
  showStep('stepSuccess');
}

function resetRecharge() {
  clearInterval(state.countdownInterval);
  state.invoiceData = null;
  if (state.paymentCheckInterval) { clearInterval(state.paymentCheckInterval); state.paymentCheckInterval = null; }
  const box = document.getElementById('qrBox');
  if (box) box.classList.remove('waiting');
  const btn = document.querySelector('.btn-check');
  if (btn) {
    btn.innerHTML = '<i class="ti ti-refresh"></i> Vérifier le paiement';
    btn.disabled = false;
    btn.onclick = null;
  }
  showStep('stepAmount');
}

function showStep(stepId) {
  ['stepAmount', 'stepQR', 'stepSuccess'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== stepId);
  });
}

function copyInvoice() {
  const input = document.getElementById('invoiceInput');
  if (!input || !input.value) return;
  input.select();
  input.setSelectionRange(0, 99999);
  navigator.clipboard.writeText(input.value).then(() => {
    const copyBtn = document.querySelector('.btn-copy');
    if (copyBtn) {
      const originalText = copyBtn.innerHTML;
      copyBtn.innerHTML = '<i class="ti ti-check"></i> Copié !';
      copyBtn.style.borderColor = 'var(--accent)';
      setTimeout(() => {
        copyBtn.innerHTML = originalText;
        copyBtn.style.borderColor = '';
      }, 2000);
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!API.getToken()) { window.location.href = 'auth.html'; return; }
  try {
    const me = await API.me();
    if (me.user.role === 'admin') { window.location.href = 'admin.html'; return; }
    const user = me.user;
    document.querySelector('.user-name').textContent = user.name;
    document.querySelector('.user-email').textContent = user.email;
    const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase();
    document.querySelector('.user-avatar').textContent = initials;
    setupRoleNav(user);

    // Fetch user cards to show appropriate selector
    try {
      const d = await API.cards.mine();
      state.userCards = d.cards || [];
      const selector = document.getElementById('rechargeCardSelector');
      const options = document.querySelectorAll('.recharge-card-option');
      if (state.userCards.length === 0) {
        // No cards yet — show both options
        selector.style.display = 'block';
      } else if (state.userCards.length === 1) {
        const existingType = state.userCards[0].type;
        state.cardType = existingType;
        // Show only the existing card type
        options.forEach(btn => {
          if (btn.dataset.type === existingType) {
            btn.classList.add('active');
            btn.style.display = 'flex';
          } else {
            btn.style.display = 'none';
          }
        });
        selector.style.display = 'block';
      } else {
        // Both cards exist — show both
        options.forEach(btn => btn.style.display = 'flex');
        selector.style.display = 'block';
      }
    } catch {
      // If API fails, default to showing both options
    }
  } catch {
    API.clearToken();
    window.location.href = 'auth.html';
    return;
  }
});
