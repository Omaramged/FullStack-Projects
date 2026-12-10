import { Response } from "express";
import multer from "multer";
import { createClient } from "@supabase/supabase-js";
import { AuthenticatedRequest } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { successResponse } from "../utils/apiResponse";
import { env } from "../config/env";

const MAX_BYTES = 10 * 1024 * 1024;
const allowed = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);

export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES } }).single("file");

export const handleUpload = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const file = (req as AuthenticatedRequest & { file?: Express.Multer.File }).file;
  if (!file) { res.status(400).json({ success: false, message: "No file uploaded" }); return; }
  if (!allowed.has(file.mimetype)) { res.status(400).json({ success: false, message: "File type not allowed" }); return; }
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) { res.status(503).json({ success: false, message: "Attachment storage not configured (SUPABASE_URL/SUPABASE_SECRET_KEY)" }); return; }
  const bucket = env.SUPABASE_STORAGE_BUCKET ?? "chat-files";
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY);
  const path = `${req.user!.id}/${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file.buffer, { contentType: file.mimetype, upsert: false });
  if (error) { res.status(502).json({ success: false, message: `Upload failed: ${error.message}` }); return; }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  res.status(201).json(successResponse({ url: data.publicUrl, name: file.originalname, size: file.size, mimeType: file.mimetype }, "Uploaded"));
});