import jwt from "jsonwebtoken";
import { env } from "../config/env";
export function signToken(payload: { sub: string; role: string }): string { return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "7d" }); }
export function verifyToken(token: string): { sub: string; role: string } { return jwt.verify(token, env.JWT_SECRET) as { sub: string; role: string }; }