let currentUser = null;

async function loadProfile() {
  try {
    const data = await API.me();
    currentUser = data.user;
    setupRoleNav(data.user);
    document.getElementById('settingsName').value = data.user.name || '';
    document.getElementById('settingsEmail').value = data.user.email || '';
    const avatar = document.querySelector('.user-avatar');
    if (avatar) {
      const parts = data.user.name.split(' ');
      avatar.textContent = parts.map(p => p[0]).join('').toUpperCase().slice(0, 2);
    }
    const nameEl = document.querySelector('.user-name');
    const emailEl = document.querySelector('.user-email');
    if (nameEl) nameEl.textContent = data.user.name;
    if (emailEl) emailEl.textContent = data.user.email;
  } catch {
    window.location.href = 'auth.html';
  }
}

document.getElementById('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById('settingsMessage');
  const btn = document.getElementById('btnSave');
  btn.disabled = true;
  btn.innerHTML = '<i class="ti ti-loader ti-spin"></i> Enregistrement...';

  const body = {
    name: document.getElementById('settingsName').value.trim(),
    email: document.getElementById('settingsEmail').value.trim(),
    currentPassword: document.getElementById('settingsCurrentPassword').value,
    newPassword: document.getElementById('settingsNewPassword').value,
  };

  if (!body.newPassword) { delete body.currentPassword; delete body.newPassword; }

  try {
    const data = await API.updateProfile(body);
    currentUser = data.user;
    msgEl.className = 'settings-message success';
    msgEl.textContent = 'Profil mis à jour avec succès.';

    const nameEl = document.querySelector('.user-name');
    const emailEl = document.querySelector('.user-email');
    if (nameEl) nameEl.textContent = data.user.name;
    if (emailEl) emailEl.textContent = data.user.email;

    document.getElementById('settingsCurrentPassword').value = '';
    document.getElementById('settingsNewPassword').value = '';
  } catch (err) {
    const text = err.message || 'Erreur lors de la mise à jour.';
    msgEl.className = 'settings-message error';
    msgEl.textContent = text;
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="ti ti-device-floppy"></i> Enregistrer';
    setTimeout(() => { msgEl.className = 'settings-message'; msgEl.textContent = ''; }, 4000);
  }
});

loadProfile();
