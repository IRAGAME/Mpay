const { Card } = require('../models');
const { Op } = require('sequelize');
const { NotFoundError } = require('../utils/errors');

const VISA_BINS = ['400005', '411111', '453201', '491600'];
const MC_BINS = ['511111', '512345', '550000', '555555', '222100', '272099'];

function luhnCheckDigit(partial) {
  let sum = 0, alt = false;
  for (let i = partial.length - 1; i >= 0; i--) {
    let d = parseInt(partial[i], 10);
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    alt = !alt;
  }
  return (sum * 9) % 10;
}

function generateCardNumber(type) {
  const bins = type === 'visa' ? VISA_BINS : MC_BINS;
  const bin = bins[Math.floor(Math.random() * bins.length)];
  const random = Array.from({ length: 16 - bin.length - 1 }, () => Math.floor(Math.random() * 10)).join('');
  return bin + random + luhnCheckDigit(bin + random);
}

function generateCVV() {
  return String(Math.floor(100 + Math.random() * 900));
}

function generateExpiry() {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getFullYear() + 3).slice(-2)}`;
}

exports.generateCardNumber = generateCardNumber;
exports.generateCVV = generateCVV;
exports.generateExpiry = generateExpiry;

exports.getMyCard = async (req, res, next) => {
  try {
    const cards = await Card.findAll({
      where: { userId: req.user.id, status: { [Op.ne]: 'closed' } },
    });
    res.json({ cards });
  } catch (err) { next(err); }
};

exports.freezeCard = async (req, res, next) => {
  try {
    const { cardType } = req.body;
    const where = { userId: req.user.id, status: 'active' };
    if (cardType) where.type = cardType;
    const card = await Card.findOne({ where });
    if (!card) throw new NotFoundError('No active card to freeze');
    card.status = 'frozen';
    await card.save();
    res.json({ card });
  } catch (err) { next(err); }
};

exports.unfreezeCard = async (req, res, next) => {
  try {
    const { cardType } = req.body;
    const where = { userId: req.user.id, status: 'frozen' };
    if (cardType) where.type = cardType;
    const card = await Card.findOne({ where });
    if (!card) throw new NotFoundError('No frozen card to unfreeze');
    card.status = 'active';
    await card.save();
    res.json({ card });
  } catch (err) { next(err); }
};
