import mongoose, { Schema, Document, Model } from "mongoose";
export interface IUser extends Document {
  name: string; username: string; email: string; password: string;
  avatar: string; bio: string; lastSeen: Date; createdAt: Date; updatedAt: Date;
}
const userSchema = new Schema<IUser>({
  name: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  avatar: { type: String, default: "" },
  bio: { type: String, default: "", maxlength: 500 },
  lastSeen: { type: Date, default: Date.now },
}, { timestamps: true });
userSchema.index({ username: 1 });
export const User: Model<IUser> = mongoose.model<IUser>("User", userSchema);