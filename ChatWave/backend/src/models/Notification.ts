import mongoose, { Schema, Document, Model } from "mongoose";
export interface INotification extends Document {
  userId: mongoose.Types.ObjectId; type: string; content: string;
  relatedConversation?: mongoose.Types.ObjectId; isRead: boolean; createdAt: Date; updatedAt: Date;
}
const notificationSchema = new Schema<INotification>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, required: true },
  content: { type: String, required: true },
  relatedConversation: { type: Schema.Types.ObjectId, ref: "Conversation" },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
export const Notification: Model<INotification> = mongoose.model<INotification>("Notification", notificationSchema);