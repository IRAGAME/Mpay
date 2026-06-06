const jwt = require('jsonwebtoken');
const { User } = require('../models');
const env = require('../config/env');
const lnbitsService = require('../services/lnbitsService');
const { BadRequestError, UnauthorizedError } = require('../utils/errors');

function signToken(userId) {
  return jwt.sign({ id: userId }, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });
}

exports.register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      throw new BadRequestError('Email, password and name are required');
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      throw new BadRequestError('Email already registered');
    }

    let lnWallet = {};
    try {
      lnWallet = await lnbitsService.createWallet(`flashcard_${email}`);
    } catch (err) {
      console.warn('LNbits wallet creation skipped:', err.message);
    }

    const user = await User.create({
      email,
      password,
      name,
      lnbitsWalletId: lnWallet.id || lnWallet.wallet?.id || null,
      lnbitsAdminKey: lnWallet.adminkey || lnWallet.wallet?.adminkey || null,
      lnbitsInvoiceKey: lnWallet.inkey || lnWallet.wallet?.inkey || null,
    });

    const token = signToken(user.id);

    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new BadRequestError('Email and password are required');
    }

    const user = await User.findOne({ where: { email } });
    if (!user || !(await user.comparePassword(password))) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = signToken(user.id);

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};
