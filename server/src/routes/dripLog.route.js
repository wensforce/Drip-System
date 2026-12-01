import { Router } from "express";
import {
  getDripLog,
  listDripLogs,
} from "../controllers/dripLog.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  getDripLogValidator,
  listDripLogsValidator,
} from "../validators/dripLog.validator.js";

const router = Router();
const adminOrMarketing = authorize("admin", "marketing");

router.get(
  "/",
  authenticate,
  adminOrMarketing,
  listDripLogsValidator,
  listDripLogs
);
router.get(
  "/:id",
  authenticate,
  adminOrMarketing,
  getDripLogValidator,
  getDripLog
);

export default router;
