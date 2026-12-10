import { Request, Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { successResponse } from "../utils/apiResponse";
import { validate } from "../middleware/validate";
import { hashPassword, comparePassword } from "../utils/password";
import { signToken } from "../utils/jwt";
import { env } from "../config/env";
import { User } from "../models/User";

const registerSchema = z.object({ name: z.string().min(2).max(80), username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9_-]+$/), email: z.string().email(), password: z.string().min(8).max(128) });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const profileSchema = z.object({ name: z.string().min(2).max(80).optional(), username: z.string().min(3).max(40).optional(), avatar: z.string().optional().or(z.literal("")), bio: z.string().max(500).optional() });
const changePwSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) });

const cookieOptions = { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: env.NODE_ENV === "production" ? ("none" as const) : ("lax" as const), path: "/" };
const pub = (u: InstanceType<typeof User>) => ({ id: u._id, name: u.name, username: u.username, email: u.email, avatar: u.avatar, bio: u.bio, lastSeen: u.lastSeen, createdAt: u.createdAt });

export const register = [validate(registerSchema), asyncHandler(async (req: Request, res: Response) => {
  const { name, username, email, password } = req.body;
  if (await User.findOne({ email })) { res.status(409).json({ success: false, message: "Email already in use" }); return; }
  if (await User.findOne({ username })) { res.status(409).json({ success: false, message: "Username already taken" }); return; }
  const user = await User.create({ name, username, email, password: await hashPassword(password) });
  const token = signToken({ sub: user._id.toString() });
  res.cookie("token", token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.status(201).json(successResponse(pub(user), "Registered"));
})];
export const login = [validate(loginSchema), asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findOne({ email: req.body.email }).select("+password");
  if (!user || !(await comparePassword(req.body.password, user.password))) { res.status(401).json({ success: false, message: "Invalid email or password" }); return; }
  const token = signToken({ sub: user._id.toString() });
  res.cookie("token", token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.status(200).json(successResponse(pub(user), "Logged in"));
})];
export const logout = asyncHandler(async (_req: Request, res: Response) => { res.clearCookie("token", cookieOptions); res.status(200).json(successResponse(null, "Logged out")); });
export const me = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await User.findById(req.user!.id).select("-password"); res.status(200).json(successResponse(user));
});
export const updateProfile = [validate(profileSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await User.findByIdAndUpdate(req.user!.id, { $set: req.body }, { new: true, runValidators: true }).select("-password");
  res.status(200).json(successResponse(user, "Profile updated"));
})];
export const changePassword = [validate(changePwSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await User.findById(req.user!.id).select("+password");
  if (!user || !(await comparePassword(req.body.currentPassword, user.password))) { res.status(401).json({ success: false, message: "Current password incorrect" }); return; }
  user.password = await hashPassword(req.body.newPassword); await user.save();
  res.status(200).json(successResponse(null, "Password changed"));
})];