import { Router } from "express";
import {
  createScan,
  deleteScan,
  getScanById,
  getScanHistory,
  getScanSummary,
} from "../controllers/scan.controller";
import { protect } from "../middleware/auth.middleware";
import { validateBody, validateQuery } from "../middleware/validate.middleware";
import {
  createScanSchema,
  scanHistoryQuerySchema,
} from "../schemas/scan.schema";

const router = Router();

router.use(protect);

router.post("/", validateBody(createScanSchema), createScan);
router.get("/", validateQuery(scanHistoryQuerySchema), getScanHistory);
router.get("/summary", getScanSummary);
router.get("/:id", getScanById);
router.delete("/:id", deleteScan);

export default router;
