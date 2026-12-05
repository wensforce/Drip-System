import { body, query } from "express-validator";
import {
  getScheduleConfig,
  isSendTimeInsideWindow,
  validateFixedSendTimesIncreasing,
} from "../services/dripSchedule.service.js";
import { idParam } from "./common.validator.js";
import { handleValidation, handleValidation422 } from "./validate.js";

export const getDripPreviewValidator = [
  ...idParam,
  query("language")
    .optional()
    .trim()
    .isString()
    .withMessage("language must be a string")
    .isLength({ max: 16 })
    .withMessage("language must be at most 16 characters"),
  handleValidation422,
];

const DRIP_STATUSES = ["PENDING", "APPROVED", "REJECTED", "DISABLED"];
const LEAD_STATUSES = ["deck_sent", "estimation_approval"];
/** Send-only: includes statuses that are never stored on Drip, only accepted on /send. */
const SEND_LEAD_STATUSES = [...LEAD_STATUSES, "agent_sent_estimate"];

const dayAnchorValidator = body("dayAnchor")
  .optional({ values: "null" })
  .custom((value) => {
    if (value === null || value === undefined || value === "") return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
      throw new Error("dayAnchor must be YYYY-MM-DD or null");
    }
    return true;
  });

const delayOverridesValidator = body("delayOverrides")
  .optional({ values: "null" })
  .custom((value) => {
    if (value === null || value === undefined) return true;
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new Error("delayOverrides must be an object or null");
    }
    return true;
  });

const stepValidators = [
  body("steps")
    .isArray({ min: 1 })
    .withMessage("At least one step is required"),
  body("steps.*.stepOrder")
    .isInt({ min: 1 })
    .withMessage("stepOrder must be an integer >= 1"),
  body("steps.*.type")
    .isIn(["fixed", "delayed"])
    .withMessage("type must be fixed or delayed"),
  body("steps.*.templateName")
    .trim()
    .notEmpty()
    .withMessage("templateName is required")
    .isString()
    .withMessage("templateName must be a string"),
  body("steps.*.delayMinutes")
    .optional({ values: "null" })
    .isInt({ min: 0 })
    .withMessage("delayMinutes must be an integer >= 0"),
  body("steps.*.dayNumber")
    .optional({ values: "null" })
    .isInt({ min: 1 })
    .withMessage("dayNumber must be an integer >= 1"),
  body("steps.*.sendTime")
    .optional({ values: "null" })
    .isISO8601()
    .withMessage("sendTime must be a valid ISO date"),
  body("steps.*.header").optional({ values: "null" }).isObject().withMessage("header must be an object"),
  body("steps.*.variables").optional({ values: "null" }),
  body("steps.*.askVars")
    .optional({ values: "null" })
    .custom((value) => {
      if (value === null || value === undefined) return true;
      if (!Array.isArray(value)) {
        throw new Error("askVars must be an array or null");
      }
      return true;
    }),
  body("steps.*.buttons").optional({ values: "null" }),
  body("steps.*.card")
    .optional({ values: "null" })
    .custom((value) => {
      if (value === null || value === undefined) return true;
      if (typeof value === "object") return true;
      throw new Error("card must be an object or array");
    }),
  body("steps.*.cards")
    .optional({ values: "null" })
    .custom((value) => {
      if (value === null || value === undefined) return true;
      if (Array.isArray(value) || typeof value === "object") return true;
      throw new Error("cards must be an object or array");
    }),
  body("steps").custom((steps) => {
    const orders = steps.map((s) => s.stepOrder);
    if (new Set(orders).size !== orders.length) {
      throw new Error("stepOrder values must be unique");
    }

    const config = getScheduleConfig();
    let currentDay = 1;
    for (const step of steps) {
      if (step.type === "delayed" && (step.delayMinutes === undefined || step.delayMinutes === null)) {
        throw new Error(`delayMinutes is required for delayed step (order ${step.stepOrder})`);
      }
      if (step.type === "fixed" && (step.dayNumber === undefined || step.dayNumber === null)) {
        throw new Error(`dayNumber is required for fixed step (order ${step.stepOrder})`);
      }

      const header = step.header;
      if (header && typeof header === "object") {
        const headerType = String(header.type || "").toUpperCase();
        if (headerType === "TEXT") {
          const ask = header.askVar != null && String(header.askVar).trim();
          const ph = String(header.placeholder ?? header.text ?? "").trim();
          if (!ask && !ph) {
            throw new Error(
              `TEXT header requires placeholder or askVar (step order ${step.stepOrder})`
            );
          }
        }
      }

      if (step.type === "fixed") {
        currentDay = Number(step.dayNumber) || currentDay;
        if (step.sendTime != null && !isSendTimeInsideWindow(step.sendTime, config)) {
          const start = `${String(config.windowStart.hour).padStart(2, "0")}:${String(config.windowStart.minute).padStart(2, "0")}`;
          const end = `${String(config.windowEnd.hour).padStart(2, "0")}:${String(config.windowEnd.minute).padStart(2, "0")}`;
          throw new Error(
            `FIXED sendTime must be inside sending window ${start}–${end} (step order ${step.stepOrder})`
          );
        }
      } else if (step.type === "delayed") {
        const day =
          step.dayNumber !== undefined && step.dayNumber !== null
            ? Number(step.dayNumber)
            : currentDay;
        if (day >= 2) {
          throw new Error(
            `delayed steps are only allowed on day 1 (step order ${step.stepOrder}); use fixed from day 2`
          );
        }
      }
    }

    const increasingErr = validateFixedSendTimesIncreasing(steps);
    if (increasingErr) throw new Error(increasingErr);

    return true;
  }),
];

