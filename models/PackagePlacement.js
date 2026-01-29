// models/PackagePlacement.js

const mongoose = require("mongoose");
const { Schema } = mongoose;

// Enum as string for readability: 'Bronze', 'Silver', etc.
const PackageEnum = [
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM',
  'DIAMOND',
  'BLUE DIAMOND'
];

const PackagePlacementSchema = new Schema({
  package: {
    type: String,
    enum: PackageEnum,
    required: true,
    unique: true, // One entry per package
  },
  placements: [
    {
      type: String, // Wallet addresses (e.g., "TPa1z...")
      required: true,
    }
  ],
  index: {
    type: Number,
    required: true,
    default: 0,
  }
}, {
  timestamps: true
});

module.exports = mongoose.model("PackagePlacement", PackagePlacementSchema);
