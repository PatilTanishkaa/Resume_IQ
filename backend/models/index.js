import mongoose from "mongoose";
const { Schema, model } = mongoose;
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    version: { type: Number, default: 0 },
  },
  { timestamps: true },
);
export const User = model("User", userSchema);
const fact = new Schema(
  {
    id: { type: String, required: true },
    section: String,
    fields: { type: Map, of: Schema.Types.Mixed },
    confirmedAt: Date,
    source: { type: String, enum: ["manual", "resume"], default: "manual" },
    independentlyVerified: { type: Boolean, default: false },
  },
  { _id: false, timestamps: true },
);
export const Profile = model(
  "Profile",
  new Schema(
    {
      owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        unique: true,
        required: true,
      },
      facts: [fact],
    },
    {
      collection: "career_profiles",
      timestamps: true,
      optimisticConcurrency: true,
    },
  ),
);
