
import { z } from "zod";
import { scanTypes } from "../services/scan.service";

export const MAX_SCAN_TEXT_LENGTH = 50_000;

const pdfFileNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(
    /^[^\\/:*?"<>|\u0000-\u001f\u007f]+\.pdf$/i,
    "Filename must be a plain PDF filename"
  );

export const createScanSchema = z
  .object({
    type: z.enum(scanTypes),
    text: z
      .string()
      .trim()
      .min(1, "Enter content to analyze")
      .max(
        MAX_SCAN_TEXT_LENGTH,
        `Content must be ${MAX_SCAN_TEXT_LENGTH} characters or fewer`
      ),
    fileName: pdfFileNameSchema.optional(),
    saveOriginalContent: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.fileName && value.type !== "job") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "PDF files can only be used with job offer scans",
        path: ["fileName"],
      });
    }
  });

export const scanHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).default(""),
    type: z.enum(scanTypes).optional(),
    risk: z.enum(["low", "medium", "high"]).optional(),
  })
  .strict();
