const User = require('../models/user');
const Transaction = require('../models/transaction');
const { levelPrices, levelIncome, eligibility } = require('../constants/incomeConfig');

async function distributeLevelIncome(newUser) {
  let sponsorId = newUser.sponsorId;
  let placementId = newUser.placementId;
  console.log(sponsorId)

  for (let level = 1; level <= 8; level++) {
    const amount = levelPrices?.[level - 1];
    const shares = levelIncome?.[level];

    if (!amount || !shares) {
      console.log(`⚠️ Skipping level ${level} — missing config`);
      continue;
    }

    const sponsor = sponsorId ? await User.findById(sponsorId) : null;
    const placement = placementId ? await User.findById(placementId) : null;
    console.log(sponsor)
    if (sponsor) {
      sponsor.income = sponsor.income || {};
      sponsor.income.levelIncome = sponsor.income.levelIncome || 0;
      sponsor.income.totalIncome = sponsor.income.totalIncome || 0;
    }

    if (placement) {
      placement.income = placement.income || {};
      placement.income.placementIncome = placement.income.placementIncome || 0;
      placement.income.totalIncome = placement.income.totalIncome || 0;
    }

    // ✅ Level 1: 100% to sponsor
    if (level === 1 && sponsor?.isActive) {
      sponsor.income.levelIncome += amount;
      sponsor.income.totalIncome += amount;
      await sponsor.save();

      await Transaction.create({
        userId: sponsor._id,
        type: 'level',
        amount,
        sourceUser: newUser._id,
        level,
        description: `Level 1 income from ${newUser.username}`
      });

      await checkCommunityEligibility(sponsor._id);
    }

    // ✅ Levels 2–8
    if (level > 1) {
      // 48% sponsor share
      if (sponsor?.isActive) {
        const sponsorShare = amount * shares.sponsor;
        sponsor.income.levelIncome += sponsorShare;
        sponsor.income.totalIncome += sponsorShare;
        await sponsor.save();

        await Transaction.create({
          userId: sponsor._id,
          type: 'level',
          amount: sponsorShare,
          sourceUser: newUser._id,
          level,
          description: `Level ${level} income (sponsor share) from ${newUser.username}`
        });

        await checkCommunityEligibility(sponsor._id);
      }

      // 24% placement share
      if (placement?.isActive) {
        const placementShare = amount * shares.placement;
        placement.income.placementIncome += placementShare;
        placement.income.totalIncome += placementShare;
        await placement.save();

        await Transaction.create({
          userId: placement._id,
          type: 'placement',
          amount: placementShare,
          sourceUser: newUser._id,
          level,
          description: `Level ${level} placement income from ${newUser.username}`
        });

        await checkCommunityEligibility(placement._id);
      }

      // Log admin share
      const adminShare = amount * shares.admin;
      console.log(`🗂️ Admin gets ₹${adminShare.toFixed(2)} from level ${level}`);
    }

    // Move up chain
    sponsorId = sponsor?.sponsorId || null;
    placementId = placement?.placementId || null;

    if (!sponsorId && !placementId) {
      console.log("🔚 Chain ended");
      break;
    }
  }
}

async function checkCommunityEligibility(userId) {
  const user = await User.findById(userId).populate('referrals');
  if (!user) return;

  const directCount = user.referrals?.length || 0;
  const earnedEnough = user.income?.levelIncome >= eligibility.minEarning;

  if (directCount >= eligibility.directReferrals && earnedEnough && !user.isEligibleForCommunity) {
    user.isEligibleForCommunity = true;
    await user.save();
    console.log(`✅ ${user.username} is now eligible for community income.`);
  }
}

module.exports = {
  distributeLevelIncome,
  checkCommunityEligibility
};
