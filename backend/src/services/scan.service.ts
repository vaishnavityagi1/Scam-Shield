
export const scanTypes = [
  "message",
  "url",
  "email",
  "phone",
  "job",
  "marketplace",
] as const;

export type ScanType = (typeof scanTypes)[number];

export const riskLevels = [
  "Very low",
  "Low",
  "Moderate",
  "High",
  "Critical",
] as const;

export type RiskLevel = (typeof riskLevels)[number];

export interface ScanAnalysis {
  score: number;
  level: RiskLevel;
  signals: string[];
  explanation: string;
  recommendations: string[];
}

interface MessageAnalysisOptions {
  jobOffer?: boolean;
  jobFeeRequest?: boolean;
}

const jobFeeTerms = [
  "processing fee",
  "registration fee",
  "application fee",
  "joining fee",
  "training fee",
  "interview fee",
  "placement fee",
  "recruitment fee",
  "verification fee",
  "security deposit",
  "upfront fee",
  "upfront payment",
  "advance payment",
];

function hasRequestedJobFee(message: string): boolean {
  return jobFeeTerms.some((term) => {
    let index = message.indexOf(term);

    while (index >= 0) {
      const precedingText = message.slice(Math.max(0, index - 40), index);
      const followingText = message.slice(
        index + term.length,
        index + term.length + 32
      );

      const negatedBefore =
        /\b(?:no|without|not|never|free)\s+(?:(?:an?|any)\s+)?$/i.test(
          precedingText
        ) ||
        /\b(?:do|does|did)\s+not\s+require\s+(?:(?:an?|any)\s+)?$/i.test(
          precedingText
        );

      const negatedAfter =
        /^\s*(?:(?:is|are|was|were|will be)\s+)?(?:not\s+(?:required|charged|payable)|waived|free|optional)\b/i.test(
          followingText
        );

      if (!negatedBefore && !negatedAfter) return true;

      index = message.indexOf(term, index + term.length);
    }

    return false;
  });
}

function hasShortJobDeadline(message: string): boolean {
  const match = message.match(
    /\b(?:within|in)\s+(\d{1,3})\s*(minutes?|mins?|hours?|hrs?)\b|\b(\d{1,3})\s*[- ]\s*(minutes?|mins?|hours?|hrs?)\s+(?:deadline|to\s+(?:accept|pay|confirm|secure))\b/i
  );

  if (!match) return false;

  const amount = Number(match[1] ?? match[3]);
  const unit = (match[2] ?? match[4]).toLowerCase();

  return unit.startsWith("min") ? amount <= 60 : amount <= 24;
}

function getRiskLevel(score: number): RiskLevel {
  if (score <= 20) return "Very low";
  if (score <= 40) return "Low";
  if (score <= 60) return "Moderate";
  if (score <= 80) return "High";
  return "Critical";
}

function getRiskClass(score: number): "low" | "medium" | "high" {
  if (score <= 40) return "low";
  if (score <= 60) return "medium";
  return "high";
}

