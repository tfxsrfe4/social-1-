const User = require("../models/User");

exports.getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};

exports.updateMe = async (req, res, next) => {
  try {
    const allowed = ["name", "bio", "avatar", "isPrivate"];
    for (const field of allowed) {
      if (req.body[field] !== undefined) req.user[field] = req.body[field];
    }
    await req.user.save();
    res.json({ success: true, message: "Profile updated", user: req.user });
  } catch (error) { next(error); }
};

exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    const isFollowing = user.followers.some((id) => id.equals(req.user._id));
    const isOwner = user._id.equals(req.user._id);
    const profile = user.toJSON();
    if (user.isPrivate && !isOwner && !isFollowing) {
      delete profile.bio;
      delete profile.followers;
      delete profile.following;
      return res.json({
        success: true, profile, privateProfile: true,
        message: "Follow this account to see more profile information"
      });
    }
    res.json({ success: true, profile, privateProfile: false });
  } catch (error) { next(error); }
};

exports.follow = async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot follow yourself" });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: "User not found" });

    const alreadyFollowing = req.user.following.some((id) => id.equals(target._id));
    if (alreadyFollowing) {
      return res.status(409).json({ success: false, message: "You already follow this user" });
    }
    req.user.following.push(target._id);
    target.followers.push(req.user._id);
    await Promise.all([req.user.save(), target.save()]);
    res.json({ success: true, message: "Followed successfully" });
  } catch (error) { next(error); }
};

exports.unfollow = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    req.user.following = req.user.following.filter((id) => !id.equals(target._id));
    target.followers = target.followers.filter((id) => !id.equals(req.user._id));
    await Promise.all([req.user.save(), target.save()]);
    res.json({ success: true, message: "Unfollowed successfully" });
  } catch (error) { next(error); }
};

exports.searchUsers = async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.status(400).json({ success: false, message: "Search query q is required" });
    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [
        { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }
      ]
    }).select("name email avatar isPrivate followers");
    res.json({ success: true, results: users.map((user) => ({
      _id: user._id, name: user.name, email: user.email, avatar: user.avatar,
      isPrivate: user.isPrivate, isFollowing: user.followers.some((id) => id.equals(req.user._id))
    })) });
  } catch (error) { next(error); }
};

exports.suggestions = async (req, res, next) => {
  try {
    const excluded = [req.user._id, ...req.user.following];
    const users = await User.find({ _id: { $nin: excluded }, isVerified: true })
      .select("name email avatar isPrivate")
      .sort({ createdAt: -1 })
      .limit(10);
    res.json({ success: true, suggestions: users });
  } catch (error) { next(error); }
};
