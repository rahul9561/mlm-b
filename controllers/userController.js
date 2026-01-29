const User = require("../models/user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const generateUniqueId = require("../utils/generateId");
const findPlacementUpline = require('../services/findPlacementUpline');
const { usd8ToSun , getTRXPrice } = require("../services/assetPriceFromCoingecko");
const recordReferralIncome = require("../utils/recordReferralIncome");
const { PaymentKind , levelPrice , PackageEnum , LEVEL_COUNT , packagePrice, ReversePackageEnum , feeSink , PERCENTAGES , INACTIVITY_THRESHOLD_DAYS} = require("../config/appConfig");
const { getNextUserId , getPlacementAncestor , distributeGlobalMatrix, distributeCommunity, previewDistributeGlobalMatrix, previewDistributeCommunity} = require("../utils/blockchainFunctions");
const PackagePlacement = require("../models/PackagePlacement");
const PackageRelation = require("../models/PackageRelation");
const Transaction = require("../models/transaction");

// constants: package enum and level range (change agar schema change hua ho to)
const PACKAGE_ENUM = ["NONE", "BRONZE", "SILVER", "GOLD", "PLATINUM", "DIAMOND", "BLUE DIAMOND"];
const LEVELS = [1,2,3,4,5,6,7,8];



exports.registerUser = async (req, res) => {
  try {
    const { sponsorAddr, userAddress, price } = req.body;

    if (!sponsorAddr || !userAddress || !price) {
      return res.status(400).json({ status: "failed", message: "Missing required fields" });
    }
    if (userAddress == "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb") {
      return res.status(400).json({ status: "failed", message: "User address can't be Zero address" });
    }
     if (sponsorAddr == "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb") {
      return res.status(400).json({ status: "failed", message: "Sponsor address can't be Zero address" });
    }

    const sponsor = await User.findOne({ walletAddress: sponsorAddr });
    if (!sponsor) {
      return res.status(400).json({ status: "failed", message: "Invalid sponsor" });
    }

    const existingUser = await User.findOne({ walletAddress: userAddress });
    if (existingUser) {
      return res.status(400).json({ status: "failed", message: "User already registered" });
    }
    let feeSun = usd8ToSun(levelPrice[1]);
    if (price == feeSun) {
      return res.status(400).json({ status: "failed", message: "fee mismatch" });
    }

    const placementUpline = await findPlacementUpline(sponsorAddr);
    const userId = await getNextUserId();

    const newUser = await User.create({
      userId: userId, 
      walletAddress: userAddress,
      sponsor: sponsorAddr,
      placementUpline: placementUpline,
      level: 1,
      children: [],
      referral: [],
      registeredAt: new Date(),
      updatedAt: new Date()
    });

    // Update sponsor's referral
    sponsor.referral.push(userAddress);
    await sponsor.save();
    
    // Update placement upline's children
    const placementUser = await User.findOne({ walletAddress: placementUpline });
    placementUser.children.push(userAddress);
    await placementUser.save();
    let incomeRecord = [] ;
    if (!sponsorAddr || sponsorAddr === "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb") {
      incomeRecord.push( await recordReferralIncome(userAddress, feeSink, price, PaymentKind[6]));
    } else {
      sponsor.income.referral += Number(price);
      sponsor.income.total += Number(price);
      await sponsor.save();
      incomeRecord.push(await recordReferralIncome(userAddress, sponsorAddr, price , PaymentKind[0]));
    }

    return res.status(200).json({
      status: "success",
      message: "User registered successfully",
      data: { newUser , incomeRecord }
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.upgradeUser = async (req, res) => {
  try {
    const { targetLevel, targetPackage , walletAddress , msgValue} = req.body;
    // const sender = req.user.walletAddress;
    const incomeLogs = [];
     if (!targetLevel || !targetPackage || !walletAddress || !msgValue) {
      return res.status(400).json({ status: "failed", message: "Missing required fields" });
    }
    const user = await User.findOne({ walletAddress: walletAddress });
    console.log('user :>> ', user);
    if (!user || user.userId < 1000) {
      return res.status(400).json({ status: "failed", message: "User not registered" });
    }

    let isLevelUpgrade = targetLevel > 0;
    let isPackageUpgrade = targetPackage != PackageEnum[0];
    let placementAddr = user.placementUpline;
    let price= 0;

    if ((isLevelUpgrade && isPackageUpgrade) || (!isLevelUpgrade && !isPackageUpgrade)) {
      return res.status(400).json({ message: "Choose level OR package upgrade" });
    }

    const now = new Date();
    let haslower = user.package === "NONE" || user.level <= 3;
    let isActive = haslower ? (now - user.upgradeDeadline <= 180 * 24 * 60 * 60 * 1000) : true;
    if (!isActive) return res.status(400).json({ message: "User inactive for more than 180 days" });
    let distributedReturn;

    if (isLevelUpgrade) {
      if (targetLevel < 2 || targetLevel > LEVEL_COUNT) {
        return res.status(400).json({ message: "invalid level" });
      }
      if (targetLevel != user.level + 1) {
        return res.status(400).json({ message: "must upgrade sequentially" });
      }
      console.log('user.package :>> ', user.package);

      if ( (targetLevel == 4 && user.package != PackageEnum[1]) || (targetLevel == 5 && user.package != PackageEnum[2]) || (targetLevel == 6 && user.package != PackageEnum[3]) || (targetLevel == 7 && user.package != PackageEnum[4]) || (targetLevel == 8 && user.package != PackageEnum[5])) { 
        return res.status(400).json({ message: "Upgrade package first" });
      }
      placementAddr = await getPlacementAncestor(walletAddress, targetLevel);
      console.log('placementAddr :>> ', placementAddr);

      price = await usd8ToSun(levelPrice[targetLevel]);
      console.log('msgValue :>> ', msgValue);
      console.log('price :>> ', price);

      if (Number(price) != Number(msgValue) ) {
        return res.status(400).json({ status: "failed", message: "fee mismatch" });
      }
      user.level = targetLevel;
      user.upgradeDeadline = now;
      // emit UpgradedLevel(sender, targetLevel);
      await user.save();
    } else {
        const currentPackageIndex = ReversePackageEnum[user.package];
        const targetPackageIndex = ReversePackageEnum[targetPackage];
        console.log('currentPackageIndex :>> ', currentPackageIndex);
        console.log('targetPackageIndex :>> ', targetPackageIndex);

        if (targetPackageIndex !== currentPackageIndex + 1) {
          return res.status(400).json({ message: "sequential package upgrade required" });
        }
        if ( targetPackageIndex >= 1 && targetPackageIndex <= 5 && user.level < ( targetPackageIndex + 2) ) {
          return res.status(400).json({ message: "Reach required level to upgrade package" });
        }
        price = await usd8ToSun(packagePrice[targetPackage]);
        console.log('price :>> ', price);
        console.log('Number(msgValue) :>> ', Number(msgValue));

        if (Number(msgValue) != price) {
          return res.status(400).json({ message: "fee mismatch" });
        }
        // const upline = packagePlacements[targetPackage][packagePlacementIndex[targetPackage]] || null;
        const PackagePlacementData= await PackagePlacement.findOne({ package: targetPackage})
        const upline = PackagePlacementData.placements[PackagePlacementData.index];
        console.log('upline :>> ', upline);

        await PackageRelation.findOneAndUpdate({ userAddress: walletAddress, package: targetPackage },{ $set: { upline: upline } },{ upsert: true, new: true });
        await PackageRelation.findOneAndUpdate({ userAddress: upline, package: targetPackage },{ $addToSet: { downlines: walletAddress } },{ upsert: true });
        const relationDoc = await PackageRelation.findOne({userAddress: upline,package: targetPackage});
        console.log('relationDoc :>> ', relationDoc);
        if (relationDoc && relationDoc.downlines.length === 15) {
          await PackagePlacement.findOneAndUpdate({ package: targetPackage },{ $inc: { index: 1 } } );
        }
        await PackagePlacement.findOneAndUpdate( { package: targetPackage }, { $push: { placements: walletAddress } },{ upsert: true, new: true });
        console.log('aagya m yaha p:>> ');

        if (targetPackage === "BRONZE") {
          const senderUser = await User.findOne({ walletAddress: walletAddress });
          if (!senderUser || !senderUser.sponsor) {
            throw new Error("Sponsor not found for sender");
          }
          const sponsorAddr = senderUser.sponsor;
          const sponsorUser = await User.findOneAndUpdate(
            { walletAddress: sponsorAddr },
            { $addToSet: { bronzeReferrals: walletAddress } }, 
            { new: true }
          );
          if ( sponsorUser.bronzeReferrals.length >= 2 && !sponsorUser.isEligibleCommunity) {
            sponsorUser.isEligibleCommunity = true;
            await sponsorUser.save();
          }
        }

        user.package = targetPackage;
        user.upgradeDeadline = now;
        // emit UpgradedPackage(sender, targetPackage);
        distributedReturn = await distributeGlobalMatrix(walletAddress, targetPackage, price); 
        incomeLogs.push(...distributedReturn);     
        await user.save();
      }

      const sponsor = user.sponsor;
      const sponsorUser = await User.findOne({ walletAddress: sponsor });
      const sponsorPayout = (Number(price) * PERCENTAGES.SPONSOR) / 100;
      if (isLevelUpgrade || isPackageUpgrade) {
        const shouldCheckInactivity = ( sponsorUser.package === "NONE" || sponsorUser.level === 1 ||  sponsorUser.level === 2 || sponsorUser.level === 3 );
        const SECONDS_PER_DAY = 24 * 60 * 60;
        const timeNow = Math.floor(Date.now() / 1000);               // now in seconds
        const lastUpdated = Math.floor(new Date(user.upgradeDeadline).getTime() / 1000);
        const active = shouldCheckInactivity ? (timeNow - lastUpdated <= INACTIVITY_THRESHOLD_DAYS * SECONDS_PER_DAY) : true;
        if (active && sponsor && sponsor != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" ) {
          if (isLevelUpgrade) {
            sponsorUser.income.sponsor += Number(sponsorPayout);
            sponsorUser.income.total +=Number(sponsorPayout);
            await sponsorUser.save();
            incomeLogs.push(await recordReferralIncome(walletAddress, sponsor, sponsorPayout, PaymentKind[1]));
          }else if(isPackageUpgrade){
            sponsorUser.income.globalReferral +=Number(sponsorPayout);
            sponsorUser.income.total +=Number(sponsorPayout);
            await sponsorUser.save();
            incomeLogs.push(await recordReferralIncome(walletAddress, sponsor, sponsorPayout, PaymentKind[4]));
          }
        } else {
          incomeLogs.push(await recordReferralIncome(walletAddress, feeSink, sponsorPayout, isPackageUpgrade ? PaymentKind[4] : PaymentKind[1]));
        }
      }
      const placementData = await User.findOne({walletAddress: placementAddr})
      let active = false;
      if (placementData) {
        const shouldCheckInactivity = ( placementData.package == "NONE" || placementData.level === 1 ||  placementData.level === 2 || placementData.level === 3 );
        const SECONDS_PER_DAY = 24 * 60 * 60;
        const timeNow = Math.floor(Date.now() / 1000);               // now in seconds
        const lastUpdated = Math.floor(new Date(user.upgradeDeadline).getTime() / 1000);
        active = shouldCheckInactivity ? (timeNow - lastUpdated <= INACTIVITY_THRESHOLD_DAYS * SECONDS_PER_DAY) : true;
      } 

      if ((isLevelUpgrade && (targetLevel == 2 || targetLevel == 3)) ) {
        const l23uplinePayout = (Number(price) * PERCENTAGES.L23_UPLINE) / 100;
        if ( placementAddr && placementAddr != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" && placementData.level >= targetLevel && active) {
          placementData.income.placement += Number(l23uplinePayout);
          placementData.income.total += Number(l23uplinePayout);
          await placementData.save();
          incomeLogs.push(await recordReferralIncome(walletAddress, placementAddr, l23uplinePayout, PaymentKind[2]));
        } else {
          incomeLogs.push(await recordReferralIncome(walletAddress, feeSink, l23uplinePayout, PaymentKind[2]));
        }
      }else if ((isLevelUpgrade && (targetLevel != 2 || targetLevel != 3))){
        const uplinePayout = (Number(price) * PERCENTAGES.UPLINE) / 100;
        if ( placementAddr && placementAddr != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" && placementData.level >= targetLevel && active ) {
            placementData.income.placement += Number(uplinePayout);
            placementData.income.total   += Number(uplinePayout);
            await placementData.save();
            incomeLogs.push(await recordReferralIncome(walletAddress, placementAddr, uplinePayout, PaymentKind[2]));
        } else {
          incomeLogs.push(await recordReferralIncome(walletAddress, feeSink , uplinePayout, PaymentKind[2]));
        }
        const communityLogs = await distributeCommunity(walletAddress, price);
        incomeLogs.push(...communityLogs);
      }
      incomeLogs.push(await recordReferralIncome(walletAddress, feeSink , (price * PERCENTAGES.ADMIN) / 100, PaymentKind[6]));


    return res.status(200).json({
      status: "success",
      data: {user, incomeLogs }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Upgrade failed" });
  }
};
exports.previewUpgrade = async (req, res) => {
  try {
    const { targetLevel, targetPackage , walletAddress , msgValue} = req.body;
    // const sender = req.user.walletAddress;
    const incomeLogs = [];
     if (!targetLevel || !targetPackage || !walletAddress || !msgValue) {
      return res.status(400).json({ status: "failed", message: "Missing required fields" });
    }
    const user = await User.findOne({ walletAddress: walletAddress });
    console.log('user :>> ', user);
    if (!user || user.userId < 1000) {
      return res.status(400).json({ status: "failed", message: "User not registered" });
    }

    let isLevelUpgrade = targetLevel > 0;
    let isPackageUpgrade = targetPackage != PackageEnum[0];
    let placementAddr = user.placementUpline;
    let price= 0;

    if ((isLevelUpgrade && isPackageUpgrade) || (!isLevelUpgrade && !isPackageUpgrade)) {
      return res.status(400).json({ message: "Choose level OR package upgrade" });
    }

    const now = new Date();
    let haslower = user.package === "NONE" || user.level <= 3;
    let isActive = haslower ? (now - user.upgradeDeadline <= 180 * 24 * 60 * 60 * 1000) : true;
    if (!isActive) return res.status(400).json({ message: "User inactive for more than 180 days" });
    let distributedReturn;

    if (isLevelUpgrade) {
      if (targetLevel < 2 || targetLevel > LEVEL_COUNT) {
        return res.status(400).json({ message: "invalid level" });
      }
      if (targetLevel != user.level + 1) {
        return res.status(400).json({ message: "must upgrade sequentially" });
      }
      console.log('user.package :>> ', user.package);

      if ( (targetLevel == 4 && user.package != PackageEnum[1]) || (targetLevel == 5 && user.package != PackageEnum[2]) || (targetLevel == 6 && user.package != PackageEnum[3]) || (targetLevel == 7 && user.package != PackageEnum[4]) || (targetLevel == 8 && user.package != PackageEnum[5])) { 
        return res.status(400).json({ message: "Upgrade package first" });
      }
      placementAddr = await getPlacementAncestor(walletAddress, targetLevel);
      console.log('placementAddr :>> ', placementAddr);

      price = await usd8ToSun(levelPrice[targetLevel]);
      console.log('msgValue :>> ', msgValue);
      console.log('price :>> ', price);

      if (Number(price) != Number(msgValue) ) {
        return res.status(400).json({ status: "failed", message: "fee mismatch" });
      }
      user.level = targetLevel;
      user.upgradeDeadline = now;
      // emit UpgradedLevel(sender, targetLevel);
      // await user.save();
    } else {
        const currentPackageIndex = ReversePackageEnum[user.package];
        const targetPackageIndex = ReversePackageEnum[targetPackage];
        console.log('currentPackageIndex :>> ', currentPackageIndex);
        console.log('targetPackageIndex :>> ', targetPackageIndex);

        if (targetPackageIndex !== currentPackageIndex + 1) {
          return res.status(400).json({ message: "sequential package upgrade required" });
        }
        if ( targetPackageIndex >= 1 && targetPackageIndex <= 5 && user.level < ( targetPackageIndex + 2) ) {
          return res.status(400).json({ message: "Reach required level to upgrade package" });
        }
        price = await usd8ToSun(packagePrice[targetPackage]);
        console.log('price :>> ', price);
        console.log('Number(msgValue) :>> ', Number(msgValue));

        if (Number(msgValue) != price) {
          return res.status(400).json({ message: "fee mismatch" });
        }
        // const upline = packagePlacements[targetPackage][packagePlacementIndex[targetPackage]] || null;
        const PackagePlacementData= await PackagePlacement.findOne({ package: targetPackage})
        const upline = PackagePlacementData.placements[PackagePlacementData.index];
        console.log('upline :>> ', upline);

        // await PackageRelation.findOneAndUpdate({ userAddress: walletAddress, package: targetPackage },{ $set: { upline: upline } },{ upsert: true, new: true });
        // await PackageRelation.findOneAndUpdate({ userAddress: upline, package: targetPackage },{ $addToSet: { downlines: walletAddress } },{ upsert: true });
        const relationDoc = await PackageRelation.findOne({userAddress: upline,package: targetPackage});
        console.log('relationDoc :>> ', relationDoc);
        if (relationDoc && relationDoc.downlines.length === 15) {
          // await PackagePlacement.findOneAndUpdate({ package: targetPackage },{ $inc: { index: 1 } } );
        }
        // await PackagePlacement.findOneAndUpdate( { package: targetPackage }, { $push: { placements: walletAddress } },{ upsert: true, new: true });
        console.log('aagya m yaha p:>> ');

        if (targetPackage === "BRONZE") {
          const senderUser = await User.findOne({ walletAddress: walletAddress });
          if (!senderUser || !senderUser.sponsor) {
            throw new Error("Sponsor not found for sender");
          }
          const sponsorAddr = senderUser.sponsor;
          // const sponsorUser = await User.findOneAndUpdate(
          //   { walletAddress: sponsorAddr },
          //   { $addToSet: { bronzeReferrals: walletAddress } }, 
          //   { new: true }
          // );
          // if ( sponsorUser.bronzeReferrals.length >= 2 && !sponsorUser.isEligibleCommunity) {
          //   sponsorUser.isEligibleCommunity = true;
            // await sponsorUser.save();
          // }
        }

        user.package = targetPackage;
        user.upgradeDeadline = now;
        // emit UpgradedPackage(sender, targetPackage);
        distributedReturn = await previewDistributeGlobalMatrix(walletAddress, targetPackage, price , upline); 
        incomeLogs.push(...distributedReturn);     
        // await user.save();
      }

      const sponsor = user.sponsor;
      const sponsorUser = await User.findOne({ walletAddress: sponsor });
      const sponsorPayout = (Number(price) * PERCENTAGES.SPONSOR) / 100;
      if (isLevelUpgrade || isPackageUpgrade) {
        const shouldCheckInactivity = ( sponsorUser.package === "NONE" || sponsorUser.level === 1 ||  sponsorUser.level === 2 || sponsorUser.level === 3 );
        const SECONDS_PER_DAY = 24 * 60 * 60;
        const timeNow = Math.floor(Date.now() / 1000);               // now in seconds
        const lastUpdated = Math.floor(new Date(user.upgradeDeadline).getTime() / 1000);
        const active = shouldCheckInactivity ? (timeNow - lastUpdated <= INACTIVITY_THRESHOLD_DAYS * SECONDS_PER_DAY) : true;
        if (active && sponsor && sponsor != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" ) {
          if (isLevelUpgrade) {
            // sponsorUser.income.sponsor += Number(sponsorPayout);
            // sponsorUser.income.total +=Number(sponsorPayout);
            // await sponsorUser.save();
            // incomeLogs.push(await recordReferralIncome(walletAddress, sponsor, sponsorPayout, PaymentKind[1]));
            incomeLogs.push({
              from: walletAddress,
              recipient:sponsor,
              amount: sponsorPayout.toString(),
              paymentKind: PaymentKind[1]
            });

          }else if(isPackageUpgrade){
            // sponsorUser.income.globalReferral +=Number(sponsorPayout);
            // sponsorUser.income.total +=Number(sponsorPayout);
            // await sponsorUser.save();
            // incomeLogs.push(await recordReferralIncome(walletAddress, sponsor, sponsorPayout, PaymentKind[4]));
            incomeLogs.push({
              from: walletAddress,
              recipient:sponsor,
              amount: sponsorPayout.toString(),
              paymentKind: PaymentKind[4]
            });
          }
        } else {
          // incomeLogs.push(await recordReferralIncome(walletAddress, feeSink, sponsorPayout, isPackageUpgrade ? PaymentKind[4] : PaymentKind[1]));
          incomeLogs.push({
              from: walletAddress,
              recipient:feeSink,
              amount: sponsorPayout.toString(),
              paymentKind: isPackageUpgrade ? PaymentKind[4] : PaymentKind[1]
            });
        }
      }
      const placementData = await User.findOne({walletAddress: placementAddr})
      let active = false;
      if (placementData) {
        const shouldCheckInactivity = ( placementData.package == "NONE" || placementData.level === 1 ||  placementData.level === 2 || placementData.level === 3 );
        const SECONDS_PER_DAY = 24 * 60 * 60;
        const timeNow = Math.floor(Date.now() / 1000);               // now in seconds
        const lastUpdated = Math.floor(new Date(user.upgradeDeadline).getTime() / 1000);
        active = shouldCheckInactivity ? (timeNow - lastUpdated <= INACTIVITY_THRESHOLD_DAYS * SECONDS_PER_DAY) : true;
      } 

      if ((isLevelUpgrade && (targetLevel == 2 || targetLevel == 3)) ) {
        const l23uplinePayout = (Number(price) * PERCENTAGES.L23_UPLINE) / 100;
        if ( placementAddr && placementAddr != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" && placementData.level >= targetLevel && active) {
          // placementData.income.placement += Number(l23uplinePayout);
          // placementData.income.total += Number(l23uplinePayout);
          // await placementData.save();
          // incomeLogs.push(await recordReferralIncome(walletAddress, placementAddr, l23uplinePayout, PaymentKind[2]));
          incomeLogs.push({
              from: walletAddress,
              recipient:placementAddr,
              amount: l23uplinePayout.toString(),
              paymentKind: PaymentKind[2]
            });
        } else {
          // incomeLogs.push(await recordReferralIncome(walletAddress, feeSink, l23uplinePayout, PaymentKind[2]));
          incomeLogs.push({
            from: walletAddress,
            recipient:feeSink,
            amount: l23uplinePayout.toString(),
            paymentKind: PaymentKind[2]
          });
        }
      }else if ((isLevelUpgrade && (targetLevel != 2 || targetLevel != 3))){
        const uplinePayout = (Number(price) * PERCENTAGES.UPLINE) / 100;
        if ( placementAddr && placementAddr != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" && placementData.level >= targetLevel && active ) {
            // placementData.income.placement += Number(uplinePayout);
            // placementData.income.total   += Number(uplinePayout);
            // await placementData.save();
            // incomeLogs.push(await recordReferralIncome(walletAddress, placementAddr, uplinePayout, PaymentKind[2]));
            incomeLogs.push({
              from: walletAddress,
              recipient:placementAddr,
              amount: uplinePayout.toString(),
              paymentKind: PaymentKind[2]
            });
        } else {
          // incomeLogs.push(await recordReferralIncome(walletAddress, feeSink , uplinePayout, PaymentKind[2]));
          incomeLogs.push({
            from: walletAddress,
            recipient:feeSink,
            amount: uplinePayout.toString(),
            paymentKind: PaymentKind[2]
          });
        }
        const communityLogs = await previewDistributeCommunity(walletAddress, price);
        incomeLogs.push(...communityLogs);
      }
      // incomeLogs.push(await recordReferralIncome(walletAddress, feeSink , (price * PERCENTAGES.ADMIN) / 100, PaymentKind[6]));
      incomeLogs.push({
        from: walletAddress,
        recipient:feeSink,
        amount: ((price * PERCENTAGES.ADMIN) / 100).toString(),
        paymentKind: PaymentKind[6]
      });

    return res.status(200).json({
      status: "success",
      data: {user, incomeLogs }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Upgrade failed" });
  }
};

exports.getLevelPriceInSun = async (req, res) => {
  try {
    const { lvl } = req.query;
    if (!lvl) {
      return res.status(400).json({ status: "failed", message: "Missing required fields" });
    }
    let feeSun =await usd8ToSun(levelPrice[lvl]);
    return res.status(200).json({
      status: "success",
      message: "price fetch successfully",
      data: feeSun 
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.levelPrice = async (req, res) => {
  try {
    const { lvl } = req.query;
    if (!lvl) {
      return res.status(400).json({ status: "failed", message: "Missing required fields" });
    }
    let feeSun =levelPrice[lvl];
    return res.status(200).json({
      status: "success",
      message: "price fetch successfully",
      data: feeSun 
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.packagePrice = async (req, res) => {
  try {
    const { package } = req.query;
    if (!package) {
      return res.status(400).json({ status: "failed", message: "Missing required fields" });
    }
    let feeSun =packagePrice[package];
    return res.status(200).json({
      status: "success",
      message: "price fetch successfully",
      data: feeSun 
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getPackagePriceInSun = async (req, res) => {
  try {
    const { pkg } = req.query;

    if (pkg === undefined || pkg === null ) {
      return res.status(400).json({ status: "failed", message: "Missing or invalid package index" });
    }
    if (!packagePrice[pkg]) {
      return res.status(400).json({ status: "failed", message: "Invalid package" });
    }

    const feeSun = await usd8ToSun(packagePrice[pkg]);

    return res.status(200).json({
      status: "success",
      message: "Package price fetched successfully",
      data: feeSun,
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getPlacementUpline = async (req, res) => {
  try {
    const { sponsorAddr } = req.query;

    if (!sponsorAddr) {
      return res.status(400).json({ status: "failed", message: "Missing required fields: sponsorAddr" });
    }

    const upline = await findPlacementUpline(sponsorAddr);

    return res.status(200).json({
      status: "success",
      message: "Placement upline found successfully",
      data: upline
    });

  } catch (err) {
    console.error("Error in getPlacementUpline:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getChildren = async (req, res) => {
  try {
    const { walletAddress } = req.query;

    if (!walletAddress) {
      return res.status(400).json({ status: "failed", message: "Missing walletAddress" });
    }

    const user = await User.findOne({ walletAddress });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }

    return res.status(200).json({
      status: "success",
      message: "Children fetched successfully",
      data: user.children || []
    });

  } catch (err) {
    console.error("Error in getChildren:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getReferrals = async (req, res) => {
  try {
    const { walletAddress } = req.query;

    if (!walletAddress) {
      return res.status(400).json({ status: "failed", message: "Missing walletAddress" });
    }

    const user = await User.findOne({ walletAddress });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }

    return res.status(200).json({
      status: "success",
      message: "Referrals fetched successfully",
      data: user.referral || []
    });

  } catch (err) {
    console.error("Error in getReferrals:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getBronzeReferrals = async (req, res) => {
  try {
    const { walletAddress } = req.query;

    if (!walletAddress) {
      return res.status(400).json({ status: "failed", message: "Missing walletAddress" });
    }

    const user = await User.findOne({ walletAddress });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }

    return res.status(200).json({
      status: "success",
      message: "Bronze referrals fetched successfully",
      data: user.bronzeReferrals || []
    });

  } catch (err) {
    console.error("Error in getBronzeReferrals:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getDownlinesByPackage = async (req, res) => {
  try {
    const { walletAddress, pkg } = req.query;

    if (!walletAddress || !pkg) {
      return res.status(400).json({
        status: "failed",
        message: "Missing required fields: walletAddress or pkg",
      });
    }

    const relation = await PackageRelation.findOne({
      userAddress: walletAddress,
      package: pkg.toUpperCase(),
    });

    if (!relation) {
      return res.status(200).json({
        status: "success",
        message: "No relation found for given user and package",
        data: [],
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Downlines fetched successfully",
      data: relation.downlines,
    });

  } catch (err) {
    console.error("Error in getDownlinesByPackage:", err.message);
    return res.status(500).json({
      status: "failed",
      message: err.message,
    });
  }
};

exports.getUser = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }

    return res.status(200).json({
      status: "success",
      message: "User fetched successfully",
      data: user
    });

  } catch (err) {
    console.error("Error in getUser:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getUserStats = async (req, res) => {
  try {
    // 🔹 Filter: admin (userId = 1000) aur package = "NONE" waale users ko hatao
    const agg = await User.aggregate([
      {
        $match: {
          userId: { $ne: 1000 },
        }
      },
      {
        $facet: {
          total: [{ $count: "totalUsers" }],
          byPackage: [
            {
              $group: {
                _id: "$package",
                count: { $sum: 1 }
              }
            }
          ],
          byLevel: [
            {
              $group: {
                _id: "$level",
                count: { $sum: 1 }
              }
            }
          ]
        }
      }
    ]);

    const data = agg[0] || {};

    // total users = sirf wo users jinka package != NONE & userId != 1000
    const total = (data.total && data.total[0] && data.total[0].totalUsers)
      ? data.total[0].totalUsers
      : 0;

    // -----------------------------------
    // 1) Normal per-package counts (raw)
    // -----------------------------------
    const rawPackageCounts = PACKAGE_ENUM.reduce((acc, pkg) => {
      acc[pkg] = 0;
      return acc;
    }, {});

    if (Array.isArray(data.byPackage)) {
      data.byPackage.forEach(p => {
        const key = p._id || "NONE";
        if (rawPackageCounts[key] !== undefined) {
          rawPackageCounts[key] = p.count;
        }
      });
    }

    // -----------------------------------
    // 2) Cumulative package counts
    // BRONZE = BRONZE + SILVER + GOLD + ...
    // SILVER = SILVER + GOLD + ...
    // NONE = 0 (kahi count nahi hoga)
    // -----------------------------------
    const packageCounts = { ...rawPackageCounts };
    let runningSum = 0;

    // right-to-left cumulative (skip "NONE")
    for (let i = PACKAGE_ENUM.length - 1; i >= 0; i--) {
      const pkg = PACKAGE_ENUM[i];

      if (pkg === "NONE") {
        // NONE ko kahi count nahi karna → 0 hi rahe
        packageCounts[pkg] = 0;
        continue;
      }

      runningSum += rawPackageCounts[pkg];
      packageCounts[pkg] = runningSum;
    }

    // -----------------------------------
    // Level counts (sirf filtered users ke)
    // -----------------------------------
    const levelCounts = LEVELS.reduce((acc, lvl) => {
      acc[lvl] = 0;
      return acc;
    }, {});

    if (Array.isArray(data.byLevel)) {
      data.byLevel.forEach(l => {
        const key = Number(l._id);
        if (!Number.isNaN(key) && levelCounts[key] !== undefined) {
          levelCounts[key] = l.count;
        }
      });
    }

    return res.status(200).json({
      status: "success",
      message: "User stats fetched successfully",
      data: {
        totalUsers: total,      // sirf valid (paid) users, NONE + admin exclude
        packageCounts,          // cumulative counts, NONE always 0
        levelCounts             // sirf filtered users ke levels
      }
    });

  } catch (err) {
    console.error("Error in getUserStats:", err);
    return res
      .status(500)
      .json({ status: "failed", message: err.message || "Server Error" });
  }
};

exports.getUserByWallet = async (req, res) => {
  try {
    const { walletAddress } = req.query;

    if (!walletAddress) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ walletAddress });

    return res.status(200).json({
      status: "success",
      message: "User fetched successfully",
      data: user || []
    });

  } catch (err) {
    console.error("Error in getUserByWallet:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getPriceFromOracle = async (req, res) => {
  try {
    const priceInfo = await getTRXPrice();
    return res.status(200).json({
      status: "success",
      message: "TRX price fetched successfully",
      data: priceInfo
    });
  } catch (err) {
    console.error("Error in getPriceFromOracle:", err.message);
    return res.status(500).json({
      status: "failed",
      message: err.message
    });
  }
};

exports.gettotalUserCount = async (req, res) => {
  try {
    const count = await User.countDocuments();

    if (!count) {
      return res.status(404).json({ status: "failed", message: "Users not found" });
    }

    return res.status(200).json({
      status: "success",
      message: "Users count fetched successfully",
      data: { totalUsers: count }
    });

  } catch (err) {
    console.error("Error in gettotalUserCount:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};


exports.getAdminTransaction = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress }).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getAdminTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getReferralTransaction = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress ,paymentKind: "REFERRAL"}).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getReferralTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getSponsorTransaction = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress ,paymentKind: "SPONSOR"}).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getSponsorTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getPlacementTransaction = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress ,paymentKind: "PLACEMENT"}).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getPlacementTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getCommunityTransaction = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress ,paymentKind: "COMMUNITY"}).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getCommunityTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getGlobalReferralTransaction= async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress ,paymentKind: "GLOBAL REFERRAL"}).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getGlobalReferralTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};

exports.getGlobalIncomeTransaction = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ status: "failed", message: "Missing userId" });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    const transactionData = await Transaction.find({ recipient: user.walletAddress ,paymentKind: "GLOBAL INCOME"}).sort({ timestamp: -1 }); // 🔁 Sort by timestamp descending

    return res.status(200).json({
      status: "success",
      message: "Transactions fetched successfully",
      data: transactionData
    });

  } catch (err) {
    console.error("Error in getGlobalIncomeTransaction:", err.message);
    return res.status(500).json({ status: "failed", message: err.message });
  }
};



exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(401).json({ message: "Invalid credentials" });

    if (!user.isActive)
      return res
        .status(403)
        .json({ status: "failed", message: "your account is deactivated" });
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({ status: "success", message: "Login successful", token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login failed" });
  }
};

exports.getUserbyToken = async (req, res) => {
  try {
    const userData1 = await User.findById(req.user.userId);
    // const walletDataRaw = await walletModel.findOne({ userId: userData1._id });
    // if (!walletDataRaw) return res.status(404).json({ message: "Wallet not found" });
    // // Convert to plain JS object and remove sensitive fields
    // const walletData = walletDataRaw.toObject();
    // delete walletData.encryptedSymmetricKey;
    // delete walletData.encryptedPrivateKey;
    // delete walletData.salt;

    const userData = userData1.toObject();
    userData.referralLink = `https://tranquil-beijinho-964ab9.netlify.app/register?sponsor=${userData.userId}`;
    let upgradeMessage;
    if (userData.level) {
      upgradeMessage = `upgrade to level ${Number(userData.level + 1)}`;
      if (userData.level === 3 && userData.package != "bronze") {
        upgradeMessage = `upgrade to bronze`;
      }
      if (userData.level === 4 && userData.package != "silver") {
        upgradeMessage = `upgrade to silver`;
      }
      if (userData.level === 5 && userData.package != "gold") {
        upgradeMessage = `upgrade to gold`;
      }
      if (userData.level === 6 && userData.package != "pltinum") {
        upgradeMessage = `upgrade to platinum`;
      }
      if (userData.level === 7 && userData.package != "diamond") {
        upgradeMessage = `upgrade to diamond`;
      }
      if (userData.level === 8 && userData.package != "blue diamond") {
        upgradeMessage = `upgrade to blue diamond`;
      }
    }
    if (!userData) {
      return res.status(404).json({
        status: "failed",
        message: "user not found",
      });
    }
    userData.wallet = walletData;
    res.json({ status: "success", userData, upgradeMessage });
  } catch (err) {
    res.status(500).json({ status: "failed", message: err.message || err });
  }
};

// exports.upgradeUser = async (req, res) => {
//   try {
//     const upgradeToLevel = req.query.level;
//     const user = await User.findById(req.user.userId);
//     if (user.level === 8 && upgradeToLevel === "9")
//       return res
//         .status(400)
//         .json({ status: "failed", message: "You are at highest level" });

//     if (user.package === "blue diamond" && upgradeToLevel === "blue diamond")
//       return res
//         .status(400)
//         .json({ status: "failed", message: "You are at highest matrix" });
//     const pack = {
//       bronze: 1,
//       silver: 2,
//       gold: 3,
//       platinum: 4,
//       diamond: 5,
//       "blue diamond": 6,
//     };

//     let price;
//     if (upgradeToLevel === "2") price = 10;
//     if (upgradeToLevel === "3") price = 20;
//     if (upgradeToLevel === "bronze") price = 40;
//     if (upgradeToLevel === "4") price = 60;
//     if (upgradeToLevel === "silver") price = 100;
//     if (upgradeToLevel === "5") price = 200;
//     if (upgradeToLevel === "gold") price = 200;
//     if (upgradeToLevel === "6") price = 500;
//     if (upgradeToLevel === "platinum") price = 500;
//     if (upgradeToLevel === "7") price = 2000;
//     if (upgradeToLevel === "diamond") price = 1000;
//     if (upgradeToLevel === "8") price = 4000;
//     if (upgradeToLevel === "blue diamond") price = 2000;

//     if (upgradeToLevel === "bronze" && user.level != 3) {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear level 3",
//       });
//     }
//     if (upgradeToLevel === "silver" && user.level != 4) {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear level 4",
//       });
//     }
//     if (upgradeToLevel === "gold" && user.level != 5) {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear level 5",
//       });
//     }
//     if (upgradeToLevel === "platinum" && user.level != 6) {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear level 6",
//       });
//     }
//     if (upgradeToLevel === "diamond" && user.level != 7) {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear level 7",
//       });
//     }
//     if (upgradeToLevel === "blue diamond" && user.level != 8) {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear level 8",
//       });
//     }

//     if (upgradeToLevel === "4" && user.package != "bronze") {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear bronze level",
//       });
//     }
//     if (upgradeToLevel === "5" && user.package != "silver") {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear silver level",
//       });
//     }
//     if (upgradeToLevel === "6" && user.package != "gold") {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear gold level",
//       });
//     }
//     if (upgradeToLevel === "7" && user.package != "platinum") {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear platinum level",
//       });
//     }
//     if (upgradeToLevel === "8" && user.package != "diamond") {
//       return res.status(400).json({
//         status: "failed",
//         message: "you should clear diamond level",
//       });
//     }

//     let admin = await User.findById("683d51103d2d77b7b677a48d");
//     if (
//       upgradeToLevel !== "bronze" &&
//       upgradeToLevel !== "silver" &&
//       upgradeToLevel !== "gold" &&
//       upgradeToLevel !== "platinum" &&
//       upgradeToLevel !== "diamond" &&
//       upgradeToLevel !== "blue diamond"
//     ) {
//       if (user.level >= Number(upgradeToLevel))
//         return res.status(400).json({
//           status: "failed",
//           message: "you have already clreaed this level",
//         });
//       user.level = Number(upgradeToLevel);
//     } else {
//       if (user.package === upgradeToLevel)
//         return res.status(400).json({
//           status: "failed",
//           message:
//             "you have already cleared this package clear next level to unlock next package",
//         });
//       user.package = upgradeToLevel;
//     }
//     user.income.totalIncome -= price;
//     let sponsor = await User.findOne({ userId: user.sponsorId });
//     if (sponsor) {
//       sponsor.income.sponsorIncome += Number(price * 0.48);
//       sponsor.income.totalIncome += Number(price * 0.48);
//       if (upgradeToLevel === "bronze") {
//         sponsor.bronzeReferrals.push(user.userId);
//         await sponsor.save();
//       }
//       if (
//         sponsor.bronzeReferrals.length >= 2 &&
//         sponsor.isEligibleForCommunity === false
//       ) {
//         sponsor.isEligibleForCommunity = true;
//       }
//       await sponsor.save();
//     } else {
//       admin.adminIncome += Number(price * 0.48);
//     }
//     if (sponsor && sponsor.sponsorId) {
//       var uplineUser = await User.findOne({ userId: sponsor.sponsorId });
//     }
//     if (!uplineUser) {
//       if (Number(upgradeToLevel) === 2 || Number(upgradeToLevel) === 3) {
//         admin.adminIncome += Number(price * 0.48);
//       } else {
//         admin.adminIncome += Number(price * 0.24);
//       }
//     } else if (uplineUser && uplineUser.level === Number(upgradeToLevel)) {
//       if (Number(upgradeToLevel) === 2 || Number(upgradeToLevel) === 3) {
//         uplineUser.income.placementIncome += Number(price * 0.48);
//         uplineUser.income.totalIncome += Number(price * 0.48);
//       } else {
//         uplineUser.income.placementIncome += Number(price * 0.24);
//         uplineUser.income.totalIncome += Number(price * 0.24);
//       }
//       await uplineUser.save();
//     }

//     let calculate = 0;
//     let eligibleCount = 0;
//     let communityUser = user;
//     const sharePerUser = Number(price*0.24 / 8);

//     while (communityUser && eligibleCount < 8) {
//       if (communityUser.isEligibleForCommunity) {
//         communityUser.income.communityIncome += sharePerUser;
//         communityUser.income.totalIncome += sharePerUser;
//         await communityUser.save();

//         calculate += sharePerUser;
//         eligibleCount++;
//       }


//       if (communityUser.placementUpline) {
//         communityUser = await User.findOne({
//           userId: communityUser.placementUpline,
//         });
//       } else {
//         communityUser = null;
//       }
//     }

//     const remainingAmount = Number(price*0.24) - calculate;

//     if (remainingAmount > 0) {
//       if (admin) {
//         admin.adminIncome += remainingAmount;
//         admin.adminIncome += remainingAmount;
//         await admin.save();
//       }
//     }

//     admin.adminIncome += Number(price * 0.04);
//     await user.save();
//     await admin.save();
//     res.status(200).json({
//       status: "success",
//       user,
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: "Upgrade failed" });
//   }
// };

exports.deactivateUser = async (req, res) => {
  try {
    const userId = req.user.userId;

    await User.findByIdAndUpdate(userId, { isActive: false });

    res.json({ message: "User deactivated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Deactivation failed" });
  }
};

exports.getBinaryTree = async (req, res) => {
  try {
    const level1 = await User.findOne({ userId: req.params.id }).select(
      "children"
    );
    if (level1.children.length === 1) {
      return res.status(200).json({
        status: "success",
        message: "This user has only one children",
        level1,
      });
    }
    if (level1.children.length === 0) {
      return res.status(200).json({
        status: "failed",
        message: "This user has no children",
      });
    }
    const level11 = await User.findOne({ userId: level1.children[0] }).select(
      "children"
    );
    const level12 = await User.findOne({ userId: level1.children[1] }).select(
      "children"
    );
    const level111 = await User.findOne({ userId: level11.children[0] }).select(
      "children"
    );
    const level112 = await User.findOne({ userId: level11.children[1] }).select(
      "children"
    );
    const level121 = await User.findOne({ userId: level12.children[0] }).select(
      "children"
    );
    const level122 = await User.findOne({ userId: level12.children[1] }).select(
      "children"
    );
    res.status(200).json({
      status: "success",
      level1,
      level11,
      level12,
      level111,
      level112,
      level121,
      level122,
    });
  } catch (err) {
    res.status(500).json({ status: "failed", message: err.message || err });
  }
};


exports.createAdmin = async (req, res) => {
  try {
    // ✅ STEP 0: Ensure default admin exists
    const adminExists = await User.findOne({ userType: "admin" });
    if (!adminExists) {
      const defaultAdminId = await generateUniqueId();
      const adminPassword = await bcrypt.hash("Admin@123", 10); // secure this in env for prod
      
      const admin = new User({
        userId: defaultAdminId,
        userType: "admin",
        email: "admin@globalcalc.com",
        password: adminPassword,
        sponsorId: null,
        placementUpline: null,
        referrals: [],
        children: [],
        level: 10,
        isActive: true,
      });
      
      // const { address, privateKey } = generateTronWallet();
      // const { encryptedSymmetricKey, encryptedData, salt } = hybridEncrypt(
      //   accessTokenPublicKey,
      //   privateKey,
      //   (admin._id).toString()
      // );
      // await walletModel.create({
      //   userId: admin._id,
      //   address,
      //   encryptedSymmetricKey,
      //   encryptedPrivateKey: encryptedData,
      //   salt,
      // });


      await admin.save();
      console.log("✅ Default admin user created.");
        res.status(201).json({
        status:'success',
        message: "admin registered & placed in matrix",
        admin,
      });
    }
  } catch (err) {
    res.status(500).json({ status: "failed", message: err.message || err });
  }
};

exports.autoUpgrade = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ status: "failed", message: "User not found" });
    }
    
    res.status(200).json({ status: "success", message: "User upgraded successfully", user: upgradeResult.user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "failed", message: err.message || err });
  }
}
