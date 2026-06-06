const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { sequelize } = require('../config/db');

const User = sequelize.define('User', {
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    set(value) { this.setDataValue('email', value.toLowerCase().trim()); },
  },
  password: { type: DataTypes.STRING, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.STRING, defaultValue: 'user' },
  lnbitsWalletId: { type: DataTypes.STRING, defaultValue: null },
  lnbitsAdminKey: { type: DataTypes.STRING, defaultValue: null },
  lnbitsInvoiceKey: { type: DataTypes.STRING, defaultValue: null },
}, {
  hooks: {
    beforeSave: async (user) => {
      if (user.changed('password')) {
        user.password = await bcrypt.hash(user.password, 12);
      }
    },
  },
});

User.prototype.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

User.prototype.toJSON = function () {
  const values = { ...this.get() };
  delete values.password;
  delete values.lnbitsAdminKey;
  delete values.lnbitsInvoiceKey;
  return values;
};

const Card = sequelize.define('Card', {
  type: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { isIn: [['visa', 'mastercard']] },
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'active',
    validate: { isIn: [['active', 'frozen', 'closed']] },
  },
  balance: { type: DataTypes.FLOAT, defaultValue: 0 },
  currency: { type: DataTypes.STRING, defaultValue: 'USD' },
  cardNumber: { type: DataTypes.STRING, defaultValue: null },
  cvv: { type: DataTypes.STRING, defaultValue: null },
  expiryDate: { type: DataTypes.STRING, defaultValue: null },
});

const Transaction = sequelize.define('Transaction', {
  type: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { isIn: [['deposit', 'commission']] },
  },
  amount: { type: DataTypes.FLOAT, allowNull: false },
  currency: { type: DataTypes.STRING, defaultValue: 'USD' },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'pending',
    validate: { isIn: [['pending', 'completed', 'failed']] },
  },
  description: { type: DataTypes.STRING, defaultValue: '' },
  reference: { type: DataTypes.TEXT, defaultValue: null },
  blinkPaymentHash: { type: DataTypes.STRING, defaultValue: null },
  metadata: { type: DataTypes.JSONB, defaultValue: {} },
});

const Commission = sequelize.define('Commission', {
  amount: { type: DataTypes.FLOAT, allowNull: false },
  rate: { type: DataTypes.FLOAT, allowNull: false },
  currency: { type: DataTypes.STRING, defaultValue: 'USD' },
});

User.hasMany(Card, { foreignKey: 'userId' });
Card.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(Transaction, { foreignKey: 'userId' });
Transaction.belongsTo(User, { foreignKey: 'userId' });

Card.hasMany(Transaction, { foreignKey: 'cardId' });
Transaction.belongsTo(Card, { foreignKey: 'cardId' });

User.hasMany(Commission, { foreignKey: 'userId' });
Commission.belongsTo(User, { foreignKey: 'userId' });

Transaction.hasMany(Commission, { foreignKey: 'transactionId' });
Commission.belongsTo(Transaction, { foreignKey: 'transactionId' });

module.exports = { sequelize, User, Card, Transaction, Commission };
