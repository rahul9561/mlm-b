const User = require("../models/user");

async function findAvailablePlacementUpline(startingUserId, maxLevel = 8) {
  const queue = [{ userId: startingUserId, level: 1 }];

  while (queue.length > 0) {
    const { userId, level } = queue.shift();

    if (level > maxLevel) continue;

    const user = await User.findOne({userId}).select("children").lean();
    if (!user) continue;

    if (user.children.length < 2) {
      return userId;
    }

    for (const childId of user.children) {
      queue.push({ userId: childId, level: level + 1 });
    }
  }

  return null; 
}

async function updateTotalUsersUnder(newUserId) {
  let currentUser = await User.findById(newUserId).select("placementUpline");

  while (currentUser && currentUser.placementUpline) {
    const upline = await User.findOne({userId:currentUser.placementUpline});

    if (!upline) break;
    upline.totalUsersUnder = (upline.totalUsersUnder || 0) + 1;
    
    await upline.save();

    currentUser = upline;
  }
}

async function getAllPlacementDownlines(userId) {
  const downlines = [];

  async function recurse(uid) {
    const children = await User.find({ placementUpline: uid });
    for (let child of children) {
      downlines.push(child.userId);
      await recurse(child.userId); 
    }
  }

  await recurse(userId);
  return downlines;
}


const upgradeConfig = [
  { package: 'bronze', level: 3 },
  { package: 'silver', level: 4 },
  { package: 'gold', level: 5 },
  { package: 'platinum', level: 6 },
  { package: 'diamond', level: 7 },
  { package: 'blueDiamond', level: 8 },
];

async function checkPlacementAutoUpgrade(userId) {
  const user = await User.findOne({ userId });
  if (!user) return;

  const allDownline = await getAllPlacementDownlines(user.userId);

  const bronzeCount = await User.countDocuments({
    userId: { $in: allDownline },
    package: 'bronze',
  });

  if (user.level < 3 && bronzeCount >= 14) {
    user.level = 3;
    user.package = 'bronze';
    await user.save();
    console.log(`${user.username} upgraded to Bronze and Level 3`);
  }

}




async function distributePlacementIncome(newUserId) {
  const ENTRY_FEE = 5;
  const LEVEL_2_3_INCOME = (ENTRY_FEE * 0.48) / 2; // $1.20 each
  const LEVEL_4_8_INCOME = (ENTRY_FEE * 0.24) / 5; // $0.24 each

  let currentUser = await User.findById(newUserId);
  let level = 1;
  let uplineId = currentUser.placementUpline;

  while (uplineId && level <= 8) {
    const uplineUser = await User.findOne({placementUpline:uplineId});
    if (!uplineUser) break;

    let income = 0;

    if (level === 2 || level === 3) {
      income = LEVEL_2_3_INCOME;
    } else if (level >= 4 && level <= 8) {
      income = LEVEL_4_8_INCOME;
    }

    // Apply income only if > 0
    if (income > 0) {
      uplineUser.wallet = (uplineUser.wallet || 0) + income;
      await uplineUser.save();
    }

    // Move up the tree
    uplineId = uplineUser.placementUpline;
    level++;
  }
}



module.exports = {findAvailablePlacementUpline,updateTotalUsersUnder,distributePlacementIncome,checkPlacementAutoUpgrade}