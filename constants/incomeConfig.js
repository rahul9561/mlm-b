module.exports = {
  levelPrices: [5, 10, 20, 40, 60, 200, 500, 2000],
  levelIncome: {
    1: { sponsor: 1.0,  placement: 0, admin: 0 },
    2: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
    3: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
    4: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
    5: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
    6: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
    7: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
    8: { sponsor: 0.48, placement: 0.24, admin: 0.04 },
  },
  globalPoolPercentage: 0.24, 
  packages: {
    bronze: 40,
    silver: 100,
    gold: 200,
    platinum: 500,
    diamond: 1000,
    blueDiamond: 2000
  },
  eligibility: {
    minEarning: 75,
    directReferrals: 2,
    upgradeGraceDays: 180
  }
};