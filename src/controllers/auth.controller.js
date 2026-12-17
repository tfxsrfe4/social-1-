const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const RefreshToken = require("../models/RefreshToken");
const sendEmail = require("../utils/email");
const { createAccessToken, createRefreshToken, hashValue, createCode } = require("../utils/tokens");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

async function saveRefreshToken(userId, token) {
  const decoded = jwt.decode(token);
  await RefreshToken.create({
    user: userId,
    tokenHash: hashValue(token),
    expiresAt: new Date(decoded.exp * 1000)
  });
}

async function issueSession(user, res) {
  const accessToken = createAccessToken(user._id.toString());
  const refreshToken = createRefreshToken(user._id.toString());
  await saveRefreshToken(user._id, refreshToken);

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  return res.status(200).json({
    success: true,
    message: "Login successful",
    accessToken,
    user
  });
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    }
    const normalizedEmail = email.toLowerCase().trim();
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: "Email is already registered" });
    }

    const code = createCode();
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      verificationCodeHash: hashValue(code),
      verificationExpires: new Date(Date.now() + 10 * 60 * 1000)
    });

    await sendEmail({
      to: user.email,
      subject: "Verify your Social App account",
      text: `Your verification code is ${code}. It expires in 10 minutes.`
    });

    res.status(201).json({
      success: true,
      message: "Account created. Check your email for the verification code."
    });
  } catch (error) { next(error); }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const { email, code } = req.body;
    const user = await User.findOne({ email: String(email || "").toLowerCase().trim() })
      .select("+verificationCodeHash +verificationExpires");
    if (!user || !user.verificationCodeHash || user.verificationExpires < new Date() ||
        hashValue(String(code || "")) !== user.verificationCodeHash) {
      return res.status(400).json({ success: false, message: "Invalid or expired verification code" });
    }
    user.isVerified = true;
    user.verificationCodeHash = undefined;
    user.verificationExpires = undefined;
    await user.save();
    res.json({ success: true, message: "Email verified successfully" });
  } catch (error) { next(error); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email || "").toLowerCase().trim() }).select("+password");
    if (!user || !user.password || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }
    if (!user.isVerified) {
      return res.status(403).json({ success: false, message: "Please verify your email first" });
    }
    user.password = undefined;
    return issueSession(user, res);
  } catch (error) { next(error); }
};

exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken || req.body.refreshToken;
    if (!token) return res.status(401).json({ success: false, message: "Refresh token is required" });

    const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const stored = await RefreshToken.findOne({
      tokenHash: hashValue(token), user: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() }
    });
    if (!stored) return res.status(401).json({ success: false, message: "Refresh token has been revoked" });

    stored.revokedAt = new Date();
    await stored.save();
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ success: false, message: "User not found" });

    const accessToken = createAccessToken(user._id.toString());
    const newRefreshToken = createRefreshToken(user._id.toString());
    await saveRefreshToken(user._id, newRefreshToken);
    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000
    });
    res.json({ success: true, accessToken });
  } catch (_error) {
    res.status(401).json({ success: false, message: "Invalid or expired refresh token" });
  }
};

exports.logout = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken || req.body.refreshToken;
    if (token) {
      await RefreshToken.findOneAndUpdate(
        { tokenHash: hashValue(token), revokedAt: null },
        { revokedAt: new Date() }
      );
    }
    res.clearCookie("refreshToken", { httpOnly: true, sameSite: "strict" });
    res.json({ success: true, message: "Logged out successfully" });
  } catch (error) { next(error); }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    const user = await User.findOne({ email }).select("+resetCodeHash +resetExpires");
    if (user) {
      const code = createCode();
      user.resetCodeHash = hashValue(code);
      user.resetExpires = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();
      await sendEmail({
        to: user.email,
        subject: "Social App password reset",
        text: `Your password reset code is ${code}. It expires in 10 minutes.`
      });
    }
    res.json({ success: true, message: "If the account exists, a reset code has been sent" });
  } catch (error) { next(error); }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ success: false, message: "New password must be at least 8 characters" });
    }
    const user = await User.findOne({ email: String(email || "").toLowerCase().trim() })
      .select("+resetCodeHash +resetExpires");
    if (!user || !user.resetCodeHash || user.resetExpires < new Date() ||
        hashValue(String(code || "")) !== user.resetCodeHash) {
      return res.status(400).json({ success: false, message: "Invalid or expired reset code" });
    }
    user.password = await bcrypt.hash(newPassword, 12);
    user.resetCodeHash = undefined;
    user.resetExpires = undefined;
    await user.save();
    await RefreshToken.updateMany({ user: user._id, revokedAt: null }, { revokedAt: new Date() });
    res.json({ success: true, message: "Password updated. Please log in again." });
  } catch (error) { next(error); }
};

exports.googleLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body;
    if (!idToken || !process.env.GOOGLE_CLIENT_ID) {
      return res.status(400).json({ success: false, message: "Google sign-in is not configured" });
    }
    const ticket = await googleClient.verifyIdToken({
      idToken, audience: process.env.GOOGLE_CLIENT_ID
    });
    const profile = ticket.getPayload();
    if (!profile.email_verified) {
      return res.status(401).json({ success: false, message: "Google email is not verified" });
    }

    let user = await User.findOne({ email: profile.email.toLowerCase() });
    if (!user) {
      user = await User.create({
        name: profile.name || "New User",
        email: profile.email.toLowerCase(),
        googleId: profile.sub,
        avatar: profile.picture || "",
        isVerified: true
      });
    } else if (!user.googleId) {
      user.googleId = profile.sub;
      user.isVerified = true;
      await user.save();
    }
    return issueSession(user, res);
  } catch (error) { next(error); }
};
