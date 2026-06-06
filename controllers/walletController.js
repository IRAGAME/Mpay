const { Card, Transaction } = require('../models');
const { Op } = require('sequelize');
const blinkService = require('../services/blinkService');
const commissionService = require('../services/commissionService');
const cardController = require('./cardController');
const { BadRequestError, NotFoundError } = require('../utils/errors');

exports.createDepositInvoice = async (req, res, next) => {
  try {
    const { amountUsd } = req.body;

    if (!amountUsd || amountUsd <= 0) {
      throw new BadRequestError('Valid amount in USD is required');
    }

    const amountCents = Math.round(amountUsd * 100);
    const amountMsats = Math.round(amountUsd * 100000);

    let invoice;
    try {
      invoice = await blinkService.createUSDInvoice(amountCents, 'Flashcard deposit');
    } catch {
      invoice = await blinkService.createInvoice(amountMsats, 'Flashcard deposit');
    }

    const transaction = await Transaction.create({
      userId: req.user.id,
      type: 'deposit',
      amount: amountUsd,
      status: 'pending',
      description: 'Deposit via Lightning',
      blinkPaymentHash: invoice.paymentHash,
      reference: invoice.paymentRequest,
    });

    res.json({
      invoice: invoice.paymentRequest,
      paymentHash: invoice.paymentHash,
      expiresAt: invoice.expiresAt,
      transaction,
    });
  } catch (err) { next(err); }
};

exports.confirmDeposit = async (req, res, next) => {
  try {
    const { paymentHash, cardType } = req.body;

    if (!paymentHash) {
      throw new BadRequestError('paymentHash is required');
    }

    const transaction = await Transaction.findOne({
      where: {
        userId: req.user.id,
        blinkPaymentHash: paymentHash,
        type: 'deposit',
        status: 'pending',
      },
    });

    if (!transaction) {
      throw new NotFoundError('Pending transaction not found');
    }

    const paymentStatus = await blinkService.checkPayment(paymentHash);

    if (paymentStatus.status !== 'PAID') {
      return res.json({ status: 'pending', message: 'Payment not yet confirmed' });
    }

    // Auto-create card on first deposit (activation)
    let card = await Card.findOne({
      where: { userId: req.user.id, status: { [Op.ne]: 'closed' } },
    });

    let cardCreated = false;
    if (!card) {
      cardCreated = true;
      const type = cardType && ['visa', 'mastercard'].includes(cardType) ? cardType : 'visa';
      card = await Card.create({
        userId: req.user.id,
        type,
        cardNumber: cardController.generateCardNumber(type),
        cvv: cardController.generateCVV(),
        expiryDate: cardController.generateExpiry(),
      });
    }

    const commissionAmount = commissionService.calculateCommission(transaction.amount);
    const netAmount = transaction.amount - commissionAmount;

    card.balance += netAmount;
    await card.save();

    transaction.status = 'completed';
    await transaction.save();

    await commissionService.recordCommission({
      transactionId: transaction.id,
      userId: req.user.id,
      amount: commissionAmount,
    });

    await Transaction.create({
      userId: req.user.id,
      cardId: card.id,
      type: 'commission',
      amount: -commissionAmount,
      status: 'completed',
      description: 'Commission on deposit',
    });

    res.json({
      status: 'completed',
      transaction,
      card,
      commission: commissionAmount,
      netAmount,
      cardCreated,
    });
  } catch (err) { next(err); }
};

exports.getBalance = async (req, res, next) => {
  try {
    const card = await Card.findOne({
      where: { userId: req.user.id, status: { [Op.ne]: 'closed' } },
    });
    if (!card) throw new NotFoundError('No active card');
    res.json({ balance: card.balance, currency: card.currency });
  } catch (err) { next(err); }
};

exports.getTransactions = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const where = { userId: req.user.id };
    if (req.query.type) where.type = req.query.type;

    const { count: total, rows: transactions } = await Transaction.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      offset,
      limit,
    });

    res.json({
      transactions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) { next(err); }
};
