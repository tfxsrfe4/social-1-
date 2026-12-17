const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, minlength: 8, select: false },
    googleId: { type: String, sparse: true, unique: true },
    bio: { type: String, maxlength: 250, default: "" },
    avatar: { type: String, default: "" },
    isVerified: { type: Boolean, default: false },
    isPrivate: { type: Boolean, default: false },
    verificationCodeHash: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    resetCodeHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
  },
  { timestamps: true }
);

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.verificationCodeHash;
    delete ret.verificationExpires;
    delete ret.resetCodeHash;
    delete ret.resetExpires;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model("User", userSchema);
