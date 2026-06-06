const { Sequelize } = require('sequelize');
const env = require('./env');

const sequelize = new Sequelize(env.database.url, {
  dialect: 'postgres',
  logging: env.nodeEnv === 'development' ? false : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

async function connectDB() {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL connected');
  } catch (err) {
    console.error(`PostgreSQL connection error: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { sequelize, connectDB };