function analyzeMessage(
  message: string,
  options: MessageAnalysisOptions = {}
): ScanAnalysis {
  const text = message.toLowerCase();
  let score = 0;
  const signals: string[] = [];

  const urgencyWords = [
    "urgent",
    "immediately",
    "act now",
    "right now",
    "limited time",
    "last chance",
    "quickly",
    "hurry",
    "within",
    "expires",
    "today",
    "turant",
    "abhi",
    "jaldi",
  ];

  // Delivery-related pressure is counted only when delivery context exists.
  const hasDeliveryContext =
    /\b(?:parcel|package|delivery|shipment|courier)\b/i.test(text);

  const hasDeliveryPressure =
    hasDeliveryContext &&
    /\b(?:on hold|held|avoid cancellation|cancellation|cancelled|canceled)\b/i.test(
      text
    );

  if (
    urgencyWords.some(
      (word) => !(options.jobOffer && word === "within") && text.includes(word)
    ) ||
    (options.jobOffer && hasShortJobDeadline(text)) ||
    hasDeliveryPressure
  ) {
    score += 15;

    signals.push(
      options.jobOffer
        ? "Urgent deadline or pressure in job offer"
        : "Urgency or pressure to act quickly"
    );
  }

  const paymentWords = [
    "payment",
    "pay",
    "processing fee",
    "registration fee",
    "advance",
    "deposit",
    "transfer",
    "upi",
    "gift card",
    "bank transfer",
    "send money",
    "money",
    "₹",
    "rs ",
  ];

  const hasPaymentRequest = options.jobOffer
    ? Boolean(options.jobFeeRequest) ||
      [
        "pay",
        "transfer",
        "upi",
        "gift card",
        "bank transfer",
        "send money",
      ].some((word) => text.includes(word))
    : paymentWords.some((word) => text.includes(word));

  if (hasPaymentRequest) {
    score += 25;
    signals.push("Payment or money-related request");
  }

  const rewardWords = [
    "won",
    "winner",
    "reward",
    "prize",
    "lottery",
    "gift",
    "selected",
    "cashback",
    "free reward",
    "congratulations",
  ];

  if (
    rewardWords.some(
      (word) =>
        !(options.jobOffer && word === "selected") && text.includes(word)
    )
  ) {
    score += 15;
    signals.push("Unexpected prize or reward claim");
  }

  const linkWords = [
    "click",
    "click here",
    "link below",
    "this link",
    "through this link",
    "visit this link",
    "http",
    "www.",
  ];

  if (linkWords.some((word) => text.includes(word))) {
    score += 20;
    signals.push("Link or request to visit a website");
  }

  const sensitiveWords = [
    "otp",
    "password",
    "pin",
    "cvv",
    "bank details",
    "account details",
    "verification code",
    "verify your account",
    "personal details",
    "personal information",
  ];

  if (sensitiveWords.some((word) => text.includes(word))) {
    score += 25;
    signals.push("Sensitive information or account verification request");
  }

  const threatWords = [
    "blocked",
    "suspend",
    "suspended",
    "legal action",
    "arrest",
    "penalty",
    "fine",
    "account will be closed",
  ];

  if (threatWords.some((word) => text.includes(word))) {
    score += 15;
    signals.push("Threat or account-related warning");
  }

  const secrecyWords = [
    "don't share",
    "do not share",
    "keep it secret",
    "secret",
    "confidential",
  ];

  if (secrecyWords.some((word) => text.includes(word))) {
    score += 10;
    signals.push("Request to keep information secret");
  }

  score = Math.min(score, 100);

  const level = getRiskLevel(score);
  let explanation: string;
  let recommendation: string;

  if (level === "High" || level === "Critical") {
    explanation =
      "Multiple suspicious signals were found. This content may be attempting to create urgency, request money or sensitive information, or encourage unsafe actions.";

    recommendation =
      "Do not click links, send money, or share OTPs. Verify the sender independently.";
  } else if (level === "Moderate") {
    explanation =
      "Some suspicious patterns were found. This content requires caution and independent verification.";

    recommendation =
      "Verify the sender and claims through an official source before taking action.";
  } else {
    explanation =
      "Few common suspicious patterns were detected. However, the absence of warning signs does not guarantee that this content is genuine.";

    recommendation =
      "Stay cautious. Never share sensitive information or send money based only on a message.";
  }

  if (signals.length === 0) {
    signals.push("No common suspicious patterns detected");
  }

  return {
    score,
    level,
    signals,
    explanation,
    recommendations: [recommendation],
  };
}

