const router = require('express').Router();
const { receiveAlert, simulateAlerts } = require('../controllers/alertController');
const { validateAlert } = require('../middleware/validate');
const demoOnly = require('../middleware/demoOnly');

router.post('/', validateAlert, receiveAlert);
router.post('/simulate', demoOnly, simulateAlerts);

module.exports = router;
