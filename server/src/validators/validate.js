import { validationResult } from "express-validator";
import { badRequest, unprocessable } from "../utils/response.js";

const buildErrors = (result) =>
  result.array().map(({ path, msg, location }) => ({
    field: path,
    message: msg,
    location,
  }));

/** Runs after body()/param() chains and sends 400 if any failed */
export const handleValidation = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }
  return badRequest(res, "Validation failed", buildErrors(result));
};

/** Same as handleValidation but 422 (drip send / next-run / create-edit schedule rules). */
export const handleValidation422 = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }
  return unprocessable(res, "Validation failed", buildErrors(result));
};
