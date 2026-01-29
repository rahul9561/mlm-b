// routes/incomeRoutes.js
const express = require('express');
const router = express.Router();
const incomeController = require('../controllers/incomeController');

// Protected routes
router.get('/summary', incomeController.getIncomeSummary);
router.post('/withdraw', incomeController.requestWithdrawal);
router.post('/distribute', incomeController.manualIncomeDistribution); // optional manual trigger

module.exports = router;
