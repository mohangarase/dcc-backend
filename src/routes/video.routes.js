const express = require('express');
const videoController = require('../controllers/video.controller');
const verifyJWT = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(verifyJWT);
router.get('/', videoController.listVideos);

module.exports = router;
