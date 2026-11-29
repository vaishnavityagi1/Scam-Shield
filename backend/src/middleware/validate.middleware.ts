import {
  Request,
  Response,
  NextFunction
} from "express";

import { ZodSchema } from "zod";

export const validateBody = (schema: ZodSchema) => {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.flatten()
      });
    }

    req.body = result.data;

    next();
  };
};

export const validateQuery = (schema: ZodSchema) => {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.flatten()
      });
    }

    res.locals.validatedQuery = result.data;
    next();
  };
};