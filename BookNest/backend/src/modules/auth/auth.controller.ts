import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/authenticate";
import { asyncHandler } from "../../utils/asyncHandler";
import { successResponse } from "../../utils/apiResponse";
import { validate } from "../../middleware/validate";
import { env } from "../../config/env";
import * as authService from "./auth.service";
import { registerSchema, loginSchema, updateProfileSchema } from "./auth.validation";
import { User } from "../../models/User";

const cookieOptions = { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: env.NODE_ENV === "production" ? ("none" as const) : ("lax" as const), path: "/" };

export const register = [
  validate(registerSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { user, token } = await authService.registerUser(req.body);
    res.cookie("token", token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.status(201).json(successResponse({ id: user._id, name: user.name, username: user.username, email: user.email, role: user.role }, "Registered"));
  }),
];
export const login = [
  validate(loginSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { user, token } = await authService.loginUser(req.body.email, req.body.password);
    res.cookie("token", token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.status(200).json(successResponse({ id: user._id, name: user.name, username: user.username, email: user.email, role: user.role }, "Logged in"));
  }),
];
export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie("token", cookieOptions);
  res.status(200).json(successResponse(null, "Logged out"));
});
export const me = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await User.findById(req.user!.id).select("-password");
  res.status(200).json(successResponse(user));
});
export const updateProfile = [
  validate(updateProfileSchema),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const user = await User.findByIdAndUpdate(req.user!.id, { $set: req.body }, { new: true, runValidators: true }).select("-password");
    res.status(200).json(successResponse(user, "Profile updated"));
  }),
];