const dripBodyValidators = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isString()
    .withMessage("Name must be a string")
    .isLength({ max: 200 })
    .withMessage("Name must be at most 200 characters"),
  body("description")
    .trim()
    .notEmpty()
    .withMessage("Description is required")
    .isString()
    .withMessage("Description must be a string"),
  body("thumbnail")
    .trim()
    .notEmpty()
    .withMessage("Thumbnail is required")
    .isString()
    .withMessage("Thumbnail must be a string"),
  body("productId")
    .trim()
    .notEmpty()
    .withMessage("productId is required")
    .isUUID()
    .withMessage("productId must be a valid UUID"),
  body("leadStatus")
    .trim()
    .notEmpty()
    .withMessage("leadStatus is required")
    .isIn(LEAD_STATUSES)
    .withMessage(`leadStatus must be one of: ${LEAD_STATUSES.join(", ")}`),
  ...stepValidators,
];

export const createDripValidator = [...dripBodyValidators, handleValidation422];

export const updateDripValidator = [...idParam, ...dripBodyValidators, handleValidation422];

export const getDripValidator = [...idParam, handleValidation];

export const deleteDripValidator = [...idParam, handleValidation];

export const dripActionValidator = [...idParam, handleValidation];

const listFilterValidators = [
  query("tag").optional().isString().withMessage("tag must be a string"),
  query("search").optional().isString().withMessage("search must be a string"),
  query("product")
    .optional()
    .trim()
    .isString()
    .withMessage("product must be a string")
    .isLength({ min: 1, max: 200 })
    .withMessage("product must be 1–200 characters"),
  query("leadStatus")
    .optional()
    .isIn(LEAD_STATUSES)
    .withMessage(`leadStatus must be one of: ${LEAD_STATUSES.join(", ")}`),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be an integer >= 1")
    .toInt(),
];

export const listDripsValidator = [
  query("status")
    .optional()
    .isIn(DRIP_STATUSES)
    .withMessage(`status must be one of: ${DRIP_STATUSES.join(", ")}`),
  ...listFilterValidators,
  handleValidation,
];

export const listApprovedDripsValidator = [
  ...listFilterValidators,
  handleValidation,
];

export const sendDripStepValidator = [
  body("dripId")
    .optional()
    .isUUID()
    .withMessage("dripId must be a valid UUID"),
  body("dripName")
    .optional()
    .trim()
    .isString()
    .withMessage("dripName must be a string")
    .isLength({ min: 1, max: 200 })
    .withMessage("dripName must be 1–200 characters"),
  body().custom((_, { req }) => {
    if (!req.body?.dripId && !req.body?.dripName) {
      throw new Error("dripId or dripName is required");
    }
    return true;
  }),
  body("mobile")
    .trim()
    .notEmpty()
    .withMessage("mobile is required")
    .isString()
    .withMessage("mobile must be a string")
    .isLength({ min: 10, max: 20 })
    .withMessage("mobile must be 10–20 characters"),
  body("leadId")
    .trim()
    .notEmpty()
    .withMessage("leadId is required")
    .isString()
    .withMessage("leadId must be a string")
    .isLength({ max: 50 })
    .withMessage("leadId must be at most 50 characters"),
  body("lastStepOrder")
    .optional()
    .isInt({ min: 0 })
    .withMessage("lastStepOrder must be an integer >= 0")
    .toInt(),
  body("timezone")
    .optional()
    .trim()
    .isString()
    .withMessage("timezone must be a string")
    .isLength({ max: 50 })
    .withMessage("timezone must be at most 50 characters"),
  body("language")
    .optional()
    .isIn(["en", "en_US", "en_GB", "pt_BR", "es", "id"])
    .withMessage("language must be a supported template language"),
  body("values")
    .optional()
    .custom((value) => {
      if (value == null) return true;
      if (Array.isArray(value)) {
        if (!value.every((v) => v == null || ["string", "number", "boolean"].includes(typeof v))) {
          throw new Error("values array items must be strings or numbers");
        }
        return true;
      }
      if (typeof value === "object") return true;
      throw new Error("values must be an array of placeholders (preferred) or an object");
    }),
  body("leadStatus")
    .trim()
    .notEmpty()
    .withMessage("leadStatus is required")
    .isIn(SEND_LEAD_STATUSES)
    .withMessage(`leadStatus must be one of: ${SEND_LEAD_STATUSES.join(", ")}`),
  dayAnchorValidator,
  delayOverridesValidator,
  handleValidation422,
];

export const calculateNextRunValidator = [
  body("dripId")
    .trim()
    .notEmpty()
    .withMessage("dripId is required")
    .isUUID()
    .withMessage("dripId must be a valid UUID"),
  body("leadId")
    .optional()
    .trim()
    .isString()
    .withMessage("leadId must be a string")
    .isLength({ max: 50 })
    .withMessage("leadId must be at most 50 characters"),
  body("leadStatus")
    .optional()
    .trim()
    .isIn(LEAD_STATUSES)
    .withMessage(`leadStatus must be one of: ${LEAD_STATUSES.join(", ")}`),
  body("timezone")
    .optional()
    .trim()
    .isString()
    .withMessage("timezone must be a string")
    .isLength({ max: 50 })
    .withMessage("timezone must be at most 50 characters"),
  body("lastStepOrder")
    .optional()
    .isInt({ min: 0 })
    .withMessage("lastStepOrder must be an integer >= 0")
    .toInt(),
  dayAnchorValidator,
  delayOverridesValidator,
  handleValidation422,
];
