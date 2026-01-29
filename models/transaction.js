const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema({
  from: {
    type: String,
    required: true
  },
  recipient: {
    type: String,
    required: true
  },
  amount: {
    type: String, 
    required: true
  },
  paymentKind: {
    type: String,
    enum: ["REFERRAL", "SPONSOR", "PLACEMENT", "COMMUNITY", "GLOBAL REFERRAL", "GLOBAL INCOME","ADMIN"],
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Transaction", transactionSchema);
