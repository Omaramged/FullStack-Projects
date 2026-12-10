import mongoose, { Schema, Document, Model } from "mongoose";
export interface IConversationSettings extends Document {
  userId: mongoose.Types.ObjectId; conversationId: mongoose.Types.ObjectId;
  isPinned: boolean; isMuted: boolean; isArchived: boolean; isHidden: boolean; createdAt: Date; updatedAt: Date;
}
const s = new Schema<IConversationSettings>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
  isPinned: { type: Boolean, default: false }, isMuted: { type: Boolean, default: false },
  isArchived: { type: Boolean, default: false }, isHidden: { type: Boolean, default: false },
}, { timestamps: true });
s.index({ userId: 1, conversationId: 1 }, { unique: true });
export const ConversationSettings: Model<IConversationSettings> = mongoose.model<IConversationSettings>("ConversationSettings", s);