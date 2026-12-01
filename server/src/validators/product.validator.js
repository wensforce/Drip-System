import { body, query } from "express-validator";
import { idParam } from "./common.validator.js";
import { handleValidation, handleValidation422 } from "./validate.js";

const productBodyValidators = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isString()
    .withMessage("Name must be a string")
    .isLength({ max: 200 })
    .withMessage("Name must be at most 200 characters"),
  body("description")
    .optional({ values: "null" })
    .custom((value) => {
      if (value === null || value === undefined) return true;
      if (typeof value !== "string") {
        throw new Error("Description must be a string or null");
      }
      return true;
    }),
];

export const createProductValidator = [
  ...productBodyValidators,
  handleValidation422,
];

export const updateProductValidator = [
  ...idParam,
  ...productBodyValidators,
  handleValidation422,
];

export const getProductValidator = [...idParam, handleValidation];

export const deleteProductValidator = [...idParam, handleValidation];

export const listProductsValidator = [
  query("search").optional().isString().withMessage("search must be a string"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be an integer >= 1")
    .toInt(),
  handleValidation,
];
