const { Router } = require('express');
const adminController = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { adminOnly } = require('../middleware/admin');

const router = Router();

router.get('/dashboard', protect, adminOnly, adminController.getDashboard);
router.get('/commissions', protect, adminOnly, adminController.getCommissions);
router.get('/users', protect, adminOnly, adminController.getUsers);
router.get('/users/:id', protect, adminOnly, adminController.getUserDetail);

module.exports = router;
