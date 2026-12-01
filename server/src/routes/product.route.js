import { Router } from "express";
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from "../controllers/product.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  createProductValidator,
  deleteProductValidator,
  getProductValidator,
  listProductsValidator,
  updateProductValidator,
} from "../validators/product.validator.js";

const router = Router();

const adminOrMarketing = authorize("admin", "marketing");
const adminOnly = authorize("admin");

router.post("/", authenticate, adminOnly, createProductValidator, createProduct);
router.get("/", authenticate, adminOrMarketing, listProductsValidator, listProducts);
router.get("/:id", authenticate, adminOrMarketing, getProductValidator, getProduct);
router.put("/:id", authenticate, adminOnly, updateProductValidator, updateProduct);
router.delete(
  "/:id",
  authenticate,
  adminOnly,
  deleteProductValidator,
  deleteProduct
);

export default router;
