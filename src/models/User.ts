import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 32,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["ADMIN", "EMPLOYEE"],
      required: true,
      default: "EMPLOYEE",
    },
    active: { type: Boolean, default: true, required: true },
    authVersion: { type: Number, default: 0, required: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

export type UserRecord = InferSchemaType<typeof userSchema>;
export const User: Model<UserRecord> =
  (models.User as Model<UserRecord> | undefined) ??
  model<UserRecord>("User", userSchema);
