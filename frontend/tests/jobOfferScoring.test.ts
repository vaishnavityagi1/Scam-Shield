import { describe, expect, it } from "vitest";
import { analyzeScan } from "../../backend/src/services/scan.service";
import { analyzeJobOffer } from "../src/services/scanAnalysis";

const suspiciousOffer =
  "Pay a ₹1,499 processing fee within 30 minutes to secure this job offer.";
const ordinaryOffer =
  "You have been selected for the QA Analyst role. This role lets you work from home and offers a salary of ₹80,000 per month. No application fee is required; please reply within 5 business days.";
const unrealisticOffer =
  "No experience required. Earn easy money daily with a guaranteed salary.";

const analyzers = [
  {
    name: "guest scanner",
    run: (text: string) => {
      const result = analyzeJobOffer(text);
      return { ...result, recommendations: [result.recommendation] };
    },
  },
  {
    name: "authenticated scanner",
    run: (text: string) => analyzeScan("job", text),
  },
];

describe.each(analyzers)("$name job-offer scoring", ({ run }) => {
  it("raises an applicant processing fee with a short deadline above Low", () => {
    const result = run(suspiciousOffer);

    expect(result.score).toBe(65);
    expect(result.level).toBe("High");
    expect(result.signals).toEqual(
      expect.arrayContaining([
        "Payment or money-related request",
        "Urgent deadline or pressure in job offer",
        "Job-related upfront fee request",
      ])
    );
    expect(result.explanation).toMatch(/warning sign/i);
    expect(result.explanation).toMatch(/not proof of fraud/i);
    expect(result.recommendations[0]).toMatch(/do not pay/i);
  });

  it("does not treat salary, remote work, selection, or a waived fee as scam signals", () => {
    const result = run(ordinaryOffer);

    expect(result.score).toBe(0);
    expect(result.level).toBe("Very low");
    expect(result.signals).toEqual(["No common suspicious patterns detected"]);
  });

  it("flags implausible income promises without treating them as proof of fraud", () => {
    const result = run(unrealisticOffer);

    expect(result.score).toBe(25);
    expect(result.level).toBe("Low");
    expect(result.signals).toEqual(
      expect.arrayContaining([
        "Unusually attractive job claims",
        "Guaranteed employment or salary claim",
      ])
    );
    expect(result.explanation).toMatch(/warrant independent verification/i);
    expect(result.explanation).toMatch(/do not prove fraud/i);
  });

  it.each(["registration fee", "upfront payment"])(
    "recognizes a job-related %s request",
    (feeTerm) => {
      const result = run(`Pay a ₹1,499 ${feeTerm} before joining.`);

      expect(result.score).toBe(50);
      expect(result.level).toBe("Moderate");
      expect(result.signals).toContain("Job-related upfront fee request");
    }
  );
});
