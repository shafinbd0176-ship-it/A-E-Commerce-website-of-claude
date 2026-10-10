import cors from "cors";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { corsOrigins } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { adminRouter } from "./modules/admin/routes";
import { addressesRouter } from "./modules/addresses/routes";
import { authRouter } from "./modules/auth/routes";
import { cartRouter } from "./modules/cart/routes";
import { adminCategoriesRouter, categoriesRouter } from "./modules/categories/routes";
import { healthRouter } from "./modules/health/routes";
import { ordersRouter } from "./modules/orders/routes";
import { adminProductsRouter } from "./modules/products/admin.routes";
import { productsRouter } from "./modules/products/routes";
import { adminReviewsRouter, reviewsRouter } from "./modules/reviews/routes";
import { adminSupportRouter, supportRouter } from "./modules/support/routes";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // behind nginx/load balancer, so rate limits see the real client IP
  app.use(helmet());
  app.use(cors({ origin: corsOrigins, credentials: false }));
  app.use(express.json({ limit: "100kb" }));
  app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/cart", cartRouter);
  app.use("/api/addresses", addressesRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/reviews", reviewsRouter);
  app.use("/api/support", supportRouter);

  app.use("/api/admin/products", adminProductsRouter);
  app.use("/api/admin/categories", adminCategoriesRouter);
  app.use("/api/admin/reviews", adminReviewsRouter);
  app.use("/api/admin/support", adminSupportRouter);
  app.use("/api/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
