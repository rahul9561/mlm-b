const mongoose = require('mongoose');
const { Schema } = mongoose;

const BlockchainTransactionSchema = new Schema(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    level : {
      type: String,
      default: '',
    },
    txType: {
      type: String,
      required: true,
      enum: ['deposit', 'withdrawal'],
    },
    amountInWei: {
      type: String,
      default: '0',
    },
    receiverAddress: {
      type: String,
      default: '0x',
    },
    txStatus: {
      type: String,
      default: 'pending',
      enum: ['pending', 'confirmed', 'processing', 'completed', 'failed'],
    },
     balanceUpdate: {
      type: Boolean,
      default: false
    },
    settlementStatus: {
      type: String,
      default: 'pending',
      enum: ['pending', 'processing', 'completed', 'failed'],
    },
    remarks: {
      type: String,
    },
    txHash: {
      type: String,
      unique: true,
      required: true,
    },
  },
  { timestamps: true }
);

// Optional index if needed for performance:
// TransactionSchema.index({ userId: 1, assetId: 1, txType: 1 });

module.exports = mongoose.model('BlockchainTransaction', BlockchainTransactionSchema);
