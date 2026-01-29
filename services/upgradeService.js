const User = require('../models/user');

/**
 * Upgrade user package
 * @param {ObjectId} userId 
 * @param {String} newPackage - one of ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'blueDiamond']
 */
async function upgradePackage(userId, newPackage) {
  const user = await User.findById(userId);
  if (!user || !user.isActive) throw new Error('User not found or inactive');

  const packageValues = {
    bronze: 40,
    silver: 100,
    gold: 200,
    platinum: 500,
    diamond: 1000,
    blueDiamond: 2000,
  };

  if (!packageValues[newPackage]) throw new Error('Invalid package');

  // Check if new package is higher than current
  const currentPackageValue = packageValues[user.package];
  const newPackageValue = packageValues[newPackage];

  if (newPackageValue <= currentPackageValue) {
    throw new Error('New package must be higher than current');
  }

  user.package = newPackage;
  user.upgradeDeadline = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000); // 6 months from now
  await user.save();

  return user;
}

/**
 * Deactivate users who did not upgrade in time
 * Should be run as a scheduled job (e.g., daily)
 */
async function deactivateExpiredUsers() {
  const now = new Date();
  // Find users whose upgradeDeadline passed but still active
  const usersToDeactivate = await User.find({
    isActive: true,
    upgradeDeadline: { $lt: now }
  });

  for (const user of usersToDeactivate) {
    user.isActive = false;
    await user.save();
    console.log(`Deactivated user ${user.username} due to upgrade deadline missed.`);
  }
}

module.exports = {
  upgradePackage,
  deactivateExpiredUsers
};
