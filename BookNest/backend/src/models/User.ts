import mongoose, { Schema, Document, Model } from "mongoose";
export type UserRole = "user" | "admin";
export interface IUser extends Document {
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  profileImage?: string;
  bio?: string;
  publicLibrary: boolean;
  createdAt: Date;
  updatedAt: Date;
}
const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    profileImage: { type: String, default: "" },
    bio: { type: String, default: "", maxlength: 500 },
    publicLibrary: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const User: Model<IUser> = mongoose.model<IUser>("User", userSchema);