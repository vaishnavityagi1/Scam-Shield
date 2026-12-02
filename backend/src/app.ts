import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes";
import healthRoutes from "./routes/health.routes";
import scanRoutes from "./routes/scan.routes";
import { requireDatabase } from "./middleware/database.middleware";

import {
  notFound,
  errorHandler
} from "./middleware/error.middleware";

const normalizeOrigin = (value: string): string | undefined => {
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;

  const urlValue = /^https?:\/\//i.test(trimmedValue)
    ? trimmedValue
    : `https://${trimmedValue}`;

  try {
    return new URL(urlValue).origin;
  } catch {
    return undefined;
  }
};

const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Security headers
app.use(helmet());

// Frontend connection
app.use(
  cors({
    origin(origin, callback) {
      // Render Blueprint references can be bare hostnames or full URLs.
      const configuredOrigins = (
        process.env.CLIENT_URL || "http://localhost:5173"
      )
        .split(",")
        .map(normalizeOrigin)
        .filter((value): value is string => Boolean(value));
      const isLocalDevelopmentOrigin =
        process.env.NODE_ENV !== "production" &&
        Boolean(origin && /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(origin));

      if (!origin || configuredOrigins.includes(origin) || isLocalDevelopmentOrigin) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ]
  })
);

// Request body parsing
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({
  extended: true,
  limit: "20kb"
}));

// API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

app.use("/api", apiLimiter);

// API routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", requireDatabase, authRoutes);
app.use("/api/scans", requireDatabase, scanRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

export default app;
