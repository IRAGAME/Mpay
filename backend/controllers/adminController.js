const { Op, fn, col } = require('sequelize');
const { User, Card, Transaction } = require('../models');

exports.getDashboard = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalCards,
      recentTransactions,
      users,
      depositStats,
      commissionStats,
    ] = await Promise.all([
      User.count(),
      Card.count({ where: { status: 'active' } }),
      Transaction.findAll({
        order: [['createdAt', 'DESC']],
        limit: 10,
        include: [{ model: User, attributes: ['name', 'email'] }],
      }),
      User.findAll({
        attributes: { exclude: ['password', 'lnbitsAdminKey', 'lnbitsInvoiceKey'] },
        order: [['createdAt', 'DESC']],
        limit: 50,
        include: [{ model: Card, attributes: ['status', 'balance', 'type'] }],
      }),
      Transaction.findAll({
        where: { type: 'deposit', status: 'completed' },
        attributes: [
          [fn('COUNT', col('id')), 'count'],
          [fn('COALESCE', fn('SUM', col('amount')), 0), 'total'],
        ],
        raw: true,
      }),
      Transaction.findAll({
        where: { type: 'commission', status: 'completed' },
        attributes: [
          [fn('COUNT', col('id')), 'count'],
          [fn('COALESCE', fn('SUM', col('amount')), 0), 'total'],
        ],
        raw: true,
      }),
    ]);

    const totalDeposits = parseInt(depositStats[0]?.count || 0, 10);
    const totalVolume = parseFloat(depositStats[0]?.total || 0);
    const totalCommissions = parseInt(commissionStats[0]?.count || 0, 10);
    const totalRevenue = parseFloat(commissionStats[0]?.total || 0);

    res.json({
      stats: { totalUsers, totalCards, totalDeposits, totalVolume, totalCommissions, totalRevenue },
      recentTransactions,
      users,
    });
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

    const [cards, transactions] = await Promise.all([
      Card.findAll({ where: { userId: user.id, status: { [Op.ne]: 'closed' } } }),
      Transaction.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']], limit: 50 }),
    ]);

    res.json({ user, cards, transactions });
  } catch (err) {
    next(err);
  }
};

exports.updateUserRole = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { role } = req.body;
    if (!role || !['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role. Must be "user" or "admin"' });
    }

    if (user.id === req.user.id && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role' });
    }

    user.role = role;
    await user.save();

    res.json({ message: `User role updated to ${role}`, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
};

exports.freezeCard = async (req, res, next) => {
  try {
    const cards = await Card.findAll({ where: { userId: req.params.userId, status: 'active' } });
    if (cards.length === 0) {
      return res.status(404).json({ message: 'No active card found for this user' });
    }

    for (const card of cards) {
      card.status = 'frozen';
      await card.save();
    }

    res.json({ message: cards.length + ' card(s) frozen successfully', cards: cards.map(c => ({ id: c.id, type: c.type, status: c.status })) });
  } catch (err) {
    next(err);
  }
};

exports.unfreezeCard = async (req, res, next) => {
  try {
    const cards = await Card.findAll({ where: { userId: req.params.userId, status: 'frozen' } });
    if (cards.length === 0) {
      return res.status(404).json({ message: 'No frozen card found for this user' });
    }

    for (const card of cards) {
      card.status = 'active';
      await card.save();
    }

    res.json({ message: cards.length + ' card(s) unfrozen successfully', cards: cards.map(c => ({ id: c.id, type: c.type, status: c.status })) });
  } catch (err) {
    next(err);
  }
};
