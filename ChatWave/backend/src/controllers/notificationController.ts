import { Response } from "express";
import { AuthenticatedRequest } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { successResponse } from "../utils/apiResponse";
import { Notification } from "../models/Notification";

export const list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const items = await Notification.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(100);
  res.status(200).json(successResponse(items));
});
export const readAll = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  await Notification.updateMany({ userId: req.user!.id, isRead: false }, { isRead: true });
  res.status(200).json(successResponse(null, "All marked read"));
});
export const readOne = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id as string, userId: req.user!.id }, { isRead: true }, { new: true });
  if (!n) { res.status(404).json({ success: false, message: "Notification not found" }); return; }
  res.status(200).json(successResponse(n));
});