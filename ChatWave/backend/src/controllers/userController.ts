import { Request, Response } from "express";
import { AuthenticatedRequest } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { successResponse } from "../utils/apiResponse";
import { User } from "../models/User";
import { onlineUsers } from "../socket/presence";

export const search = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const q = String(req.query.q ?? "").trim();
  const filter: Record<string, unknown> = { _id: { $ne: req.user!.id } };
  if (q) { const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); filter.$or = [{ name: rx }, { username: rx }]; }
  const users = await User.find(filter).select("name username avatar bio lastSeen createdAt").limit(30);
  const out = users.map((u) => ({ ...u.toObject(), isOnline: onlineUsers.has(u._id.toString()) }));
  res.status(200).json(successResponse(out));
});
export const getById = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id as string).select("name username avatar bio lastSeen createdAt");
  if (!user) { res.status(404).json({ success: false, message: "User not found" }); return; }
  res.status(200).json(successResponse({ ...user.toObject(), isOnline: onlineUsers.has(user._id.toString()) }));
});
export const status = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const user = await User.findById(id).select("lastSeen");
  if (!user) { res.status(404).json({ success: false, message: "User not found" }); return; }
  res.status(200).json(successResponse({ isOnline: onlineUsers.has(id), lastSeen: user.lastSeen }));
});