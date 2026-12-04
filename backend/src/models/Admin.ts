import { Schema, model } from "mongoose";

const adminSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["super", "admin"], default: "admin" },
  },
  { timestamps: true }
);

export const Admin = model("Admin", adminSchema);
