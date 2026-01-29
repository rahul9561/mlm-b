const User = require("../models/user");
const { feeSink } = require("../config/appConfig");
const Transaction = require("../models/transaction");

const recordReferralIncome = async (senderAddr, recipient, levelPriceInSun , PaymentKind) => {
    console.log('senderAddr, recipient, levelPriceInSun , PaymentKind :>> ', senderAddr, recipient, levelPriceInSun , PaymentKind);
   
    const tx = await Transaction.create({
        from: senderAddr,
        recipient,
        amount: levelPriceInSun.toString(),
        paymentKind: PaymentKind
    });
    return tx.toObject(); // return saved transaction
};

module.exports = recordReferralIncome;
