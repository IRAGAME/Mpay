const { User, Card, Transaction, Commission, sequelize } = require('../models');
const commissionService = require('../services/commissionService');

exports.getDashboard = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalCards,
      totalCommissions,
      recentTransactions,
      users,
    ] = await Promise.all([
      User.count(),
      Card.count({ where: { status: 'active' } }),
      commissionService.getTotalCommission(),
      Transaction.findAll({
        order: [['createdAt', 'DESC']],
        limit: 10,
        include: [{ model: User, attributes: ['name', 'email'] }],
      }),
      User.findAll({
        attributes: { exclude: ['password', 'lnbitsAdminKey', 'lnbitsInvoiceKey'] },
        order: [['createdAt', 'DESC']],
        limit: 50,
      }),
    ]);

    res.json({
      stats: { totalUsers, totalCards, totalCommissions },
      recentTransactions,
      users,
    });
  } catch (err) {
    next(err);
  }
};

exports.getCommissions = async (req, res, next) => {
  try {
    const commissions = await Commission.findAll({
      order: [['createdAt', 'DESC']],
      limit: 100,
      include: [{ model: User, attributes: ['name', 'email'] }],
    });

    const total = await commissionService.getTotalCommission({
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    res.json({ commissions, total });
  } catch (err) {
    next(err);
  }
};

exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ['password', 'lnbitsAdminKey', 'lnbitsInvoiceKey'] },
      order: [['createdAt', 'DESC']],
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
};

exports.getUserDetail = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password', 'lnbitsAdminKey', 'lnbitsInvoiceKey'] },
    });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const [card, transactions, commissions] = await Promise.all([
      Card.findOne({ where: { userId: user.id, status: { [require('sequelize').Op.ne]: 'closed' } } }),
      Transaction.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']], limit: 50 }),
      Commission.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] }),
    ]);

    res.json({ user, card, transactions, commissions });
  } catch (err) {
    next(err);
  }
};