function analyzePhone(phone: string): ScanAnalysis {
  let number = phone.replace(/\D/g, "");

  if (number.length === 12 && number.startsWith("91")) {
    number = number.substring(2);
  }

  if (number.length === 11 && number.startsWith("0")) {
    number = number.substring(1);
  }

  const validIndianNumber = /^[6-9]\d{9}$/.test(number);
  let score = 0;
  const signals: string[] = [];

  if (!validIndianNumber) {
    score += 35;
    signals.push("Number does not match standard Indian mobile format");
  } else {
    signals.push("Number matches standard Indian mobile format");
  }

  if (/^(\d)\1{5,}$/.test(number)) {
    score += 10;
    signals.push("Unusual repeated-digit pattern");
  }

  const level = getRiskLevel(score);

  return {
    score,
    level,
    signals,
    explanation: validIndianNumber
      ? "The number matches the standard Indian mobile number format. Its identity and scam reputation have not been verified."
      : "The entered number does not match the standard Indian mobile number format. This alone does not prove fraud.",
    recommendations: [
      "Verify the caller independently. Never share OTPs, passwords, banking PINs, or make payments to unknown callers.",
    ],
  };
}

function analyzeUrl(value: string): ScanAnalysis {
  let score = 0;
  const signals: string[] = [];

  try {
    const url = new URL(
      value.startsWith("http") ? value : `https://${value}`
    );

    const hostname = url.hostname.toLowerCase();

    if (url.protocol === "http:") {
      score += 15;
      signals.push("Website uses HTTP instead of HTTPS");
    }

    const shorteners = [
      "bit.ly",
      "tinyurl.com",
      "t.co",
      "cutt.ly",
      "is.gd",
      "rb.gy",
    ];

    if (shorteners.some((domain) => hostname === domain)) {
      score += 25;
      signals.push("URL uses a shortened link");
    }

    if (
      hostname.includes("xn--") ||
      hostname.includes("verify") ||
      hostname.includes("login") ||
      hostname.includes("secure") ||
      hostname.includes("claim") ||
      hostname.includes("free")
    ) {
      score += 20;
      signals.push("Domain contains potentially deceptive keywords");
    }

    if (url.username || url.password) {
      score += 25;
      signals.push("URL contains unusual credential information");
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
      score += 25;
      signals.push("Website uses an IP address instead of a domain name");
    }

    if (hostname.split(".").length >= 5) {
      score += 10;
      signals.push("Unusually long subdomain structure");
    }
  } catch {
    score = 35;
    signals.push("URL could not be parsed correctly");
  }

  score = Math.min(score, 100);

  const level = getRiskLevel(score);
  const riskClass = getRiskClass(score);

  return {
    score,
    level,
    signals:
      signals.length > 0
        ? signals
        : ["No common suspicious URL patterns detected"],
    explanation:
      riskClass === "high"
        ? "Multiple suspicious URL patterns were detected. Avoid opening this link until independently verified."
        : riskClass === "medium"
          ? "This link has some unusual characteristics. Verify the website before using it."
          : "Few suspicious URL patterns were detected. This does not guarantee that the website is safe.",
    recommendations: [
      "Do not enter passwords, OTPs or payment details on unverified websites. Open official websites directly instead.",
    ],
  };
}

function addSignals(
  result: ScanAnalysis,
  extraScore: number,
  extraSignals: string[]
): ScanAnalysis {
  const score = Math.min(100, result.score + extraScore);
  const riskClass = getRiskClass(score);

  return {
    ...result,
    score,
    level: getRiskLevel(score),
    signals: [...result.signals, ...extraSignals],
    explanation:
      riskClass === "high"
        ? "Multiple suspicious indicators were detected. Carefully verify this content before taking any action."
        : riskClass === "medium"
          ? "Some warning signs were detected. Verify the details independently."
          : result.explanation,
    recommendations: [
      "Do not share OTPs, passwords or banking details. Verify using official sources before making payments or clicking links.",
    ],
  };
}

