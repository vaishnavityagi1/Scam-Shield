import {
  Request,
  Response,
  NextFunction,
  ErrorRequestHandler
} from "express";

export const notFound = (
  req: Request,
  res: Response
) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
};

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next
) => {
  const errorDetails = error as {
    code?: unknown;
    message?: unknown;
    name?: unknown;
    status?: unknown;
    type?: unknown;
  };

  console.error("API Error:", {
    name:
      typeof errorDetails.name === "string"
        ? errorDetails.name
        : "UnknownError",
    status:
      typeof errorDetails.status === "number"
        ? errorDetails.status
        : undefined,
    code:
      typeof errorDetails.code === "number"
        ? errorDetails.code
        : undefined
  });

  if (
    errorDetails.status === 413 ||
    errorDetails.type === "entity.too.large"
  ) {
    return res.status(413).json({
      success: false,
      message: "Request body is too large"
    });
  }

  if (errorDetails.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body"
    });
  }

  if (errorDetails.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists"
    });
  }

  const statusCode =
    typeof errorDetails.status === "number" ? errorDetails.status : 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 || process.env.NODE_ENV === "production"
        ? "Internal server error"
        : typeof errorDetails.message === "string"
          ? errorDetails.message
          : "Something went wrong"
  });
};