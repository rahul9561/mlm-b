// controllers/incomeController.js
const incomeService = require('../services/incomeService');
const User = require('../models/user');
const Transaction = require('../models/transaction');

module.exports = {
  // 🔹 GET /api/income/summary
  getIncomeSummary: async (req, res) => {
    try {
      const user = await User.findById(req.user._id).select('income');
      if (!user) return res.status(404).json({ message: 'User not found' });

      res.json({ success: true, income: user.income });
    } catch (err) {
      console.error('Income Summary Error:', err);
      res.status(500).json({ message: 'Server error while fetching income summary' });
    }
  },

  // 🔹 POST /api/income/withdraw
  requestWithdrawal: async (req, res) => {
    try {
      const { amount } = req.body;
      const user = await User.findById(req.user._id);

      if (!user) return res.status(404).json({ message: 'User not found' });

      if (amount > user.income.totalIncome) {
        return res.status(400).json({ message: 'Insufficient income balance' });
      }

      // Deduct from totalIncome (you can add admin approval logic here)
      user.income.totalIncome -= amount;
      await user.save();

      await Transaction.create({
        userId: user._id,
        type: 'withdrawal',
        amount,
        description: 'User withdrawal request',
      });

      res.json({ success: true, message: 'Withdrawal requested successfully' });
    } catch (err) {
      console.error('Withdraw Error:', err);
      res.status(500).json({ message: 'Server error while requesting withdrawal' });
    }
  },

  // 🔹 POST /api/income/distribute (Admin/manual)
  manualIncomeDistribution: async (req, res) => {
    try {
      const { userId, level } = req.body;

      if (!userId || !level) {
        return res.status(400).json({ message: 'User ID and level are required' });
      }

      const distributionResult = await incomeService.distributeLevelIncome(userId, level);
      res.json({ success: true, data: distributionResult });
    } catch (err) {
      console.error('Manual Distribution Error:', err);
      res.status(500).json({ message: 'Error during manual income distribution' });
    }
  }
};
