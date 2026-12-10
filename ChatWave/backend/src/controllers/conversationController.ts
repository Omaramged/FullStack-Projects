import { Request, Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { successResponse } from "../utils/apiResponse";
import { validate } from "../middleware/validate";
import * as chat from "../services/chatService";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { ConversationSettings } from "../models/ConversationSettings";

const createConvSchema = z.object({ userId: z.string().min(1).optional(), participantIds: z.array(z.string()).optional(), groupName: z.string().max(80).optional(), groupImage: z.string().optional().or(z.literal("")) });
const messageSchema = z.object({ content: z.string().max(5000).optional(), type: z.enum(["text", "image", "file", "system"]).optional(), attachments: z.array(z.object({ url: z.string().url(), name: z.string(), size: z.number(), mimeType: z.string() })).optional() });
const settingsSchema = z.object({ isPinned: z.boolean().optional(), isMuted: z.boolean().optional(), isArchived: z.boolean().optional(), isHidden: z.boolean().optional() });

export const list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const convs = await chat.listConversations(req.user!.id);
  const settings = await ConversationSettings.find({ userId: req.user!.id }).lean();
  const map = new Map(settings.map((s) => [s.conversationId.toString(), s]));
  const out = convs.map((c) => ({ ...c, settings: map.get((c._id as unknown as { toString(): string }).toString()) ?? null })).filter((c) => !(c.settings as { isHidden?: boolean } | null)?.isHidden);
  res.status(200).json(successResponse(out));
});
export const create = [validate(createConvSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.body.userId) { const conv = await chat.findOrCreatePrivate(req.user!.id, req.body.userId); res.status(200).json(successResponse(conv, "Conversation ready")); return; }
  // group creation is in groupRoutes; here only private
  res.status(400).json({ success: false, message: "userId required for private conversation" });
})];
export const getById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const conv = await Conversation.findById(req.params.id as string).populate("participants", "name username avatar lastSeen");
  if (!conv || !chat.isMember(conv, req.user!.id)) { res.status(404).json({ success: false, message: "Conversation not found" }); return; }
  res.status(200).json(successResponse(conv));
});
export const updateSettings = [validate(settingsSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const conv = await chat.getConversationForUser(id, req.user!.id);
  if (!conv) { res.status(404).json({ success: false, message: "Conversation not found" }); return; }
  const s = await ConversationSettings.findOneAndUpdate({ userId: req.user!.id, conversationId: id }, { $set: { userId: req.user!.id, conversationId: id, ...req.body } }, { upsert: true, new: true });
  res.status(200).json(successResponse(s, "Settings updated"));
})];
export const remove = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const s = await ConversationSettings.findOneAndUpdate({ userId: req.user!.id, conversationId: id }, { $set: { userId: req.user!.id, conversationId: id, isHidden: true } }, { upsert: true, new: true });
  res.status(200).json(successResponse(s, "Conversation hidden"));
});
export const listMessages = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const conv = await chat.getConversationForUser(id, req.user!.id);
  if (!conv) { res.status(403).json({ success: false, message: "Not a member" }); return; }
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(50, Number(req.query.limit) || 30);
  const messages = await Message.find({ conversationId: id }).populate("sender", "name username avatar").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
  res.status(200).json(successResponse(messages.reverse()));
});
export const sendMessage = [validate(messageSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const msg = await chat.createMessage(id, req.user!.id, req.body);
  const populated = await Message.findById(msg._id).populate("sender", "name username avatar");
  res.status(201).json(successResponse(populated, "Message sent"));
})];
export const searchMessages = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const q = String(req.query.q ?? "");
  const conv = await chat.getConversationForUser(id, req.user!.id);
  if (!conv) { res.status(403).json({ success: false, message: "Not a member" }); return; }
  if (!q.trim()) { res.status(200).json(successResponse([])); return; }
  const messages = await Message.find({ conversationId: id, content: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).populate("sender", "name username avatar").sort({ createdAt: -1 }).limit(50);
  res.status(200).json(successResponse(messages));
});
export const editMessage = [validate(messageSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const msg = await Message.findOne({ _id: id, sender: req.user!.id });
  if (!msg || msg.isDeleted) { res.status(404).json({ success: false, message: "Message not found" }); return; }
  msg.content = req.body.content ?? msg.content; msg.isEdited = true; await msg.save();
  res.status(200).json(successResponse(msg, "Message updated"));
})];
export const deleteMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = req.params.id as string;
  const msg = await Message.findById(id);
  if (!msg) { res.status(404).json({ success: false, message: "Message not found" }); return; }
  const conv = await Conversation.findById(msg.conversationId);
  const isOwner = conv?.owner?.toString() === req.user!.id;
  if (msg.sender.toString() !== req.user!.id && !isOwner) { res.status(403).json({ success: false, message: "Forbidden" }); return; }
  msg.isDeleted = true; msg.content = ""; msg.attachments = []; await msg.save();
  res.status(200).json(successResponse(msg, "Message deleted"));
});