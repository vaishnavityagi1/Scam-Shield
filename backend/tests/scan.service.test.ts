import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analyzeScan,
  riskLevels,
  scanTypes,
  type ScanType,
} from "../src/services/scan.service";

const scanCases: Array<{
  type: ScanType;
  suspiciousInput: string;
  harmlessInput: string;
  expectedSignal: string;
}> = [
  {
    type: "message",
    suspiciousInput:
      "URGENT: Your account will be suspended today. Click here to verify your account with your OTP immediately: http://bank-alert.example.invalid",
    harmlessInput:
      "The community center is open from 9 a.m. to 5 p.m. on weekdays. Please call the front desk if you need directions.",
    expectedSignal: "Sensitive information or account verification request",
  },
  {
    type: "url",
    suspiciousInput: "http://bit.ly/claim",
    harmlessInput: "https://www.example.org/store/item",
    expectedSignal: "URL uses a shortened link",
  },
  {
    type: "email",
    suspiciousInput:
      "Dear customer, your account will be suspended today. Verify your identity immediately using this link: http://account-verification.example.invalid",
    harmlessInput:
      "Hi Maya, your appointment with Dr. Shah is confirmed for Tuesday at 10:00 a.m. Please arrive 10 minutes early.",
    expectedSignal: "Generic greeting commonly used in bulk emails",
  },
  {
    type: "phone",
    suspiciousInput: "123-45",
    harmlessInput: "+91 98765 43210",
    expectedSignal: "Number does not match standard Indian mobile format",
  },
  {
    type: "job",
    suspiciousInput:
      "Remote data-entry role: no experience required, earn daily, pay a registration fee to secure a guaranteed salary within 30 minutes.",
    harmlessInput:
      "Software engineer role at Acme includes published responsibilities, a clear interview process, and compensation shared during the first interview.",
    expectedSignal: "Job-related upfront fee request",
  },
  {
    type: "marketplace",
    suspiciousInput:
      "Urgent buyer wants me to scan a QR code to receive money; pay first outside the platform.",
    harmlessInput:
      "Used oak desk in good condition. Pickup near downtown this Saturday; message me if interested.",
    expectedSignal: "Potential suspicious payment instruction",
  },
];

function assertCompleteAnalysis(
  type: ScanType,
  input: string
): ReturnType<typeof analyzeScan> {
  const result = analyzeScan(type, input);

  assert.equal(typeof result.score, "number");
  assert.ok(Number.isFinite(result.score));
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.ok(riskLevels.includes(result.level));
  assert.ok(result.signals.length > 0);
  assert.ok(result.signals.every((signal) => signal.trim().length > 0));
  assert.ok(result.explanation.trim().length > 0);
  assert.ok(result.recommendations.length > 0);
  assert.ok(
    result.recommendations.every(
      (recommendation) => recommendation.trim().length > 0
    )
  );

  return result;
}

assert.deepEqual(
  scanCases.map(({ type }) => type),
  scanTypes,
  "every scan category should have a test case"
);

for (const { type, suspiciousInput, harmlessInput, expectedSignal } of scanCases) {
  test(`${type} scans return complete, bounded results`, () => {
    const suspiciousResult = assertCompleteAnalysis(type, suspiciousInput);
    const harmlessResult = assertCompleteAnalysis(type, harmlessInput);

    assert.ok(
      suspiciousResult.score > harmlessResult.score,
      "the suspicious example should score higher than the harmless example"
    );
    assert.ok(suspiciousResult.signals.includes(expectedSignal));
  });
}
