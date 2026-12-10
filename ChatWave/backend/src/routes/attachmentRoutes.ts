import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { upload, handleUpload } from "../controllers/attachmentController";
const router = Router();
router.post("/attachments", authenticate, upload, handleUpload);
export default router;