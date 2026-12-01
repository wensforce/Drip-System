import { param, query } from "express-validator";
import { idParam } from "./common.validator.js";
import { handleValidation } from "./validate.js";

const LOG_STATUSES = ["PENDING", "SENT", "FAILED", "SKIPPED"];

const listFilterValidators = [
  query("status")
    .optional()
    .isIn(LOG_STATUSES)
    .withMessage(`status must be one of: ${LOG_STATUSES.join(", ")}`),
  query("search")
    .optional()
    .isString()
    .withMessage("search must be a string"),
  query("leadId")
    .optional()
    .isString()
    .withMessage("leadId must be a string"),
  query("mobile")
    .optional()
    .isString()
    .withMessage("mobile must be a string"),
  query("templateName")
    .optional()
    .isString()
    .withMessage("templateName must be a string"),
  query("stepOrder")
    .optional()
    .isInt({ min: 1 })
    .withMessage("stepOrder must be an integer >= 1")
    .toInt(),
  query("from")
    .optional()
    .isISO8601()
    .withMessage("from must be a valid ISO date"),
  query("to")
    .optional()
    .isISO8601()
    .withMessage("to must be a valid ISO date"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be an integer >= 1")
    .toInt(),
];

export const listDripLogsValidator = [
  query("dripId")
    .optional()
    .isUUID()
    .withMessage("dripId must be a valid UUID"),
  ...listFilterValidators,
  handleValidation,
];

export const listDripLogsByDripValidator = [
  ...idParam,
  ...listFilterValidators,
  handleValidation,
];

export const getDripLogValidator = [
  param("id")
    .notEmpty()
    .withMessage("Id is required")
    .isInt({ min: 1 })
    .withMessage("Id must be a positive integer")
    .toInt(),
  handleValidation,
];
