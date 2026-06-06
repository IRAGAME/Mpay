const { Card, Transaction } = require('../models');
const { Op } = require('sequelize');
const blinkService = require('../services/blinkService');
const cardController = require('./cardController');
const { BadRequestError, NotFoundError } = require('../utils/errors');

const COMMISSION_RATE = 0.01; // 1%

exports.createDepositInvoice = async (req, res, next) => {
  try {
    const { amountSats } = req.body;

    if (!amountSats || amountSats <= 0) {
      throw new BadRequestError('Valid amount in satoshis is required');
    }

    const amountMsats = Math.round(amountSats * 1000);

    const invoice = await blinkService.createInvoice(amountMsats, 'Flashcard deposit');

    const transaction = await Transaction.create({
      userId: req.user.id,
      type: 'deposit',
      amount: amountSats,
      status: 'pending',
      description: 'Dépôt via Lightning',
      blinkPaymentHash: invoice.paymentHash,
      reference: invoice.paymentRequest,
      expiresAt: invoice.expiresAt,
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

    const expired = transaction.expiresAt && new Date(transaction.expiresAt) < new Date();

    if (expired) {
      transaction.status = 'failed';
      await transaction.save();
      return res.json({ status: 'failed', message: 'La facture a expiré.' });
    }

    const paymentStatus = await blinkService.checkPayment(transaction.reference);

    if (paymentStatus.status !== 'PAID') {
      return res.json({ status: 'pending', message: 'Paiement non encore confirmé' });
    }

    // Apply 1% commission on every deposit
    const commissionAmount = Math.round(transaction.amount * COMMISSION_RATE * 100) / 100;
    const netAmount = transaction.amount - commissionAmount;

    transaction.commissionAmount = commissionAmount;
    await transaction.save();

    if (commissionAmount > 0) {
      await Transaction.create({
        userId: req.user.id,
        type: 'commission',
        amount: commissionAmount,
        status: 'completed',
        description: 'Commission 1% sur dépôt',
        reference: transaction.reference,
        commissionAmount,
      });
    }

    // Find or create card of the requested type
    const whereClause = { userId: req.user.id, status: { [Op.ne]: 'closed' } };
    if (cardType) whereClause.type = cardType;

    let card = await Card.findOne({ where: whereClause });

    if (card) {
      card.balance += netAmount;
      await card.save();
      return res.json({
        status: 'completed',
        transaction,
        card,
        netAmount,
        commissionAmount,
        cardCreated: false,
      });
    }

    // No card of this type — create one
    const type = cardType || 'visa';
    card = await Card.create({
      userId: req.user.id,
      type,
      cardNumber: cardController.generateCardNumber(type),
      cvv: cardController.generateCVV(),
      expiryDate: cardController.generateExpiry(),
      balance: netAmount,
    });

    res.json({
      status: 'completed',
      transaction,
      card,
      netAmount,
      commissionAmount,
      cardCreated: true,
    });
  } catch (err) { next(err); }
};

exports.activateCard = async (req, res, next) => {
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
        status: 'completed',
      },
    });

    if (!transaction) {
      throw new NotFoundError('Completed transaction not found');
    }

    const existingCard = await Card.findOne({
      where: { userId: req.user.id, type: cardType, status: { [Op.ne]: 'closed' } },
    });

    if (existingCard) {
      throw new BadRequestError('Card of this type already exists');
    }

    const type = cardType && ['visa', 'mastercard'].includes(cardType) ? cardType : 'visa';

    const commissionAmount = Math.round(transaction.amount * COMMISSION_RATE * 100) / 100;
    const netAmount = transaction.amount - commissionAmount;

    const card = await Card.create({
      userId: req.user.id,
      type,
      cardNumber: cardController.generateCardNumber(type),
      cvv: cardController.generateCVV(),
      expiryDate: cardController.generateExpiry(),
      balance: netAmount,
    });

    if (commissionAmount > 0) {
      await Transaction.create({
        userId: req.user.id,
        type: 'commission',
        amount: commissionAmount,
        status: 'completed',
        description: 'Commission 1% sur dépôt',
        reference: transaction.reference,
        commissionAmount,
      });
    }

    transaction.commissionAmount = commissionAmount;
    await transaction.save();

    res.json({
      card,
      transaction,
      netAmount,
      commissionAmount,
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
