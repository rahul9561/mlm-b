const axios = require("axios");
let cachedTRXPrice = null;
let lastFetched = 0;
const TTL_MS = 300 * 1000; // 5 minute


exports.getTRXPrice = async () => {
  const now = Date.now();
  if (cachedTRXPrice && now - lastFetched < TTL_MS) {
    return cachedTRXPrice;
  }

  const response = await axios.get("https://api.coingecko.com/api/v3/simple/price?ids=tron&vs_currencies=usd");
  // const response = await axios.get(
  //     "https://api.coingecko.com/api/v3/simple/price",
  //     {
  //       params: {
  //         ids: "tron",
  //         vs_currencies: "usd",
  //         'x-cg-demo-api-key': "CG-U6mJQmK9JMocv58vrTzUSu8m", // 🔐 Best practice
  //       },
  //     }
  //   );


  const usdPrice = response.data.tron.usd;
  cachedTRXPrice = { price: usdPrice, decimals: 8 };
  lastFetched = now;
  return cachedTRXPrice;
};

exports.usd8ToSun = async (usdAmount8) => {
  const { price: usdPriceRaw, decimals } = await exports.getTRXPrice();

  let usdPrice = usdPriceRaw * 10 ** decimals;

  // Normalize to 8 decimals
  if (decimals < 8) usdPrice *= 10 ** (8 - decimals);
  else if (decimals > 8) usdPrice /= 10 ** (decimals - 8);

  return Math.floor((Number(usdAmount8) * 1_000_000) / usdPrice);
};
