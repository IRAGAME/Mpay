const { Router } = require('express');
const webhookController = require('../controllers/webhookController');

const router = Router();

router.post('/blink', webhookController.blinkWebhook);

module.exports = router;
