// Central configuration for LedgerMum planner, demo, and UI constants.

export const PLANNER_CONFIG = {
  defaultFallbackDailySpend: 1000,
  safetyFloor: 2000,
  bigEstimateThreshold: 10_000,
  typicalSpendLookbackMonths: 3,
  fixedBillCategories: new Set([
    "rent",
    "emi",
    "education",
    "school fees",
    "investments",
    "sip",
    "insurance",
    "extra classes",
    "tuition",
  ]),
  allowanceMatchTerms: ["personal", "self-care", "allowance"],
} as const;

export const DEMO_CONFIG = {
  defaultEmail: "a2@demo.ledgermum.app",
  minDate: "2025-11-02",
  maxDate: "2025-11-30",
  advanceSteps: [3, 7] as const,
} as const;

export const UI_CONFIG = {
  goalTopUpAmount: 1000,
  whatIfMaxExtraSaving: 10_000,
  whatIfStepExtraSaving: 500,
  whatIfMaxCutSpend: 6_000,
  whatIfStepCutSpend: 300,
  paymentModes: ["UPI", "Cash", "Card", "NetBanking", "AutoDebit"] as const,
  voiceQuestionWindowDays: 7,
  maxVoiceRecordingMs: 10_000,
} as const;

export const SUGGESTION_CONFIG = {
  quickCommerceTerms: ["blinkit", "zepto", "instamart", "quick commerce", "dunzo"],
  cabTerms: ["uber", "ola", "rapido", "cab"],
  minQuickCommerceSpend: 800,
  minCabSpend: 1000,
  minCashSpend: 1500,
  bigBillBalanceRatio: 0.18,
  bigBillDaysWindow: 7,
  quickCommerceSavingRatio: 0.25,
  cabSavingRatio: 0.3,
  cashSavingRatio: 0.1,
} as const;
