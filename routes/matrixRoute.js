const express = require('express');
const { getTree } = require('../controllers/matrixController');
const router = express.Router();

router.get('/tree/:userId', getTree);

module.exports = router;
