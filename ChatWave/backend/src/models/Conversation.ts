import mongoose, { Schema, Document, Model } from "mongoose";
export type ConversationType = "private" | "group";
export interface IConversation extends Document {
  participants: mongoose.Types.ObjectId[];
  type: ConversationType;
  groupName: string;
  groupImage: string;
  createdBy: mongoose.Types.ObjectId;
  owner: mongoose.Types.ObjectId;
  lastMessage?: mongoose.Types.ObjectId;
  createdAt: Date; updatedAt: Date;
}
const conversationSchema = new Schema<IConversation>({
  participants: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
  type: { type: String, enum: ["private", "group"], default: "private" },
  groupName: { type: String, default: "" },
  groupImage: { type: String, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  owner: { type: Schema.Types.ObjectId, ref: "User" },
  lastMessage: { type: Schema.Types.ObjectId, ref: "Message" },
}, { timestamps: true });
conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ type: 1, participants: 1 });
export const Conversation: Model<IConversation> = mongoose.model<IConversation>("Conversation", conversationSchema);