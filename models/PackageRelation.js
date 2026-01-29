// models/PackageRelation.js

const mongoose = require("mongoose");
const { Schema } = mongoose;

const PackageEnum = [
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM',
  'DIAMOND',
  'BLUE DIAMOND'
];

const PackageRelationSchema = new Schema({
  userAddress: {
    type: String,
    required: true,
    index: true,
  },
  package: {
    type: String,
    enum: PackageEnum,
    required: true,
  },
  upline: {
    type: String,
    default: null,
  },
  downlines: [
    {
      type: String,
    }
  ]
}, {
  timestamps: true
});

PackageRelationSchema.index({ userAddress: 1, package: 1 }, { unique: true });

module.exports = mongoose.model("PackageRelation", PackageRelationSchema);
