const { Router } = require('express');
const adminController = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { adminOnly } = require('../middleware/admin');

const router = Router();

router.get('/dashboard', protect, adminOnly, adminController.getDashboard);
router.get('/users', protect, adminOnly, adminController.getUsers);
router.get('/users/:id', protect, adminOnly, adminController.getUserDetail);
router.patch('/users/:id/role', protect, adminOnly, adminController.updateUserRole);
router.patch('/cards/:userId/freeze', protect, adminOnly, adminController.freezeCard);
router.patch('/cards/:userId/unfreeze', protect, adminOnly, adminController.unfreezeCard);

module.exports = router;
