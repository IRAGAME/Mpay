require('dotenv').config();

const env = {
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    url: process.env.DATABASE_URL || 'postgresql://localhost:5432/flashcard',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'fallback_secret_not_for_production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  blink: {
    url: process.env.BLINK_API_URL || 'https://api.blink.sv',
    apiKey: process.env.BLINK_API_KEY || '',
    walletId: process.env.BLINK_WALLET_ID || '',
  },

  lnbits: {
    url: process.env.LNBITS_API_URL || 'http://localhost:5000',
    apiKey: process.env.LNBITS_API_KEY || '',
    adminUsername: process.env.LNBITS_ADMIN_USERNAME || '',
    adminPassword: process.env.LNBITS_ADMIN_PASSWORD || '',
  },

  commission: {
    rate: parseFloat(process.env.COMMISSION_RATE) || 0.02,
    walletId: process.env.COMMISSION_WALLET_ID || '',
  },

  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@flashcard.com',
    password: process.env.ADMIN_PASSWORD || 'admin123',
  },
};

module.exports = env;
