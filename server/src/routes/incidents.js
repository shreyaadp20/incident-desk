const router = require('express').Router();
const c = require('../controllers/incidentController');
const { validateAction, validateListQuery } = require('../middleware/validate');
const demoOnly = require('../middleware/demoOnly');

router.get('/', validateListQuery, c.list);
router.get('/stats/summary', c.stats); // must stay above '/:id'
router.post('/escalation/run', c.runEscalation); // must stay above '/:id'

router.get('/:id', c.getOne);
router.get('/:id/timeline', c.timeline);
router.get('/:id/timeline/verify', c.verify);
router.post('/:id/acknowledge', validateAction, c.acknowledge);
router.post('/:id/resolve', validateAction, c.resolve);
router.post('/:id/timeline/:seq/tamper', demoOnly, c.tamper);

module.exports = router;
