import { z } from "zod";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5002),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 chars"),
  GOOGLE_BOOKS_API_KEY: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().optional(),
  CLIENT_URL: z.string().url().default("http://localhost:3002"),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) { console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors); process.exit(1); }
export const env = parsed.data;