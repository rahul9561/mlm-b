// services/initService.js
const { rootAddress} = require("../config/appConfig");
const User = require("../models/user");
const PackagePlacement = require('../models/PackagePlacement');
const Counter = require("../models/counter");

const initializeRootNode = async () => {
  const existing = await User.findOne({ walletAddress: rootAddress });
  if (existing) return console.log("🟡 Root user already initialized.");
  let counter = await Counter.findOne({ name: "userId" });
  if (!counter) {
    counter = await Counter.create({ name: "userId", seq: 1000 });
  }
  const user = new User({
    userId: counter.seq,
    walletAddress: rootAddress,
    sponsor: null,
    placementUpline: null,
    level: 8,
    package: "BLUE DIAMOND",
    isEligibleCommunity: true,
    registeredAt: new Date(),
    updatedAt: new Date(),
  });

  // Saving placements
    await PackagePlacement.create({package: 'BRONZE',placements: [rootAddress],index: 0});
    await PackagePlacement.create({package: 'SILVER',placements: [rootAddress],index: 0});
    await PackagePlacement.create({package: 'GOLD',placements: [rootAddress],index: 0});
    await PackagePlacement.create({package: 'PLATINUM',placements: [rootAddress],index: 0});
    await PackagePlacement.create({package: 'DIAMOND',placements: [rootAddress],index: 0});
    await PackagePlacement.create({package: 'BLUE DIAMOND',placements: [rootAddress],index: 0});


  await user.save();
  console.log("✅ Root user initialized successfully.");
};

module.exports = {
  initializeRootNode,
};
