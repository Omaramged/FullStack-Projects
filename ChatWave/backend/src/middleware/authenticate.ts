import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";
import { User } from "../models/User";
import { errorResponse } from "../utils/apiResponse";
export interface AuthenticatedRequest extends Request { user?: { id: string }; }
function tokenFromReq(req: Request): string | undefined {
  const cookie = (req as Request & { cookies?: Record<string, string> }).cookies?.token;
  if (cookie) return cookie;
  const h = req.headers.authorization;
  return h?.startsWith("Bearer ") ? h.slice(7) : undefined;
}
export async function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = tokenFromReq(req);
  if (!token) { res.status(401).json(errorResponse("Authentication required")); return; }
  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).select("_id");
    if (!user) { res.status(401).json(errorResponse("User not found")); return; }
    req.user = { id: user._id.toString() };
    next();
  } catch { res.status(401).json(errorResponse("Invalid or expired token")); }
}