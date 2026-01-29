const mongoose = require('mongoose');

const matrixNodeSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true, // One matrix node per user
  },
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MatrixNode', // Placement upline
    default: null,
  },
  children: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MatrixNode',
    },
  ],
  level: {
    type: Number,
    required: true,
    default: 1, // Level in matrix from root (1 to 8)
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('MatrixNode', matrixNodeSchema);
