const { Commission, sequelize } = require('../models');
const env = require('../config/env');

function calculateCommission(amount) {
  return Math.round(amount * env.commission.rate * 100) / 100;
}

async function recordCommission({ transactionId, userId, amount, currency = 'USD' }) {
  const commission = await Commission.create({
    transactionId,
    userId,
    amount,
    rate: env.commission.rate,
    currency,
  });
  return commission;
}

async function getTotalCommission(filters = {}) {
  const where = {};
  if (filters.startDate || filters.endDate) {
    where.createdAt = {};
    if (filters.startDate) where.createdAt[require('sequelize').Op.gte] = new Date(filters.startDate);
    if (filters.endDate) where.createdAt[require('sequelize').Op.lte] = new Date(filters.endDate);
  }

  const result = await Commission.findAll({
    attributes: [[sequelize.fn('SUM', sequelize.col('amount')), 'total']],
    where,
    raw: true,
  });

  return result[0]?.total || 0;
}

async function getCommissionsByUser(userId) {
  return Commission.findAll({
    where: { userId },
    order: [['createdAt', 'DESC']],
  });
}

module.exports = {
  calculateCommission,
  recordCommission,
  getTotalCommission,
  getCommissionsByUser,
};
