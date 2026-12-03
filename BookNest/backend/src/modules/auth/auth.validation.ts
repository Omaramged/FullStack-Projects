import { z } from "zod";
export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});
export const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
export const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  username: z.string().min(3).max(40).optional(),
  profileImage: z.string().optional().or(z.literal("")),
  bio: z.string().max(500).optional(),
  publicLibrary: z.boolean().optional(),
});