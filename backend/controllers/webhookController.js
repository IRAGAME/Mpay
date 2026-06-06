const { Transaction, Card } = require('../models');
const { Op } = require('sequelize');
const blinkService = require('../services/blinkService');
const logger = require('../utils/logger');

exports.blinkWebhook = async (req, res, next) => {
  try {
    const { paymentHash, status } = req.body;

    if (!paymentHash) {
      return res.status(400).json({ message: 'Missing paymentHash' });
    }

    const transaction = await Transaction.findOne({
      where: {
        blinkPaymentHash: paymentHash,
        type: 'deposit',
        status: 'pending',
      },
    });

    if (!transaction) {
      logger.warn('Webhook: unknown paymentHash', paymentHash);
      return res.status(404).json({ message: 'Transaction not found' });
    }

    if (status === 'PAID') {
      const card = await Card.findOne({
        where: { userId: transaction.userId, status: 'active' },
      });

      if (card) {
        card.balance += transaction.amount;
        await card.save();
      }

      transaction.status = 'completed';
      await transaction.save();
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
};
