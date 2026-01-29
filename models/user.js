const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: Number, // Match on-chain incremental ID (uint256)
      required: true,
      unique: true,
    },
    walletAddress: {
      type: String, // On-chain address (e.g., Tron wallet)
      required: true,
      unique: true,
    },
    sponsor: {
      type: String, // sponsor address
    },
    placementUpline: {
      type: String, // placement upline address
    },
    referral: [{
      type: String, // direct referrals (address)
    }],
    children: [{
      type: String, // placement children (address)
    }],
    bronzeReferrals: [{
      type: String, // only Bronze referrals
    }],
    level: {
      type: Number, // uint256 (1 to 8)
      default: 1
    },
    package: {
      type: String,
      enum: ["NONE", "BRONZE", "SILVER", "GOLD", "PLATINUM", "DIAMOND", "BLUE DIAMOND"],
      default: "NONE",
    },
    isEligibleCommunity: {
      type: Boolean,
      default: false
    },
    income: {
      referral: { type: Number, default: 0 },
      sponsor: { type: Number, default: 0 },
      placement: { type: Number, default: 0 },
      community: { type: Number, default: 0 },
      globalReferral: { type: Number, default: 0 },
      globalIncome: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    registeredAt: {
      type: Date,
      required: true,
    },
    upgradeDeadline: {
      type: Date,
      default: Date.now,
    },

    userType: { type: String, default: 'normal' },

    isActive: { type: Boolean, default: true },
    totalUsersUnder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);
userSchema.index({ package: 1 });
userSchema.index({ level: 1 });

module.exports = mongoose.model("User", userSchema);
