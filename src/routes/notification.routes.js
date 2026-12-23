const express = require('express');
const notificationController = require('../controllers/notification.controller');
const verifyJWT = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(verifyJWT);
router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', notificationController.markAsRead);

module.exports = router;
