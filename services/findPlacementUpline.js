const User = require("../models/user");
const { LEVEL_COUNT } = require("../config/appConfig");

const findPlacementUpline = async (sponsorAddr) => {
    let queue = [];
    let levels = [];
    let head = 0;
    let tail = 1;

    queue[0] = sponsorAddr;
    levels[0] = 1;
   
    while (head < tail) {
        let current = queue[head];
        let currentLevel = levels[head];
        head++;

        // ⛔ Agar current level > 8, skip kar do
        if (currentLevel > LEVEL_COUNT) {
            continue;
        }

        let u =  await User.findOne({ walletAddress : current });

        if (u.children.length < 2) {
            return current.toString();
        }

        let childCount = u.children.length;
        if (tail + childCount > 257) {
            throw new Error("Matrix too deep");
        }

        for (let i = 0; i < childCount; ++i) {
            queue[tail] = u.children[i];
            levels[tail] = currentLevel + 1;
            tail++;
        }
    }
    throw new Error("No available placement upline found");
};

module.exports = findPlacementUpline;