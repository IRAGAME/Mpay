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

async function getWallet(walletAdminKey) {
  return request('/api/v1/wallet', {
    headers: { 'X-Api-Key': walletAdminKey || ADMIN_KEY },
  });
}

async function createInvoice(walletInvoiceKey, amountMsats, memo = '') {
  return request('/api/v1/payments', {
    method: 'POST',
    headers: { 'X-Api-Key': walletInvoiceKey },
    body: JSON.stringify({
      out: false,
      amount: Math.floor(amountMsats / 1000),
      memo,
      unit: 'sat',
    }),
  });
}

async function payInvoice(walletAdminKey, paymentRequest) {
  return request('/api/v1/payments', {
    method: 'POST',
    headers: { 'X-Api-Key': walletAdminKey },
    body: JSON.stringify({ out: true, bolt11: paymentRequest }),
  });
}

async function checkPayment(walletAdminKey, paymentHash) {
  return request(`/api/v1/payments/${paymentHash}`, {
    headers: { 'X-Api-Key': walletAdminKey },
  });
}

async function getWalletBalance(walletInvoiceKey) {
  const data = await request('/api/v1/wallet', {
    headers: { 'X-Api-Key': walletInvoiceKey },
  });
  return data.balance;
}

async function deleteWallet(walletId) {
  const token = await login();
  return request(`/users/api/v1/wallets/${walletId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

module.exports = {
  createWallet,
  getWallet,
  createInvoice,
  payInvoice,
  checkPayment,
  getWalletBalance,
  deleteWallet,
};
