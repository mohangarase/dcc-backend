const express = require('express');
const { body } = require('express-validator');
const liveSessionController = require('../controllers/liveSession.controller');
const verifyJWT = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(verifyJWT);

router.get('/active', liveSessionController.listActiveLiveSessions);
router.get('/:id', liveSessionController.getLiveSessionDetails);
router.post('/:id/join', liveSessionController.joinLiveSession);
router.post('/:id/leave', liveSessionController.leaveLiveSession);

router.post(
  '/:id/signal',
  [
    body('fromPeerId').trim().notEmpty().withMessage('fromPeerId is required'),
    body('toPeerId').trim().notEmpty().withMessage('toPeerId is required'),
    body('type')
      .isIn(['offer', 'answer', 'ice-candidate'])
      .withMessage('Invalid WebRTC signal type'),
  ],
  validateRequest,
  liveSessionController.sendSignal
);

router.get('/:id/signals', liveSessionController.pollSignals);

module.exports = router;
