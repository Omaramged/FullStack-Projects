import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import * as c from "../controllers/userController";
const router = Router();
router.get("/search", authenticate, c.search);
router.get("/:id/status", authenticate, c.status);
router.get("/:id", authenticate, c.getById);
export default router;