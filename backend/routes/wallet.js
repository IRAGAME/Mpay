const { Router } = require('express');
const walletController = require('../controllers/walletController');
const { protect } = require('../middleware/auth');

const router = Router();

router.post('/deposit/invoice', protect, walletController.createDepositInvoice);
router.post('/deposit/confirm', protect, walletController.confirmDeposit);
router.post('/deposit/activate', protect, walletController.activateCard);
router.get('/balance', protect, walletController.getBalance);
router.get('/transactions', protect, walletController.getTransactions);

module.exports = router;
