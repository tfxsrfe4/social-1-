const jwt = require("jsonwebtoken");
const crypto = require("crypto");

function createAccessToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.ACCESS_TOKEN_EXPIRES || "15m"
  });
}

function createRefreshToken(userId) {
  return jwt.sign({ sub: userId, type: "refresh" }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES || "7d"
  });
}

function hashValue(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function createCode() {
  return String(crypto.randomInt(100000, 1000000));
}

module.exports = { createAccessToken, createRefreshToken, hashValue, createCode };
