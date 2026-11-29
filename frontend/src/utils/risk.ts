export const riskBands = [
  {
    level: "Very low",
    min: 0,
    max: 20,
    range: "0–20",
    scaleClass: "safe",
    resultClass: "low",
  },
  {
    level: "Low",
    min: 21,
    max: 40,
    range: "21–40",
    scaleClass: "low",
    resultClass: "low",
  },
  {
    level: "Moderate",
    min: 41,
    max: 60,
    range: "41–60",
    scaleClass: "moderate",
    resultClass: "medium",
  },
  {
    level: "High",
    min: 61,
    max: 80,
    range: "61–80",
    scaleClass: "high",
    resultClass: "high",
  },
  {
    level: "Critical",
    min: 81,
    max: 100,
    range: "81–100",
    scaleClass: "critical",
    resultClass: "high",
  },
] as const;

export type RiskLevel = (typeof riskBands)[number]["level"];

export function getRiskBand(score: number) {
  const band = riskBands.find(({ min, max }) => score >= min && score <= max);

  if (!band) {
    throw new RangeError("Risk score must be between 0 and 100.");
  }

  return band;
}

export function getRiskBandForLevel(level: RiskLevel) {
  const band = riskBands.find((riskBand) => riskBand.level === level);

  if (!band) {
    throw new RangeError(`Unknown risk level: ${level}`);
  }

  return band;
}
