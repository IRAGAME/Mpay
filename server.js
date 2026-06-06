const { execSync } = require('child_process');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const { sequelize, connectDB } = require('./config/db');
const env = require('./config/env');

function ensureDocker() {
  try {
    execSync('ss -tlnp src :5432 2>/dev/null | grep -q LISTEN || nc -z 127.0.0.1 5432 2>/dev/null', { stdio: 'ignore' });
    return;
  } catch {}
  try {
    execSync('docker compose ps postgres --format json 2>/dev/null | grep -q running', { stdio: 'ignore' });
  } catch {
    console.log('Starting PostgreSQL via Docker...');
    try {
      execSync('docker compose up -d postgres', { stdio: 'inherit' });
      console.log('Docker container started. Waiting for PostgreSQL...');
    } catch (e) {
      console.error('Failed to start Docker container:', e.message);
      console.error('Start it manually: docker compose up -d');
    }
  }
}

const authRoutes = require('./routes/auth');
const cardRoutes = require('./routes/cards');
const walletRoutes = require('./routes/wallet');
const adminRoutes = require('./routes/admin');
const webhookRoutes = require('./routes/webhooks');

const app = express();

app.use(cors());
app.use(express.json());
if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

app.use(express.static('frontendCard'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/webhooks', webhookRoutes);

app.all('*', (req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'Internal server error';

  if (!err.isOperational) {
    console.error('Unhandled error:', err);
  }

  res.status(statusCode).json({ message });
});

ensureDocker();

connectDB().then(() => {
  sequelize.sync({ alter: true }).then(async () => {
    const { User } = require('./models');
    const admin = await User.findOne({ where: { email: env.admin.email } });
    if (!admin) {
      await User.create({
        email: env.admin.email,
        password: env.admin.password,
        name: 'Admin',
        role: 'admin',
      });
      console.log('Admin account created');
    } else if (admin.role !== 'admin') {
      admin.role = 'admin';
      await admin.save();
      console.log('Admin role set');
    }

    app.listen(env.port, () => {
      console.log(`Server running on port ${env.port} (${env.nodeEnv})`);
    });
  });
});
