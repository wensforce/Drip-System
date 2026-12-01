import { body } from "express-validator";
import { handleValidation } from "./validate.js";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const ALL_TYPES = [...IMAGE_TYPES, ...VIDEO_TYPES];

export const thumbnailPresignValidator = [
  body("fileName")
    .trim()
    .notEmpty()
    .withMessage("fileName is required")
    .isString()
    .withMessage("fileName must be a string"),
  body("contentType")
    .trim()
    .notEmpty()
    .withMessage("contentType is required")
    .custom((value, { req }) => {
      const kind = req.body?.kind || "thumbnail";
      if (kind === "thumbnail") {
        if (!IMAGE_TYPES.includes(value)) {
          throw new Error(
            `contentType must be one of: ${IMAGE_TYPES.join(", ")}`,
          );
        }
        return true;
      }
      if (kind === "header") {
        if (!ALL_TYPES.includes(value)) {
          throw new Error(
            `contentType must be one of: ${ALL_TYPES.join(", ")}`,
          );
        }
        return true;
      }
      throw new Error("kind must be thumbnail or header");
    }),
  body("kind")
    .optional()
    .isIn(["thumbnail", "header"])
    .withMessage("kind must be thumbnail or header"),
  handleValidation,
];
