import type { RequestHandler } from "express";
import mongoose from "mongoose";

export const requireDatabase: RequestHandler = (_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Database is temporarily unavailable. Please try again later.",
    });
  }

  next();
};
