function switchTab(tab) {
  const loginForm = document.getElementById('form-login');
  const signupForm = document.getElementById('form-signup');
  const tabLogin = document.getElementById('tab-login');
  const tabSignup = document.getElementById('tab-signup');
  const indicator = document.getElementById('tabIndicator');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    indicator.classList.remove('right');
  } else {
    loginForm.classList.add('hidden');
    signupForm.classList.remove('hidden');
    tabLogin.classList.remove('active');
    tabSignup.classList.add('active');
    indicator.classList.add('right');
  }

  clearErrors();
}

function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  const icon = btn.querySelector('i');
  if (input.type === 'password') {
    input.type = 'text';
    icon.className = 'ti ti-eye-off';
  } else {
    input.type = 'password';
    icon.className = 'ti ti-eye';
  }
}

function updatePreview() {
  const first = document.getElementById('firstName').value.trim();
  const last = document.getElementById('lastName').value.trim();
  const preview = document.getElementById('previewName');
  if (preview) {
    const name = [first, last].filter(Boolean).join(' ');
    preview.textContent = name || 'Votre nom';
  }
}

function checkPasswordStrength(password) {
  const bar = document.getElementById('strengthBar');
  const fill = document.getElementById('strengthFill');
  const label = document.getElementById('strengthLabel');

  if (!password) {
    fill.style.width = '0%';
    label.textContent = '';
    return;
  }

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const levels = [
    { label: 'Très faible', color: '#F87171', width: '20%' },
    { label: 'Faible',      color: '#FB923C', width: '40%' },
    { label: 'Moyen',       color: '#FBBF24', width: '60%' },
    { label: 'Fort',        color: '#34D399', width: '80%' },
    { label: 'Très fort',   color: '#00E5A0', width: '100%' },
  ];

  const level = levels[Math.min(score - 1, 4)] || levels[0];
  fill.style.width = level.width;
  fill.style.background = level.color;
  label.textContent = level.label;
  label.style.color = level.color;
}

function showError(id, msg) {
  const el = document.getElementById(id);
  if (el) { el.innerHTML = '<i class="ti ti-alert-circle" style="font-size:0.85rem;"></i> ' + msg; }
  const inputId = id.replace('Error', '');
  const input = document.getElementById(inputId);
  if (input) input.classList.add('error');
}

function clearError(id) {
  const el = document.getElementById(id);
  if (el) el.textContent = '';
  const inputId = id.replace('Error', '');
  const input = document.getElementById(inputId);
  if (input) { input.classList.remove('error'); if (input.value) input.classList.add('success'); }
}

function clearErrors() {
  document.querySelectorAll('.form-error').forEach(el => el.textContent = '');
  document.querySelectorAll('.form-input').forEach(el => el.classList.remove('error', 'success'));
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setLoading(btn, loading) {
  const text = btn.querySelector('.btn-submit-text');
  const loader = btn.querySelector('.btn-submit-loader');
  btn.disabled = loading;
  if (loading) {
    text.style.display = 'none';
    loader.style.display = 'flex';
  } else {
    text.style.display = 'flex';
    loader.style.display = 'none';
  }
}

async function handleLogin(e) {
  e.preventDefault();
  clearErrors();

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  let valid = true;

  if (!email) { showError('loginEmailError', 'L\'email est requis.'); valid = false; }
  else if (!isValidEmail(email)) { showError('loginEmailError', 'Adresse email invalide.'); valid = false; }
  else { clearError('loginEmailError'); }

  if (!password) { showError('loginPasswordError', 'Le mot de passe est requis.'); valid = false; }
  else { clearError('loginPasswordError'); }

  if (!valid) return;

  const btn = document.getElementById('loginBtn');
  setLoading(btn, true);

  try {
    const d = await API.login({ email, password });
    API.setToken(d.token);
    window.location.href = d.user.role === 'admin' ? 'admin.html' : 'dashboard.html';
  } catch (err) {
    showError('loginEmailError', err.message);
    setLoading(btn, false);
  }
}

async function handleSignup(e) {
  e.preventDefault();
  clearErrors();

  const firstName = document.getElementById('firstName').value.trim();
  const lastName  = document.getElementById('lastName').value.trim();
  const email     = document.getElementById('signupEmail').value.trim();
  const password  = document.getElementById('signupPassword').value;
  const confirm   = document.getElementById('confirmPassword').value;
  const terms     = document.getElementById('acceptTerms').checked;
  let valid = true;

  if (!firstName) { showError('firstNameError', 'Prénom requis.'); valid = false; } else clearError('firstNameError');
  if (!lastName) { showError('lastNameError', 'Nom requis.'); valid = false; } else clearError('lastNameError');
  if (!email) { showError('signupEmailError', 'L\'email est requis.'); valid = false; }
  else if (!isValidEmail(email)) { showError('signupEmailError', 'Adresse email invalide.'); valid = false; }
  else clearError('signupEmailError');

  if (!password) { showError('signupPasswordError', 'Le mot de passe est requis.'); valid = false; }
  else if (password.length < 8) { showError('signupPasswordError', 'Minimum 8 caractères requis.'); valid = false; }
  else clearError('signupPasswordError');

  if (!confirm) { showError('confirmPasswordError', 'Veuillez confirmer votre mot de passe.'); valid = false; }
  else if (password !== confirm) { showError('confirmPasswordError', 'Les mots de passe ne correspondent pas.'); valid = false; }
  else clearError('confirmPasswordError');

  if (!terms) { showError('termsError', 'Vous devez accepter les conditions d\'utilisation.'); valid = false; }

  if (!valid) return;

  const btn = document.getElementById('signupBtn');
  setLoading(btn, true);

  try {
    const d = await API.register({ name: firstName + ' ' + lastName, email, password });
    API.setToken(d.token);
    showSuccess();
    setTimeout(() => { window.location.href = d.user.role === 'admin' ? 'admin.html' : 'dashboard.html'; }, 2000);
  } catch (err) {
    showError('signupEmailError', err.message);
    setLoading(btn, false);
  }
}

function showSuccess() {
  document.getElementById('form-signup').classList.add('hidden');
  document.getElementById('successState').classList.remove('hidden');
  document.querySelector('.auth-tabs').style.display = 'none';
}

document.addEventListener('DOMContentLoaded', () => {
  if (!API.getToken()) return;
  API.me().then(d => {
    localStorage.setItem('user', JSON.stringify(d.user));
  }).catch(() => API.clearToken());
});
