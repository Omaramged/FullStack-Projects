import mongoose from "mongoose";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { Notification } from "../models/Notification";

export function isMember(conv: { participants: { toString(): string }[] }, userId: string) {
  return conv.participants.some((p) => p.toString() === userId);
}
export async function getConversationForUser(conversationId: string, userId: string) {
  if (!mongoose.isValidObjectId(conversationId)) return null;
  const conv = await Conversation.findById(conversationId);
  if (!conv || !isMember(conv, userId)) return null;
  return conv;
}
export async function findOrCreatePrivate(userId: string, otherId: string) {
  if (!mongoose.isValidObjectId(otherId) || otherId === userId) { const e = new Error("Invalid user") as Error & { statusCode: number }; e.statusCode = 400; throw e; }
  const existing = await Conversation.findOne({ type: "private", participants: { $all: [userId, otherId], $size: 2 } });
  if (existing) return existing;
  return Conversation.create({ participants: [userId, otherId], type: "private", createdBy: userId, owner: userId });
}
export async function unreadCount(conversationId: string, userId: string) {
  return Message.countDocuments({ conversationId, sender: { $ne: userId }, isDeleted: false, readBy: { $ne: userId } });
}
export async function listConversations(userId: string) {
  const convs = await Conversation.find({ participants: userId })
    .populate("participants", "name username avatar lastSeen")
    .populate("lastMessage")
    .sort({ updatedAt: -1 }).lean();
  const withUnread = await Promise.all(convs.map(async (c) => ({ ...c, unreadCount: await unreadCount(c._id.toString(), userId) })));
  return withUnread;
}
export async function createMessage(conversationId: string, senderId: string, data: { content?: string; type?: string; attachments?: { url: string; name: string; size: number; mimeType: string }[] }) {
  const conv = await getConversationForUser(conversationId, senderId);
  if (!conv) { const e = new Error("Conversation not found or not a member") as Error & { statusCode: number }; e.statusCode = 403; throw e; }
  const hasAttachments = data.attachments && data.attachments.length > 0;
  if (!data.content?.trim() && !hasAttachments) { const e = new Error("Message content required") as Error & { statusCode: number }; e.statusCode = 400; throw e; }
  const message = await Message.create({
    conversationId, sender: senderId, content: data.content ?? "",
    type: (data.type as "text" | "image" | "file" | "system" | undefined) ?? (hasAttachments ? "file" : "text"),
    attachments: data.attachments ?? [], status: "sent", readBy: [senderId],
  });
  conv.lastMessage = (message as unknown as { _id: unknown })._id as never; await conv.save();
  // notifications for other participants (in-app; socket emit handled by caller)
  const others = conv.participants.filter((p) => p.toString() !== senderId);
  await Notification.insertMany(others.map((uid) => ({ userId: uid, type: "message", content: (data.content ?? "Attachment").slice(0, 100), relatedConversation: conversationId })));
  return message;
}
export async function markRead(conversationId: string, userId: string) {
  await Message.updateMany(
    { conversationId, sender: { $ne: userId }, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId }, $set: { status: "read" } }
  );
}