const User = require('../models/user');
const { levelPrices } = require('../constants/incomeConfig');
const { getPlacementPosition } = require('../utils/helper');

/**
 * Assign a user in the 2×8 matrix under a placementId
 * This uses a breadth-first strategy to find available spots.
 */
async function placeInMatrix(newUser, sponsorId) {
  // Set sponsor
  newUser.sponsorId = sponsorId;

  // Step 1: Find placement using breadth-first strategy
  const placement = await getPlacementPosition(sponsorId);

  if (!placement) {
    throw new Error('No placement available in matrix. Please contact admin.');
  }

  newUser.placementId = placement._id;

  // Step 2: Save newUser
  const savedUser = await newUser.save();

  // Step 3: Update placement node's referrals
  placement.referrals.push(savedUser._id);
  await placement.save();

  return savedUser;
}

/**
 * Recursively build matrix tree for a user (for UI/tree-view)
 */
async function getMatrixTree(userId, level = 1, maxLevel = 8) {
  if (level > maxLevel) return [];

  const user = await User.findById(userId).populate('referrals');
  const tree = [];

  for (const ref of user.referrals) {
    const node = {
      _id: ref._id,
      username: ref.username,
      level,
      children: await getMatrixTree(ref._id, level + 1, maxLevel)
    };
    tree.push(node);
  }

  return tree;
}

/**
 * Count users at each level under a given user (useful for income logic/metrics)
 */
async function countUsersPerLevel(userId, currentLevel = 1, maxLevel = 8, counts = {}) {
  if (currentLevel > maxLevel) return counts;

  const user = await User.findById(userId).populate('referrals');
  if (!counts[currentLevel]) counts[currentLevel] = 0;

  for (const ref of user.referrals) {
    counts[currentLevel]++;
    await countUsersPerLevel(ref._id, currentLevel + 1, maxLevel, counts);
  }

  return counts;
}

module.exports = {
  placeInMatrix,
  getMatrixTree,
  countUsersPerLevel
};
