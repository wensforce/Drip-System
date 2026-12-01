import { Router } from "express";
import {
  createTemplate,
  listTemplates,
  resolveTemplates,
} from "../controllers/template.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  createTemplateValidator,
  listTemplatesValidator,
  resolveTemplatesValidator,
} from "../validators/template.validator.js";

const router = Router();
const adminOrMarketing = authorize("admin", "marketing");

router.get(
  "/",
  authenticate,
  adminOrMarketing,
  listTemplatesValidator,
  listTemplates
);

router.post(
  "/",
  authenticate,
  adminOrMarketing,
  createTemplateValidator,
  createTemplate
);

router.post(
  "/resolve",
  authenticate,
  adminOrMarketing,
  resolveTemplatesValidator,
  resolveTemplates
);

export default router;
