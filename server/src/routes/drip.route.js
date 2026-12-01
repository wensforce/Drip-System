import { Router } from "express";
import {
  approveDrip,
  calculateNextRun,
  createDrip,
  deleteDrip,
  disableDrip,
  enableDrip,
  getDrip,
  getDripPreview,
  listApprovedDrips,
  listDrips,
  rejectDrip,
  sendDripStep,
  updateDrip,
} from "../controllers/drip.controller.js";
import { listDripLogsByDrip } from "../controllers/dripLog.controller.js";
import {
  apiKeyAuth,
  authenticate,
  authorize,
} from "../middleware/auth.middleware.js";
import {
  calculateNextRunValidator,
  createDripValidator,
  deleteDripValidator,
  dripActionValidator,
  getDripPreviewValidator,
  getDripValidator,
  listApprovedDripsValidator,
  listDripsValidator,
  sendDripStepValidator,
  updateDripValidator,
} from "../validators/drip.validator.js";
import { listDripLogsByDripValidator } from "../validators/dripLog.validator.js";

const router = Router();

const adminOrMarketing = authorize("admin", "marketing");
const adminOnly = authorize("admin");

router.post("/", authenticate, adminOrMarketing, createDripValidator, createDrip);
router.get("/", authenticate, adminOrMarketing, listDripsValidator, listDrips);
router.get(
  "/approved",
  apiKeyAuth,
  listApprovedDripsValidator,
  listApprovedDrips
);
router.post(
  "/send",
  apiKeyAuth,
  sendDripStepValidator,
  sendDripStep
);
router.post(
  "/next-run",
  apiKeyAuth,
  calculateNextRunValidator,
  calculateNextRun
);
router.get(
  "/:id/preview",
  apiKeyAuth,
  getDripPreviewValidator,
  getDripPreview
);
router.get(
  "/:id/logs",
  authenticate,
  adminOrMarketing,
  listDripLogsByDripValidator,
  listDripLogsByDrip
);
router.get("/:id", authenticate, adminOrMarketing, getDripValidator, getDrip);
router.put("/:id", authenticate, adminOrMarketing, updateDripValidator, updateDrip);
router.delete("/:id", authenticate, adminOrMarketing, deleteDripValidator, deleteDrip);

router.post("/:id/approve", authenticate, adminOnly, dripActionValidator, approveDrip);
router.post("/:id/reject", authenticate, adminOnly, dripActionValidator, rejectDrip);
router.post("/:id/disable", authenticate, adminOnly, dripActionValidator, disableDrip);
router.post("/:id/enable", authenticate, adminOnly, dripActionValidator, enableDrip);

export default router;