function analyzeEmail(email: string): ScanAnalysis {
  const result = analyzeMessage(email);
  const text = email.toLowerCase();

  let extraScore = 0;
  const extraSignals: string[] = [];

  if (
    text.includes("dear customer") ||
    text.includes("dear user") ||
    text.includes("dear account holder")
  ) {
    extraScore += 10;
    extraSignals.push("Generic greeting commonly used in bulk emails");
  }

  if (
    text.includes("account verification") ||
    text.includes("verify your identity") ||
    text.includes("account will be suspended")
  ) {
    extraScore += 15;
    extraSignals.push("Account verification or suspension warning");
  }

  return addSignals(result, extraScore, extraSignals);
}

function analyzeJob(text: string): ScanAnalysis {
  const message = text.toLowerCase();
  const hasFeeRequest = hasRequestedJobFee(message);

  const result = analyzeMessage(text, {
    jobOffer: true,
    jobFeeRequest: hasFeeRequest,
  });

  let extraScore = 0;
  const extraSignals: string[] = [];

  if (hasFeeRequest) {
    extraScore += 25;
    extraSignals.push("Job-related upfront fee request");
  }

  const hasNoExperienceClaim = message.includes("no experience required");

  const hasUnrealisticIncomeClaim =
    message.includes("easy money") ||
    message.includes("earn daily") ||
    (hasNoExperienceClaim &&
      /\b(?:high|excellent|unlimited)\s+(?:salary|pay|income|earnings)\b/.test(
        message
      ));

  if (hasUnrealisticIncomeClaim) {
    extraScore += 10;
    extraSignals.push("Unusually attractive job claims");
  }

  if (
    message.includes("guaranteed job") ||
    message.includes("guaranteed salary")
  ) {
    extraScore += 15;
    extraSignals.push("Guaranteed employment or salary claim");
  }

  const analysis = addSignals(result, extraScore, extraSignals);

  if (hasFeeRequest) {
    const hasUrgency = result.signals.includes(
      "Urgent deadline or pressure in job offer"
    );

    return {
      ...analysis,
      explanation: `The offer requests an upfront fee from the applicant${hasUrgency ? " and applies time pressure" : ""}. This is a warning sign, not proof of fraud; ScamShield does not verify employers or offers.`,
      recommendations: [
        "Do not pay an upfront hiring fee. Verify the employer and role through contact information found independently on its official website.",
      ],
    };
  }

  if (
    extraSignals.includes("Unusually attractive job claims") ||
    extraSignals.includes("Guaranteed employment or salary claim")
  ) {
    return {
      ...analysis,
      explanation:
        "The offer includes unusually attractive employment or income claims. These patterns warrant independent verification but do not prove fraud.",
      recommendations: [
        "Verify the recruiter, role, and compensation through contact information found independently on the employer's official website.",
      ],
    };
  }

  return analysis;
}

function analyzeMarketplace(text: string): ScanAnalysis {
  const result = analyzeMessage(text);
  const message = text.toLowerCase();

  let extraScore = 0;
  const extraSignals: string[] = [];

  if (
    message.includes("advance payment") ||
    message.includes("pay advance") ||
    message.includes("pay first") ||
    message.includes("token amount")
  ) {
    extraScore += 20;
    extraSignals.push("Advance payment requested");
  }

  if (
    message.includes("qr code") ||
    message.includes("scan qr") ||
    message.includes("collect payment") ||
    message.includes("receive money")
  ) {
    extraScore += 20;
    extraSignals.push("Potential suspicious payment instruction");
  }

  if (
    message.includes("too good to be true") ||
    message.includes("urgent buyer") ||
    message.includes("outside the platform")
  ) {
    extraScore += 15;
    extraSignals.push("Potentially suspicious marketplace behavior");
  }

  return addSignals(result, extraScore, extraSignals);
}

export function analyzeScan(type: ScanType, input: string): ScanAnalysis {
  switch (type) {
    case "message":
      return analyzeMessage(input);
    case "url":
      return analyzeUrl(input);
    case "email":
      return analyzeEmail(input);
    case "phone":
      return analyzePhone(input);
    case "job":
      return analyzeJob(input);
    case "marketplace":
      return analyzeMarketplace(input);
  }
}
