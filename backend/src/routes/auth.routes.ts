
import { Router } from "express";

import {
  register,
  login,
  getMe
} from "../controllers/auth.controller";

import { protect } from "../middleware/auth.middleware";
import { authRateLimiter } from "../middleware/authRateLimit.middleware";
import { validateBody } from "../middleware/validate.middleware";

import {
  registerSchema,
  loginSchema
} from "../schemas/auth.schema";

const router = Router();

router.post(
  "/register",
  authRateLimiter,
  validateBody(registerSchema),
  register
);

router.post(
  "/login",
  authRateLimiter,
  validateBody(loginSchema),
  login
);

router.get(
  "/me",
  protect,
  getMe
);

export default router;
