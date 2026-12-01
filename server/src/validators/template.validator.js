import { body, query } from "express-validator";
import { handleValidation } from "./validate.js";

const TEMPLATE_STATUSES = ["APPROVED", "REJECTED", "PENDING", "PAUSED", "ALL"];
const TEMPLATE_CATEGORIES = ["MARKETING", "UTILITY"];
const HEADER_FORMATS = ["TEXT", "IMAGE", "VIDEO", "DOCUMENT"];
const BUTTON_TYPES = [
  "QUICK_REPLY",
  "URL",
  "PHONE_NUMBER",
  "VOICE_CALL",
  "REQUEST_CONTACT_INFO",
  "COPY_CODE",
];

export const resolveTemplatesValidator = [
  body("names")
    .isArray({ min: 1 })
    .withMessage("names must be a non-empty array"),
  body("names.*")
    .trim()
    .notEmpty()
    .withMessage("each name must be a non-empty string")
    .isString()
    .withMessage("each name must be a string")
    .isLength({ max: 512 })
    .withMessage("each name must be at most 512 characters"),
  body("language")
    .optional()
    .isString()
    .withMessage("language must be a string"),
  body("status")
    .optional()
    .isIn(TEMPLATE_STATUSES)
    .withMessage("status must be APPROVED, REJECTED, PENDING, PAUSED, or ALL"),
  handleValidation,
];

export const listTemplatesValidator = [
  query("status")
    .optional()
    .trim()
    .customSanitizer((value) => String(value || "").toUpperCase())
    .isIn(TEMPLATE_STATUSES)
    .withMessage("status must be ALL, APPROVED, PENDING, REJECTED, or PAUSED"),
  query("search")
    .optional()
    .trim()
    .isString()
    .withMessage("search must be a string")
    .isLength({ max: 200 })
    .withMessage("search must be at most 200 characters"),
  query("language")
    .optional()
    .trim()
    .isString()
    .withMessage("language must be a string"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be an integer >= 1")
    .toInt(),
  query("pageSize")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("pageSize must be an integer between 1 and 100")
    .toInt(),
  handleValidation,
];

export const createTemplateValidator = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("name is required")
    .isLength({ max: 512 })
    .withMessage("name must be at most 512 characters")
    .matches(/^[a-z0-9_]+$/)
    .withMessage("name must be lowercase letters, numbers, and underscores only")
    .custom((value) => {
      if (!String(value).startsWith("drip_")) {
        throw new Error('name must start with "drip_"');
      }
      return true;
    }),
  body("language")
    .trim()
    .notEmpty()
    .withMessage("language is required")
    .isString()
    .withMessage("language must be a string"),
  body("category")
    .trim()
    .notEmpty()
    .withMessage("category is required")
    .customSanitizer((value) => String(value || "").toUpperCase())
    .isIn(TEMPLATE_CATEGORIES)
    .withMessage("category must be MARKETING or UTILITY"),
  body("allowCategoryUpdate")
    .optional()
    .isBoolean()
    .withMessage("allowCategoryUpdate must be a boolean")
    .toBoolean(),
  body("wabaNumbers")
    .optional()
    .isArray()
    .withMessage("wabaNumbers must be an array"),
  body("wabaNumbers.*")
    .optional()
    .isString()
    .withMessage("each wabaNumber must be a string")
    .isLength({ min: 10, max: 15 })
    .withMessage("each wabaNumber must be 10–15 characters"),
  body("components")
    .exists()
    .withMessage("components is required")
    .isObject()
    .withMessage("components must be an object"),
  body("components.body")
    .exists()
    .withMessage("components.body is required")
    .isObject()
    .withMessage("components.body must be an object"),
  body("components.body.text")
    .trim()
    .notEmpty()
    .withMessage("components.body.text is required")
    .isLength({ max: 1024 })
    .withMessage("components.body.text must be at most 1024 characters"),
  body("components.body.example")
    .optional()
    .isObject()
    .withMessage("components.body.example must be an object"),
  body("components.header")
    .optional()
    .isObject()
    .withMessage("components.header must be an object"),
  body("components.header.format")
    .optional()
    .customSanitizer((value) => String(value || "").toUpperCase())
    .isIn(HEADER_FORMATS)
    .withMessage("header.format must be TEXT, IMAGE, VIDEO, or DOCUMENT"),
  body("components.footer")
    .optional()
    .isObject()
    .withMessage("components.footer must be an object"),
  body("components.footer.text")
    .optional()
    .isString()
    .isLength({ max: 60 })
    .withMessage("footer.text must be at most 60 characters"),
  body("components.buttons")
    .optional()
    .isArray()
    .withMessage("components.buttons must be an array"),
  body("components.buttons.*.type")
    .optional()
    .customSanitizer((value) => String(value || "").toUpperCase())
    .isIn(BUTTON_TYPES)
    .withMessage(`button type must be one of: ${BUTTON_TYPES.join(", ")}`),
  body("components.carousel")
    .optional()
    .isObject()
    .withMessage("components.carousel must be an object"),
  body("components.carousel.cards")
    .optional()
    .isArray({ min: 1, max: 10 })
    .withMessage("carousel.cards must be an array with 1–10 cards"),
  body().custom((_, { req }) => {
    const components = req.body?.components;
    if (!components || typeof components !== "object") return true;

    const hasCarousel = Boolean(components.carousel);
    if (hasCarousel) {
      if (req.body.category && String(req.body.category).toUpperCase() !== "MARKETING") {
        throw new Error("carousel templates must use category MARKETING");
      }
      if (components.header || components.footer || components.buttons) {
        throw new Error(
          "carousel templates cannot include top-level header, footer, or buttons"
        );
      }
    }

    const header = components.header;
    if (header && typeof header === "object") {
      const format = String(header.format || "").toUpperCase();
      if (["IMAGE", "VIDEO", "DOCUMENT"].includes(format) && !header?.example?.link) {
        throw new Error("media headers require components.header.example.link");
      }
    }

    return true;
  }),
  handleValidation,
];
