import { forbidden, unauthorized } from "../utils/response.js";
import { verifyAccessToken } from "../utils/tokens.js";

export const authenticate = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return unauthorized(res, "Access token required");
  }

  const token = header.slice(7);

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.id, email: payload.email, role: payload.role };
    return next();
  } catch {
    return unauthorized(res, "Invalid or expired access token");
  }
};

/** Restrict route to one or more roles (case-insensitive). Use after authenticate. */
export const authorize = (...roles) => {
  const allowed = roles.map((role) => role.toLowerCase());

  return (req, res, next) => {
    const userRole = req.user?.role?.toLowerCase();
    if (!userRole || !allowed.includes(userRole)) {
      return forbidden(res, "Insufficient permissions");
    }
    return next();
  };
};

/** Protect route with env API key via `x-api-key` header. */
export const apiKeyAuth = (req, res, next) => {
  const expected = process.env.DRIP_API_KEY;
  if (!expected) {
    return unauthorized(res, "API key is not configured");
  }

  const provided = req.headers["x-api-key"];
  if (!provided || provided !== expected) {
    return unauthorized(res, "Invalid or missing API key");
  }

  return next();
};
