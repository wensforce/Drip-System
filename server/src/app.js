import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.route.js";
import dripRoutes from "./routes/drip.route.js";
import dripLogRoutes from "./routes/dripLog.route.js";
import productRoutes from "./routes/product.route.js";
import templateRoutes from "./routes/template.route.js";
import uploadRoutes from "./routes/upload.route.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "../public");

const app = express();

// app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/drips", dripRoutes);
app.use("/api/v1/drip-logs", dripLogRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/templates", templateRoutes);
app.use("/api/v1/uploads", uploadRoutes);

app.use(express.static(publicDir));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

export default app;
