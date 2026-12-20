const express = require('express');
const controller = require('../controllers/notificationController');
const { protect } = require('../middlewares/authenticate');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);
router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');next();},protect);
router.get('/changes',controller.waitForChanges,protect,controller.changes);

router.get('/', controller.list);
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', controller.markRead);

module.exports = router;
