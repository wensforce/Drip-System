import { body } from "express-validator";
import { idParam } from "./common.validator.js";
import { handleValidation } from "./validate.js";

export const registerValidator = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Email must be valid")
    .normalizeEmail(),
  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isString()
    .withMessage("Password must be a string")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .matches(/[A-Za-z]/)
    .withMessage("Password must contain at least one letter")
    .matches(/\d/)
    .withMessage("Password must contain at least one number"),
  handleValidation,
];

export const loginValidator = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Email must be valid")
    .normalizeEmail(),
  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isString()
    .withMessage("Password must be a string"),
  handleValidation,
];

export const refreshValidator = [
  body("refreshToken")
    .optional({ values: "null" })
    .isString()
    .withMessage("Refresh token must be a string")
    .notEmpty()
    .withMessage("Refresh token cannot be empty"),
  body().custom((_, { req }) => {
    if (!req.body?.refreshToken && !req.cookies?.refreshToken) {
      throw new Error("Refresh token is required");
    }
    return true;
  }),
  handleValidation,
];

export const logoutValidator = [
  body("refreshToken")
    .optional({ nullable: true })
    .isString()
    .withMessage("Refresh token must be a string")
    .notEmpty()
    .withMessage("Refresh token cannot be empty"),
  handleValidation,
];

export const updateUserValidator = [
  ...idParam,
  body("email")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Email cannot be empty")
    .isEmail()
    .withMessage("Email must be valid")
    .normalizeEmail(),
  body("password")
    .optional()
    .isString()
    .withMessage("Password must be a string")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .matches(/[A-Za-z]/)
    .withMessage("Password must contain at least one letter")
    .matches(/\d/)
    .withMessage("Password must contain at least one number"),
  body().custom((_, { req }) => {
    if (!req.body?.email && !req.body?.password) {
      throw new Error("At least one of email or password is required");
    }
    return true;
  }),
  handleValidation,
];

export const getUserValidator = [...idParam, handleValidation];
