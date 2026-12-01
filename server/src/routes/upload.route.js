import { Router } from "express";
import { getThumbnailPresign } from "../controllers/upload.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { thumbnailPresignValidator } from "../validators/upload.validator.js";

const router = Router();

router.post(
  "/presign",
  authenticate,
  authorize("admin", "marketing"),
  thumbnailPresignValidator,
  getThumbnailPresign
);

export default router;
