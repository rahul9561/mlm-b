const User = require('../models/user');

async function generateUniqueId() {
  let id;
  let exists = true;
  while (exists) {
    id = Math.floor(100000 + Math.random() * 900000).toString();
    exists = await User.exists({ userId: id });
  }
  return id;
}

module.exports = generateUniqueId;
