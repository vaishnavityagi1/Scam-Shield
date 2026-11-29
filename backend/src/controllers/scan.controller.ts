
import { Response, NextFunction } from "express";
import { FilterQuery, Types } from "mongoose";
import { AuthRequest } from "../middleware/auth.middleware";
import { Scan, IScan } from "../models/Scan";
import {
  createScanSchema,
  scanHistoryQuerySchema,
} from "../schemas/scan.schema";
import {
  analyzeScan,
  RiskLevel,
  ScanType,
} from "../services/scan.service";

type RiskFilter = "low" | "medium" | "high";

interface ScanResponse {
  id: string;
  type: ScanType;
  score: number;
  level: RiskLevel;
  signals: string[];
  signalCount: number;
  explanation: string;
  recommendations: string[];
  fileName?: string;
  originalContent?: string;
  isPdf: boolean;
  createdAt: string;
}

function getUserId(req: AuthRequest, res: Response): Types.ObjectId | null {
  if (!req.userId || !Types.ObjectId.isValid(req.userId)) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return null;
  }

  return new Types.ObjectId(req.userId);
}

function toScanResponse(
  scan: IScan,
  includeOriginalContent = false
): ScanResponse {
  return {
    id: scan.id,
    type: scan.type,
    score: scan.score,
    level: scan.level,
    signals: scan.signals,
    signalCount: scan.signals.length,
    explanation: scan.explanation,
    recommendations: scan.recommendations,
    ...(scan.fileName ? { fileName: scan.fileName } : {}),
    ...(includeOriginalContent && scan.originalContent !== undefined
      ? { originalContent: scan.originalContent }
      : {}),
    isPdf: Boolean(scan.fileName),
    createdAt: scan.createdAt.toISOString(),
  };
}

function getRiskLevels(risk: RiskFilter): RiskLevel[] {
  if (risk === "low") return ["Very low", "Low"];
  if (risk === "medium") return ["Moderate"];
  return ["High", "Critical"];
}

function isValidRecordId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}

export const createScan = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const userId = getUserId(req, res);
  if (!userId) return;

  try {
    const body = createScanSchema.parse(req.body);
    const analysis = analyzeScan(body.type, body.text);

    const scan = await Scan.create({
      userId,
      type: body.type,
      ...analysis,
      fileName: body.fileName,
      ...(body.saveOriginalContent
        ? { originalContent: body.text }
        : {}),
    });

    return res.status(201).json({
      success: true,
      scan: toScanResponse(scan),
    });
  } catch (error) {
    next(error);
  }
};

export const getScanHistory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const userId = getUserId(req, res);
  if (!userId) return;

  try {
    const { page, limit, q, type, risk } = scanHistoryQuerySchema.parse(
      req.query
    );
    const filter: FilterQuery<IScan> = { userId };

    if (type) filter.type = type;
    if (risk) filter.level = { $in: getRiskLevels(risk) };

    if (q) {
      const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchPattern = new RegExp(escapedQuery, "i");
      filter.$or = [
        { type: searchPattern },
        { level: searchPattern },
        { fileName: searchPattern },
        { signals: searchPattern },
        { explanation: searchPattern },
        { recommendations: searchPattern },
      ];
    }

    const [scans, total] = await Promise.all([
      Scan.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Scan.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      records: scans.map((scan) => toScanResponse(scan)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getScanSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const userId = getUserId(req, res);
  if (!userId) return;

  try {
    const sevenDayStart = new Date();
    sevenDayStart.setUTCHours(0, 0, 0, 0);
    sevenDayStart.setUTCDate(sevenDayStart.getUTCDate() - 6);

    const [summaryRows, activity] = await Promise.all([
      Scan.aggregate<{
        totalScans: number;
        highRisk: number;
        lastSevenDays: number;
        averageScore: number;
        pdfScans: number;
        low: number;
        medium: number;
        high: number;
      }>([
        { $match: { userId } },
        {
          $group: {
            _id: null,
            totalScans: { $sum: 1 },
            highRisk: {
              $sum: {
                $cond: [{ $in: ["$level", ["High", "Critical"]] }, 1, 0],
              },
            },
            lastSevenDays: {
              $sum: {
                $cond: [{ $gte: ["$createdAt", sevenDayStart] }, 1, 0],
              },
            },
            averageScore: { $avg: "$score" },
            pdfScans: {
              $sum: {
                $cond: [{ $ne: [{ $ifNull: ["$fileName", null] }, null] }, 1, 0],
              },
            },
            low: {
              $sum: {
                $cond: [{ $in: ["$level", ["Very low", "Low"]] }, 1, 0],
              },
            },
            medium: {
              $sum: {
                $cond: [{ $eq: ["$level", "Moderate"] }, 1, 0],
              },
            },
            high: {
              $sum: {
                $cond: [{ $in: ["$level", ["High", "Critical"]] }, 1, 0],
              },
            },
          },
        },
        { $project: { _id: 0 } },
      ]),
      Scan.aggregate<{ _id: string; count: number }>([
        {
          $match: {
            userId,
            createdAt: { $gte: sevenDayStart },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "UTC",
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const summary = summaryRows[0];

    return res.status(200).json({
      success: true,
      summary: {
        totalScans: summary?.totalScans ?? 0,
        highRisk: summary?.highRisk ?? 0,
        lastSevenDays: summary?.lastSevenDays ?? 0,
        pdfScans: summary?.pdfScans ?? 0,
        averageScore:
          summary?.averageScore === undefined
            ? null
            : Math.round(summary.averageScore),
        riskDistribution: {
          low: summary?.low ?? 0,
          medium: summary?.medium ?? 0,
          high: summary?.high ?? 0,
        },
        activityByDay: activity.map(({ _id, count }) => ({
          date: _id,
          count,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getScanById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const userId = getUserId(req, res);
  if (!userId) return;

  if (!isValidRecordId(req.params.id)) {
    return res.status(404).json({
      success: false,
      message: "Scan not found",
    });
  }

  try {
    const scan = await Scan.findOne({
      _id: new Types.ObjectId(req.params.id),
      userId,
    }).select("+originalContent");

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found",
      });
    }

    return res.status(200).json({
      success: true,
      scan: toScanResponse(scan, true),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteScan = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const userId = getUserId(req, res);
  if (!userId) return;

  if (!isValidRecordId(req.params.id)) {
    return res.status(404).json({
      success: false,
      message: "Scan not found",
    });
  }

  try {
    const deletedScan = await Scan.findOneAndDelete({
      _id: new Types.ObjectId(req.params.id),
      userId,
    });

    if (!deletedScan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Scan deleted",
    });
  } catch (error) {
    next(error);
  }
};
