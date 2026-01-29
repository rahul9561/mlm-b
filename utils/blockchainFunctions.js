const Counter = require("../models/counter");
const User = require("../models/user");
// const recordTransaction = require("./recordTransaction");
const { PaymentKind , feeSink , PERCENTAGES , INACTIVITY_THRESHOLD_DAYS} = require("../config/appConfig");
const PackageRelation = require("../models/PackageRelation");
const INACTIVITY_THRESHOLD_MS = INACTIVITY_THRESHOLD_DAYS * 24 * 60 * 60 * 1000;
const recordReferralIncome = require("./recordReferralIncome");

async function getNextUserId() {
  const counter = await Counter.findOneAndUpdate(
    { name: "userId" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }  // `upsert: true` creates the document if it doesn't exist
  );
  return counter.seq;
}

async function getPlacementAncestor(walletAddress, hops)  {
  let cursor = walletAddress;

  for (let i = 0; i < hops; i++) {
    const user = await User.findOne({ walletAddress: cursor });
    if (cursor == null) break;
    cursor = user.placementUpline;
  }
  return cursor;
};

async function distributeGlobalMatrix(sender, pkg, price){
  const pool = (price * PERCENTAGES.GLOBAL_MATRIX) / 100;
  const logs = []; // ✅ Array to collect income logs
  const uplineDoc = await PackageRelation.findOne({
    userAddress: sender,
    package: pkg
  });
  const uplineAddr = uplineDoc?.upline;
  const uplineUser = await User.findOne({ walletAddress: uplineAddr });
  const shouldCheckInactivity = uplineUser.package === "NONE" || uplineUser.level === 1 ||  uplineUser.level === 2 ||  uplineUser.level === 3;
  const now = Date.now();
  const updatedAt = new Date(uplineUser.upgradeDeadline).getTime();
  const isActive = shouldCheckInactivity  ? (now - updatedAt <= INACTIVITY_THRESHOLD_MS) : true;
  if (!uplineAddr ) {
    const incomeLog = await recordReferralIncome(sender, feeSink, pool, PaymentKind[5]);
    logs.push(incomeLog); // ✅ Push fallback income log
    return logs;
  }
  
  if (uplineAddr != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" && isActive) {
    uplineUser.income.globalIncome += Number(pool);
    uplineUser.income.total += Number(pool);
    await uplineUser.save();

    const incomeLog = await recordReferralIncome(sender, uplineAddr, pool, PaymentKind[5]);
    logs.push(incomeLog); // ✅ Push fallback income log
  } else {
    const incomeLog = await recordReferralIncome(sender, feeSink, pool, PaymentKind[5]);
    logs.push(incomeLog); // ✅ Push fallback income log
  }
  return logs;
};

async function previewDistributeGlobalMatrix(sender, pkg, price, upline){
  const pool = (price * PERCENTAGES.GLOBAL_MATRIX) / 100;
  const logs = []; // ✅ Array to collect income logs
  const uplineDoc = await PackageRelation.findOne({
    userAddress: sender,
    package: pkg
  });
  const uplineAddr = upline;
  const uplineUser = await User.findOne({ walletAddress: uplineAddr });
  const shouldCheckInactivity = uplineUser.package === "NONE" || uplineUser.level === 1 ||  uplineUser.level === 2 ||  uplineUser.level === 3;
  const now = Date.now();
  const updatedAt = new Date(uplineUser.upgradeDeadline).getTime();
  const isActive = shouldCheckInactivity  ? (now - updatedAt <= INACTIVITY_THRESHOLD_MS) : true;
  if (!uplineAddr ) {
    // const incomeLog = await recordReferralIncome(sender, feeSink, pool, PaymentKind[5]);
    logs.push({
      from: sender,
      recipient:feeSink,
      amount: pool.toString(),
      paymentKind: PaymentKind[5]
    }); // ✅ Push the log
    return logs;
  }
  
  if (uplineAddr != "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" && isActive) {
    // uplineUser.income.globalIncome += Number(pool);
    // uplineUser.income.total += Number(pool);
    // await uplineUser.save();

    // const incomeLog = await recordReferralIncome(sender, uplineAddr, pool, PaymentKind[5]);
    logs.push({
      from: sender,
      recipient:uplineAddr,
      amount: pool.toString(),
      paymentKind: PaymentKind[5]
    }); // ✅ Push fallback income log
  } else {
    // const incomeLog = await recordReferralIncome(sender, feeSink, pool, PaymentKind[5]);
    logs.push({
      from: sender,
      recipient:feeSink,
      amount: pool.toString(),
      paymentKind: PaymentKind[5]
    }); // ✅ Push fallback income log
  }
  return logs;
};

