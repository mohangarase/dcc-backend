const express = require('express');
const resultController = require('../controllers/result.controller');
const verifyJWT = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(verifyJWT);

router.get('/dashboard', resultController.getStudentDashboard);
router.get('/', resultController.listMyResults);
router.get('/:id', resultController.getResultById);

module.exports = router;
