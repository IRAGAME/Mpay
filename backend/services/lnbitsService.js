const env = require('../config/env');
const logger = require('../utils/logger');

const BASE = env.lnbits.url;
const ADMIN_KEY = env.lnbits.apiKey;
const ADMIN_USER = env.lnbits.adminUsername;
const ADMIN_PASS = env.lnbits.adminPassword;

let adminToken = null;

async function request(path, options = {}) {
  const url = `${BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    logger.error('LNbits error', res.status, text);
    throw new Error(`LNbits API error: ${res.status} ${text}`);
  }

  return res.json();
}

async function login() {
  if (!adminToken) {
    const data = await request('/api/v1/auth', {
      method: 'POST',
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    adminToken = data.access_token;
  }
  return adminToken;
}

async function createWallet(name) {
  const token = await login();
  const user = await request('/users/api/v1/user', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ user_name: name }),
  });
  const wallet = await request(`/users/api/v1/user/${user.id}/wallet`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ name: `${name}_wallet` }),
  });
  return wallet;
}

module.exports = {
  createWallet,
};
