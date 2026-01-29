const User = require("../models/user"); 

const levelPriceMap = {
    "1": 5,
  "2": 10,
  "3": 20,
  "bronze": 40,
  "4": 60,
  "silver": 100,
  "5": 200,
  "gold": 200,
  "6": 500,
  "platinum": 500,
  "7": 2000,
  "diamond": 1000,
  "8": 4000,
  "blue diamond": 2000,
};

const levelRank = {
  "0": 0,
  "1": 1,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
};

async function handleLevelUpgrade(existingTx) {
  try {
    const upgradeToLevel = existingTx.level; 
    const user = await User.findById(existingTx.userId);

    if (!user){
      console.log('user not found');
      return;
    }

    
    if (user.level === "8" && upgradeToLevel === "9"){
      console.log("You are at highest level");
      //   return res.status(400).json({ status: "failed", message: "You are at highest level" });
      return;
    }


    if (user.package === "blue diamond" && upgradeToLevel === "blue diamond"){
      //   return res.status(400).json({ status: "failed", message: "You are at highest matrix" });
        console.log("You are at highest matrix");
        return;
    }
    const price = levelPriceMap[upgradeToLevel];
    if (!price){
      //   return res.status(400).json({ status: "failed", message: "Invalid upgrade level" });
      console.log("Invalid upgrade level");
      return;
    }

    const requiredLevels = {
      "bronze": "3",
      "silver": "4",
      "gold": "5",
      "platinum": "6",
      "diamond": "7",
      "blue diamond": "8",
    };

    if (requiredLevels[upgradeToLevel] && user.level !== requiredLevels[upgradeToLevel]) {
      console.log("require level not fulfilled")
      return;
    }

    const requiredPackages = {
      "4": "bronze",
      "5": "silver",
      "6": "gold",
      "7": "platinum",
      "8": "diamond",
    };

    if (requiredPackages[upgradeToLevel] && user.package !== requiredPackages[upgradeToLevel]) {
        console.log("require package not fulfilled");
        return;
    }

    const admin = await User.findOne({ userType: "admin" });
    if (!admin) {
      console.log('admin not found');
      return;
    }

    const isPackageUpgrade = ["bronze", "silver", "gold", "platinum", "diamond", "blue diamond"].includes(upgradeToLevel);

    if (!isPackageUpgrade) {
     
      if (levelRank[user.level] >= levelRank[upgradeToLevel]) {
        console.log('already at this level or higher');
        return;
      }
      user.level = upgradeToLevel;
    } else {
      
      if (user.package === upgradeToLevel) {
        console.log('already at this package level');
        return ;
      }
      user.package = upgradeToLevel;
    }

    user.income.totalIncome -= price;

   
    const sponsor = await User.findOne({ userId: user.sponsorId });
    if (sponsor) {
      sponsor.income.sponsorIncome += price * 0.48;
      sponsor.income.totalIncome += price * 0.48;

      if (upgradeToLevel === "bronze") {
        sponsor.bronzeReferrals.push(user.userId);
      }

      if (sponsor.bronzeReferrals.length >= 2 && !sponsor.isEligibleForCommunity) {
        sponsor.isEligibleForCommunity = true;
      }

      await sponsor.save();
    } else {
      admin.adminIncome += price * 0.48;
    }

    // Placement income (24% or 48%)
    const uplineUser = sponsor?.sponsorId
      ? await User.findOne({ userId: sponsor.sponsorId })
      : null;

    if (!uplineUser) {
      admin.adminIncome += ["2", "3"].includes(upgradeToLevel) ? price * 0.48 : price * 0.24;
    } else if (uplineUser.level === upgradeToLevel) {
      const placementShare = ["2", "3"].includes(upgradeToLevel) ? 0.48 : 0.24;
      uplineUser.income.placementIncome += price * placementShare;
      uplineUser.income.totalIncome += price * placementShare;
      await uplineUser.save();
    }

    // Community income (24%)
    let calculate = 0;
    let eligibleCount = 0;
    let communityUser = user;
    const sharePerUser = price * 0.24 / 8;

    while (communityUser && eligibleCount < 8) {
      if (communityUser.isEligibleForCommunity) {
        communityUser.income.communityIncome += sharePerUser;
        communityUser.income.totalIncome += sharePerUser;
        await communityUser.save();
        calculate += sharePerUser;
        eligibleCount++;
      }
      communityUser = communityUser.placementUpline
        ? await User.findOne({ userId: communityUser.placementUpline })
        : null;
    }

    const remainingCommunityAmount = price * 0.24 - calculate;
    if (remainingCommunityAmount > 0) {
      admin.adminIncome += remainingCommunityAmount;
    }

    // Admin share (4%)
    admin.adminIncome += price * 0.04;

    // Save updated users
    await user.save();
    await admin.save();

    console.log("✅ Level upgraded successfully");
    return;
  } catch (err) {
    console.error("Upgrade Error:", err);
    return err ;
    // res.status(500).json({ message: "Upgrade failed" });
  }
}

module.exports = { handleLevelUpgrade };
