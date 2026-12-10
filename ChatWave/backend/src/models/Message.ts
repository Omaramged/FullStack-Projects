import mongoose, { Schema, Document, Model } from "mongoose";
export type MessageType = "text" | "image" | "file" | "system";
export type MessageStatus = "sent" | "delivered" | "read";
export interface IAttachment { url: string; name: string; size: number; mimeType: string; }
export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  content: string;
  type: MessageType;
  attachments: IAttachment[];
  status: MessageStatus;
  readBy: mongoose.Types.ObjectId[];
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: Date; updatedAt: Date;
}
const attachmentSchema = new Schema<IAttachment>({ url: { type: String, required: true }, name: { type: String, required: true }, size: { type: Number, required: true }, mimeType: { type: String, required: true } }, { _id: false });
const messageSchema = new Schema<IMessage>({
  conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
  sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
  content: { type: String, default: "" },
  type: { type: String, enum: ["text", "image", "file", "system"], default: "text" },
  attachments: { type: [attachmentSchema], default: [] },
  status: { type: String, enum: ["sent", "delivered", "read"], default: "sent" },
  readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  isEdited: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });
messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, content: "text" });
export const Message: Model<IMessage> = mongoose.model<IMessage>("Message", messageSchema);