async function distributeCommunity(sender, amount) {
  const poolTotal = (amount * PERCENTAGES.POOL) / 100; // POOL_PERCENT = 10
  const perUser = poolTotal / 8;
  let paid = 0;
  let cursor = sender;
  const logs = []; // ✅ Collect logs here
  console.log('distributeCommunity :>> ');
  for (let i = 0; i < 8; i++) {
    const uplineUser = await User.findOne({ walletAddress: cursor });
    if (!uplineUser || !uplineUser.placementUpline || uplineUser.placementUpline == "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" ) break;
    cursor = uplineUser.placementUpline;

    const recipient = await User.findOne({ walletAddress: cursor });
    if ( recipient && recipient.package !== "NONE" && recipient.isEligibleCommunity ) {
      recipient.income.community += Number(perUser);
      recipient.income.total += Number(perUser);
      await recipient.save();
      const incomeLog = await recordReferralIncome(sender, cursor, perUser, PaymentKind[3]);
      logs.push(incomeLog); // ✅ Push the log
      paid += perUser;
    }
  }

  if (poolTotal > paid) {
    const remainderLog = await recordReferralIncome(sender, feeSink, poolTotal - paid, PaymentKind[3]);
    logs.push(remainderLog); // ✅ Push remainder log

  }
  return logs; // ✅ Return all logs
};

async function previewDistributeCommunity(sender, amount) {
  const poolTotal = (amount * PERCENTAGES.POOL) / 100; // POOL_PERCENT = 10
  const perUser = poolTotal / 8;
  let paid = 0;
  let cursor = sender;
  const logs = []; // ✅ Collect logs here
  for (let i = 0; i < 8; i++) {
    const uplineUser = await User.findOne({ walletAddress: cursor });
    if (!uplineUser || !uplineUser.placementUpline || uplineUser.placementUpline == "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" ) break;
    cursor = uplineUser.placementUpline;

    const recipient = await User.findOne({ walletAddress: cursor });
    if ( recipient && recipient.package !== "NONE" && recipient.isEligibleCommunity ) {
      // recipient.income.community += Number(perUser);
      // recipient.income.total += Number(perUser);
      // await recipient.save();
      // const incomeLog = await recordReferralIncome(sender, cursor, perUser, PaymentKind[3]);
      logs.push({
        from: sender,
        recipient:cursor,
        amount: perUser.toString(),
        paymentKind: PaymentKind[3]
      }); // ✅ Push the log
      paid += perUser;
    }
  }

  if (poolTotal > paid) {
    // const remainderLog = await recordReferralIncome(sender, feeSink, poolTotal - paid, PaymentKind[3]);
    logs.push({
      from: sender,
      recipient:feeSink,
      amount: (poolTotal - paid).toString(),
      paymentKind: PaymentKind[3]
    }); // ✅ Push the log
  }
  return logs; // ✅ Return all logs
};

module.exports = {
  getNextUserId,
  getPlacementAncestor,
  distributeGlobalMatrix,
  distributeCommunity,
  previewDistributeGlobalMatrix,
  previewDistributeCommunity
} 