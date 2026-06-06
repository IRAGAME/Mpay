const { Transaction, Card } = require('../models');
const { Op } = require('sequelize');
const blinkService = require('../services/blinkService');
const commissionService = require('../services/commissionService');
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
        const commissionAmount = commissionService.calculateCommission(transaction.amount);
        const netAmount = transaction.amount - commissionAmount;

        card.balance += netAmount;
        await card.save();

        await commissionService.recordCommission({
          transactionId: transaction.id,
          userId: transaction.userId,
          amount: commissionAmount,
        });

        await Transaction.create({
          userId: transaction.userId,
          cardId: card.id,
          type: 'commission',
          amount: -commissionAmount,
          status: 'completed',
          description: 'Commission on deposit',
        });
      }

      transaction.status = 'completed';
      await transaction.save();
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
};
