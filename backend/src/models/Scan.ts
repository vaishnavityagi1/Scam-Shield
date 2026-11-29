
import mongoose, { Document, Schema, Types } from "mongoose";
import type { RiskLevel, ScanType } from "../services/scan.service";

export interface IScan extends Document {
  userId: Types.ObjectId;
  type: ScanType;
  score: number;
  level: RiskLevel;
  signals: string[];
  explanation: string;
  recommendations: string[];
  fileName?: string;
  originalContent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const scanSchema = new Schema<IScan>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["message", "url", "email", "phone", "job", "marketplace"],
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    level: {
      type: String,
      enum: ["Very low", "Low", "Moderate", "High", "Critical"],
      required: true,
    },
    signals: {
      type: [String],
      required: true,
      validate: {
        validator: (signals: string[]) =>
          signals.length > 0 &&
          signals.length <= 20 &&
          signals.every((signal) => signal.length <= 200),
        message: "Scan signals are invalid",
      },
    },
    explanation: {
      type: String,
      required: true,
      maxlength: 1000,
    },
    recommendations: {
      type: [String],
      required: true,
      validate: {
        validator: (items: string[]) =>
          items.length > 0 &&
          items.length <= 10 &&
          items.every((item) => item.length <= 500),
        message: "Scan recommendations are invalid",
      },
    },
    fileName: {
      type: String,
      trim: true,
      maxlength: 255,
    },
    originalContent: {
      type: String,
      maxlength: 50_000,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

scanSchema.index({ userId: 1, createdAt: -1 });
scanSchema.index({ userId: 1, type: 1, level: 1, createdAt: -1 });

export const Scan = mongoose.model<IScan>("Scan", scanSchema);
