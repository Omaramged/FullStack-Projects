import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import * as c from "../controllers/notificationController";
const router = Router();
router.get("/notifications", authenticate, c.list);
router.put("/notifications/read-all", authenticate, c.readAll);
router.put("/notifications/:id/read", authenticate, c.readOne);
export default router;