const express = require('express');
const materialController = require('../controllers/material.controller');
const verifyJWT = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(verifyJWT);
router.get('/', materialController.listStudyMaterials);

module.exports = router;
