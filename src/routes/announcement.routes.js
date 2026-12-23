const express = require('express');
const announcementController = require('../controllers/announcement.controller');
const verifyJWT = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(verifyJWT);
router.get('/', announcementController.listAnnouncements);

module.exports = router;
