import { Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { successResponse } from "../utils/apiResponse";
import { validate } from "../middleware/validate";
import { Conversation } from "../models/Conversation";
import { Notification } from "../models/Notification";
import * as chat from "../services/chatService";
import mongoose from "mongoose";

const createSchema = z.object({ groupName: z.string().min(1).max(80), participantIds: z.array(z.string()).min(1), groupImage: z.string().optional().or(z.literal("")) });
const updateSchema = z.object({ groupName: z.string().min(1).max(80).optional(), groupImage: z.string().optional().or(z.literal("")), ownerId: z.string().optional() });
const addMembersSchema = z.object({ userIds: z.array(z.string()).min(1) });

async function groupOr404(id: string, userId: string) {
  const conv = await Conversation.findOne({ _id: id, type: "group" });
  if (!conv || !chat.isMember(conv, userId)) return null;
  return conv;
}

export const create = [validate(createSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ids: string[] = [...new Set((req.body.participantIds as string[]).filter((x) => mongoose.isValidObjectId(x) && x !== req.user!.id))];
  if (ids.length === 0) { res.status(400).json({ success: false, message: "Add at least one other participant" }); return; }
  const conv = await Conversation.create({ participants: [req.user!.id, ...ids], type: "group", groupName: req.body.groupName, groupImage: req.body.groupImage ?? "", createdBy: req.user!.id, owner: req.user!.id });
  await Notification.insertMany(ids.map((uid) => ({ userId: uid, type: "group_added", content: `You were added to ${req.body.groupName}`, relatedConversation: (conv as unknown as { _id: string })._id })));
  res.status(201).json(successResponse(conv, "Group created"));
})];
export const update = [validate(updateSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const conv = await groupOr404(req.params.id as string, req.user!.id);
  if (!conv) { res.status(404).json({ success: false, message: "Group not found" }); return; }
  if (conv.owner.toString() !== req.user!.id) { res.status(403).json({ success: false, message: "Only owner can edit" }); return; }
  if (req.body.ownerId) {
    if (!chat.isMember(conv, req.body.ownerId)) { res.status(400).json({ success: false, message: "New owner must be a member" }); return; }
    conv.owner = req.body.ownerId;
  }
  if (req.body.groupName !== undefined) conv.groupName = req.body.groupName;
  if (req.body.groupImage !== undefined) conv.groupImage = req.body.groupImage;
  await conv.save();
  res.status(200).json(successResponse(conv, "Group updated"));
})];
export const addMembers = [validate(addMembersSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const conv = await groupOr404(req.params.id as string, req.user!.id);
  if (!conv) { res.status(404).json({ success: false, message: "Group not found" }); return; }
  if (conv.owner.toString() !== req.user!.id) { res.status(403).json({ success: false, message: "Only owner can add members" }); return; }
  const existing = new Set(conv.participants.map((p) => p.toString()));
  for (const uid of req.body.userIds) if (!existing.has(uid) && mongoose.isValidObjectId(uid)) conv.participants.push(uid as never);
  await conv.save();
  await Notification.insertMany(req.body.userIds.filter((u: string) => !existing.has(u)).map((uid: string) => ({ userId: uid, type: "group_added", content: `You were added to ${conv.groupName}`, relatedConversation: conv._id })));
  res.status(200).json(successResponse(conv, "Members added"));
})];
export const removeMember = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const conv = await groupOr404(req.params.id as string, req.user!.id);
  if (!conv) { res.status(404).json({ success: false, message: "Group not found" }); return; }
  if (conv.owner.toString() !== req.user!.id) { res.status(403).json({ success: false, message: "Only owner can remove members" }); return; }
  const target = req.params.userId as string;
  if (target === req.user!.id) { res.status(400).json({ success: false, message: "Owner cannot remove themselves; use leave/transfer" }); return; }
  conv.participants = conv.participants.filter((p) => p.toString() !== target) as never;
  await conv.save();
  res.status(200).json(successResponse(conv, "Member removed"));
});
export const leave = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const conv = await groupOr404(req.params.id as string, req.user!.id);
  if (!conv) { res.status(404).json({ success: false, message: "Group not found" }); return; }
  conv.participants = conv.participants.filter((p) => p.toString() !== req.user!.id) as never;
  if (conv.participants.length === 0) { await conv.deleteOne(); res.status(200).json(successResponse(null, "Group deleted")); return; }
  if (conv.owner.toString() === req.user!.id) conv.owner = conv.participants[0] as never;
  await conv.save();
  res.status(200).json(successResponse(conv, "Left group"));
});