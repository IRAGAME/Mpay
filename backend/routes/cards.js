const { Router } = require('express');
const cardController = require('../controllers/cardController');
const { protect } = require('../middleware/auth');

const router = Router();

router.get('/mine', protect, cardController.getMyCard);
router.patch('/freeze', protect, cardController.freezeCard);
router.patch('/unfreeze', protect, cardController.unfreezeCard);

module.exports = router;
