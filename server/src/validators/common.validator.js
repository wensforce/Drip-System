import { param } from "express-validator";

export const idParam = [
  param("id")
    .trim()
    .notEmpty()
    .withMessage("Id is required")
    .isUUID()
    .withMessage("Id must be a valid UUID"),
];
