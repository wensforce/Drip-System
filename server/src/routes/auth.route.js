import { Router } from "express";
import {
  login,
  logout,
  me,
  refresh,
  register,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import {
  loginValidator,
  logoutValidator,
  refreshValidator,
  registerValidator,
} from "../validators/auth.validator.js";

const router = Router();

router.post("/register", registerValidator, register);
router.post("/login", loginValidator, login);
router.post("/refresh", refreshValidator, refresh);
router.post("/logout", logoutValidator, logout);
router.get("/me", authenticate, me);

export default router;
