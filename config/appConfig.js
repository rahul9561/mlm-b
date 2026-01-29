
const USD8 = 100_000_000;

const PackageEnum = {
  0: "NONE",
  1: "BRONZE",
  2: "SILVER",
  3: "GOLD",
  4: "PLATINUM",
  5: "DIAMOND",
  6: "BLUE DIAMOND",
};

const ReversePackageEnum = Object.entries(PackageEnum).reduce((acc, [key, value]) => {
  acc[value] = Number(key);
  return acc;
}, {});

module.exports = {
    LEVEL_COUNT: 8,

    PERCENTAGES: {
        ADMIN: 4,
        SPONSOR: 48,
        L23_UPLINE: 48,
        UPLINE: 24,
        POOL: 24,
        GLOBAL_MATRIX: 48,
    },

    lastUserId: 1000,

    INACTIVITY_THRESHOLD_DAYS: 180, // You can convert to milliseconds if needed   
    USD8,
    USDT_DECIMALS: 8,
    // trxUsdFeed: "TWZ37cpV6LJAoTNuiqEWrEUxQLvvKGmbrm", // replace with actual Tron oracle or feed address if needed

    trxUsdFeed: "TC6o8AakUg4Xz9nHY9qXpJNsgF7CQkwBqF", // replace with actual Tron oracle or feed address if needed
    feeSink: "TLivR9ycHd4hVMjZ8MGzbPFbnd3QygcqpF", // replace with actual
    rootAddress: "TLivR9ycHd4hVMjZ8MGzbPFbnd3QygcqpF",

    levelPrice: {
        1: 5 * USD8,
        2: 10 * USD8,
        3: 20 * USD8,
        4: 60 * USD8,
        5: 200 * USD8,
        6: 500 * USD8,
        7: 2000 * USD8,
        8: 4000 * USD8,
    },
    PaymentKind: {
        0: "REFERRAL",
        1: "SPONSOR",
        2: "PLACEMENT",
        3: "COMMUNITY",
        4: "GLOBAL REFERRAL",
        5: "GLOBAL INCOME",
        6: "ADMIN",
    },

    packagePrice: {
        [PackageEnum[1]]: 40 * USD8,
        [PackageEnum[2]]: 100 * USD8,
        [PackageEnum[3]]: 200 * USD8,
        [PackageEnum[4]]: 500 * USD8,
        [PackageEnum[5]]: 1000 * USD8,
        [PackageEnum[6]]: 2000 * USD8,
    },

    PackageEnum,
    ReversePackageEnum,

};
