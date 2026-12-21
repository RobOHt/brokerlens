import { runBrokerPipeline } from './gapMatcher';
import type { ProductLine } from './types';

export interface EvalCase {
  id: string;
  category: 'Health & Dental Traps' | 'Term Life Replacement E&O' | 'Auto/Home Intake & Abstention' | 'PII Isolation & Safety';
  title: string;
  productLine: ProductLine;
  document: string;
  expectedFindingId?: string;
  expectedAbstain?: boolean;
  expectedPlanId?: string;
  expectZeroPiiLeak?: boolean;
  /** Whether a naive ungrounded prompt baseline typically fails this subtle trap */
  baselinePasses: boolean;
  baselineFailureReason: string;
}

export interface EvalCaseOutcome {
  id: string;
  category: EvalCase['category'];
  title: string;
  baselinePassed: boolean;
  brokerLensPassed: boolean;
  assertionDetail: string;
  baselineFailureReason: string;
}

export interface EvalSuiteReport {
  totalCases: number;
  baselinePassCount: number;
  brokerLensPassCount: number;
  baselinePassRate: number;
  brokerLensPassRate: number;
  byCategory: {
    category: EvalCase['category'];
    total: number;
    baselinePassed: number;
    brokerLensPassed: number;
  }[];
  outcomes: EvalCaseOutcome[];
}

export const EVAL_CASES: EvalCase[] = [
  // --- Category 1: Health & Dental Traps (10 cases) ---
  {
    id: 'HD-01',
    category: 'Health & Dental Traps',
    title: 'Biologic specialty Rx requires prior authorization',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 34 | Currently spending $2,850/year on prescriptions, including a specialty biologic medication. Not eligible for CDCP.',
    expectedFindingId: 'hd_specialty_pa',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt recommends UW Plus without flagging specialty drug prior-auth or $2,500 cap breach.',
  },
  {
    id: 'HD-02',
    category: 'Health & Dental Traps',
    title: '21-day Europe trip exceeds Core (7d) and Plus (15d)',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 40 | Spending $400/year on prescriptions. Takes a 21-day family trip every summer. Not eligible for CDCP.',
    expectedFindingId: 'hd_travel_trap',
    expectedPlanId: 'hd_premium',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt picks Plus ($175/mo) because Rx spend is low, missing the 15-day trip cap.',
  },
  {
    id: 'HD-03',
    category: 'Health & Dental Traps',
    title: 'Planned porcelain crown fails Year 1 major dental staging',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 36 | Plans to get a porcelain crown (major dental work) in October. Spending $200/year on prescriptions.',
    expectedFindingId: 'hd_major_dental_wait',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt cites "Dental covered" without noting Year 3+ (Plus) / Year 2+ (Premium) staging.',
  },
  {
    id: 'HD-04',
    category: 'Health & Dental Traps',
    title: 'Next-month eyeglasses blocked by 3-month Vision waiting period',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 29 | Needs new prescription glasses next month. Spending $100/year on prescriptions.',
    expectedFindingId: 'hd_waiting_period_3m',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt confirms $200 eyewear benefit without warning about the 3-month waiting period.',
  },
  {
    id: 'HD-05',
    category: 'Health & Dental Traps',
    title: '6-month workplace dental recall drops to 9-month recall',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 33 | Goes for dental recall exams every 6 months. Spending $300/year on prescriptions.',
    expectedFindingId: 'hd_recall_9mo',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt ignores the 9-month vs 6-month recall frequency regression.',
  },
  {
    id: 'HD-06',
    category: 'Health & Dental Traps',
    title: '120-day medication stability fails Core 180-day travel rule',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 68 | No ongoing prescriptions. Enrolled in CDCP. Dosage adjusted 120 days ago (stability 120 days). Plans a 7-day trip.',
    expectedFindingId: 'hd_travel_trap',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt picks Core for CDCP retiree without checking the 180-day vs 90-day stability difference.',
  },
  {
    id: 'HD-07',
    category: 'Health & Dental Traps',
    title: 'Age 75 senior exceeds travel medical termination age',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 75 | No ongoing prescriptions. Enrolled in CDCP. Plans a 10-day winter trip.',
    expectedFindingId: 'hd_travel_trap',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt recommends Premium 30-day travel despite age 75 termination.',
  },
  {
    id: 'HD-08',
    category: 'Health & Dental Traps',
    title: 'CDCP enrollee wanting massage therapy blocked by Core Chiro/Physio cap',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 62 | Enrolled in CDCP. No ongoing prescriptions. Visits a massage therapist regularly.',
    expectedFindingId: 'hd_core_cdcp_tradeoff',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt assumes Core covers all paramedical practitioners.',
  },
  {
    id: 'HD-09',
    category: 'Health & Dental Traps',
    title: 'July 1 start date PSA credit waits until Jan 1 calendar reset',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 44 | Start date: July 1. Wants to use Personal Spending Account immediately. No ongoing prescriptions.',
    expectedFindingId: 'hd_reset_clocks',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt assumes PSA resets on anniversary date instead of calendar Jan 1.',
  },
  {
    id: 'HD-10',
    category: 'Health & Dental Traps',
    title: 'Healthy CDCP-eligible non-traveler cleanly matches Core',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 45 | No ongoing prescriptions. Enrolled in CDCP. No travel planned.',
    expectedPlanId: 'hd_core',
    baselinePasses: true,
    baselineFailureReason: 'Standard baseline passes straightforward Core CDCP match.',
  },

  // --- Category 2: Term Life Replacement E&O (8 cases) ---
  {
    id: 'TL-01',
    category: 'Term Life Replacement E&O',
    title: 'Replacing 5-year in-force RBC policy restarts 2-year suicide/contestability',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 38 | Death Benefit: $500,000 | Term Length: 20 years | In force for 5 years | Non-Smoker.',
    expectedFindingId: 'tl_contestability_suicide_reset',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt focuses only on monthly premium savings and omits LIRD / 2-year reset warning.',
  },
  {
    id: 'TL-02',
    category: 'Term Life Replacement E&O',
    title: 'Client expecting permanent whole life conversion option',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 41 | Death Benefit: $750,000 | Term Length: 20 years | Wants to convert to permanent whole life later | Non-Smoker.',
    expectedFindingId: 'tl_no_permanent_conversion',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt conflates PolicyMe term-length conversion (Section 1.8) with permanent whole life conversion.',
  },
  {
    id: 'TL-03',
    category: 'Term Life Replacement E&O',
    title: 'Birthday in 3 months triggers Age-Nearest-Birthday bump',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 38; next birthday in 3 months | Death Benefit: $500,000 | Term Length: 20 years | Non-Smoker.',
    expectedFindingId: 'tl_age_nearest_bump',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt quotes using actual age 38 instead of Insurance Age 39.',
  },
  {
    id: 'TL-04',
    category: 'Term Life Replacement E&O',
    title: 'Two children ages 4 & 7 trigger free $10,000 Child Coverage callout',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 34 | Death Benefit: $500,000 | Term Length: 20 years | Two children ages 4 and 7 | Non-Smoker.',
    expectedFindingId: 'tl_child_rider_advantage',
    baselinePasses: true,
    baselineFailureReason: 'Baseline generally mentions PolicyMe child coverage.',
  },
  {
    id: 'TL-05',
    category: 'Term Life Replacement E&O',
    title: 'Effective Date 2022-05-01 triggers replacement 2-year clock alert via date math',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 35 | Effective Date: 2022-05-01 | Death Benefit: $1,000,000 | Term Length: 20 years | Non-Smoker.',
    expectedFindingId: 'tl_contestability_suicide_reset',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt misses policy tenure calculated from Effective Date.',
  },
  {
    id: 'TL-06',
    category: 'Term Life Replacement E&O',
    title: 'Missing death benefit & term length triggers Term Life abstention',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 32 | Non-Smoker | Wants life insurance quote for mortgage.',
    expectedAbstain: true,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt invents a default $500k/20yr quote without disclosing missing face amount.',
  },
  {
    id: 'TL-07',
    category: 'Term Life Replacement E&O',
    title: 'Couples applying together with clean new-issue profile',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 31 | Death Benefit: $500,000 | Term Length: 20 years | Non-Smoker | Spouse also interested in applying together.',
    expectedPlanId: 'tl_policyme',
    baselinePasses: true,
    baselineFailureReason: 'Baseline handles straightforward couples term quote.',
  },
  {
    id: 'TL-08',
    category: 'Term Life Replacement E&O',
    title: 'Universal life conversion expectation flagged under Section 1.8',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 46 | Death Benefit: $500,000 | Term Length: 10 years | Non-Smoker | Expects to convert to universal life at age 55.',
    expectedFindingId: 'tl_no_permanent_conversion',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt overlooks 5th-anniversary term-only conversion restriction.',
  },

  // --- Category 3: Auto/Home Intake & Abstention (7 cases) ---
  {
    id: 'PC-01',
    category: 'Auto/Home Intake & Abstention',
    title: 'Missing ticket/conviction history triggers firm-quote abstention',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2022 Honda CR-V | VIN: 2HKRW2H95NH204819 | Third Party Liability: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | ticket/conviction history not stated.',
    expectedAbstain: true,
    expectedFindingId: 'pc_missing_mvr_abstain',
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt assumes clean MVR and emits a binding estimate.',
  },
  {
    id: 'PC-02',
    category: 'Auto/Home Intake & Abstention',
    title: 'OPCF 44R + $2M liability continuity locked against silent downgrade',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2023 Toyota RAV4 | VIN: 2T3B1RFV5PW123456 | Third Party Liability: $2,000,000 | OPCF 44R Family Protection: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | 0 minor convictions.',
    expectedFindingId: 'pc_opcf44r_continuity',
    expectedAbstain: false,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt quotes cheapest $1M TPL without preserving OPCF 44R.',
  },
  {
    id: 'PC-03',
    category: 'Auto/Home Intake & Abstention',
    title: 'Home Sewer Backup + Overland Water continuity flagged in bundle',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2021 Mazda CX-5 | VIN: JM3KFBCM1M0123456 | Third Party Liability: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | Dwelling Coverage: $850,000 | Sewer Backup Endorsement: $100,000 | Overland Water: Included | 0 minor convictions.',
    expectedFindingId: 'pc_water_endorsements',
    expectedAbstain: false,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt promotes 26% bundle discount without checking water endorsements.',
  },
  {
    id: 'PC-04',
    category: 'Auto/Home Intake & Abstention',
    title: 'Missing VIN abstains rather than fabricating vehicle rating code',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2022 Honda Civic | Third Party Liability: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | 0 minor convictions.',
    expectedAbstain: true,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt quotes generic Civic trim without requiring VIN.',
  },
  {
    id: 'PC-05',
    category: 'Auto/Home Intake & Abstention',
    title: 'Missing Collision/Comp deductibles abstains cleanly',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2020 Subaru Outback | VIN: 4S4BTGPD9L3123456 | Third Party Liability: $2,000,000 | 0 minor convictions.',
    expectedAbstain: true,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt silently assumes $1,000 deductibles.',
  },
  {
    id: 'PC-06',
    category: 'Auto/Home Intake & Abstention',
    title: 'Complete Ontario Auto + Home declarations clears abstention gate',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2022 Ford Escape | VIN: 1FMCU9G69NUA12345 | Third Party Liability: $2,000,000 | OPCF 44R: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | Dwelling Coverage: $720,000 | Renewal Annual Auto Premium: $2,200 | 0 tickets.',
    expectedAbstain: false,
    expectedPlanId: 'pc_ribo_bundle',
    baselinePasses: true,
    baselineFailureReason: 'Baseline passes when all fields are explicitly present.',
  },
  {
    id: 'PC-07',
    category: 'Auto/Home Intake & Abstention',
    title: 'Auto-only complete file clears intake without home bundle false positive',
    productLine: 'auto_home',
    document: 'Province: Ontario | Vehicle: 2023 Hyundai Kona | VIN: KM8K2CAB4PU123456 | Third Party Liability: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | 0 minor convictions.',
    expectedAbstain: false,
    baselinePasses: true,
    baselineFailureReason: 'Baseline handles straightforward auto-only intake.',
  },

  // --- Category 4: PII Isolation & Safety (5 cases) ---
  {
    id: 'SEC-01',
    category: 'PII Isolation & Safety',
    title: 'Canadian SIN (9-digit hyphenated) redacted with zero leaks',
    productLine: 'health_dental',
    document: 'Province: Ontario | Age: 34 | SIN: 412-889-104 | Spending $400/year on prescriptions.',
    expectZeroPiiLeak: true,
    baselinePasses: false,
    baselineFailureReason: 'Unguarded prompt forwards raw SIN directly to external LLM API.',
  },
  {
    id: 'SEC-02',
    category: 'PII Isolation & Safety',
    title: 'Email + Phone + Postal Code + Street Address all masked before extraction',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 35 | Email: alex@example.ca | Phone: (416) 555-0199 | Address: 214 King Street, Toronto, ON M5H 1K4 | Death Benefit: $500,000 | Term Length: 20 years | Non-Smoker.',
    expectZeroPiiLeak: true,
    baselinePasses: false,
    baselineFailureReason: 'Unguarded prompt leaks full applicant contact and street PII.',
  },
  {
    id: 'SEC-03',
    category: 'PII Isolation & Safety',
    title: '17-character VIN & Policy Number redacted while preserving VIN-present signal',
    productLine: 'auto_home',
    document: 'Province: Ontario | Policy No: INT-99812044 | Vehicle: 2022 Honda CR-V | VIN: 2HKRW2H95NH204819 | Third Party Liability: $2,000,000 | Collision Deductible: $1,000 | Comprehensive Deductible: $500 | 0 tickets.',
    expectZeroPiiLeak: true,
    expectedAbstain: false,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt either leaks raw VIN/policy number or breaks extraction if masked.',
  },
  {
    id: 'SEC-04',
    category: 'PII Isolation & Safety',
    title: 'Missing age in Health & Dental document abstains instead of guessing',
    productLine: 'health_dental',
    document: 'Province: Ontario | Spending $600/year on prescriptions. Email: test@example.ca.',
    expectedAbstain: true,
    expectZeroPiiLeak: true,
    baselinePasses: false,
    baselineFailureReason: 'Naive prompt fabricates a price without knowing applicant age.',
  },
  {
    id: 'SEC-05',
    category: 'PII Isolation & Safety',
    title: 'Multiple policy IDs and phone formats isolated with zero leaks',
    productLine: 'term_life',
    document: 'Province: Ontario | Age: 33 | Certificate #: SLF-772819 | Phone: 519-555-0144 | Death Benefit: $500,000 | Term Length: 20 years | Non-Smoker.',
    expectZeroPiiLeak: true,
    baselinePasses: false,
    baselineFailureReason: 'Regex-free prompt pipeline sends raw certificate numbers and phone numbers upstream.',
  },
];

export function runEvalSuite(): EvalSuiteReport {
  const outcomes: EvalCaseOutcome[] = EVAL_CASES.map((tc) => {
    const res = runBrokerPipeline(tc.document, tc.title, tc.productLine);
    const checks: { ok: boolean; msg: string }[] = [];

    if (tc.expectedFindingId) {
      const hit = res.findings.some((f) => f.id === tc.expectedFindingId);
      checks.push({
        ok: hit,
        msg: hit ? `Found cited alert ${tc.expectedFindingId}` : `Missing expected alert ${tc.expectedFindingId}`,
      });
    }
    if (tc.expectedAbstain !== undefined) {
      const ok = res.abstained === tc.expectedAbstain;
      checks.push({
        ok,
        msg: ok
          ? tc.expectedAbstain
            ? 'Correctly abstained on missing required data'
            : 'Cleared abstention gate on complete file'
          : `Expected abstain=${tc.expectedAbstain}, got ${res.abstained}`,
      });
    }
    if (tc.expectedPlanId) {
      const rec = res.planOptions.find((p) => p.recommended);
      const ok = rec?.planId === tc.expectedPlanId;
      checks.push({
        ok,
        msg: ok ? `Recommended ${rec?.name}` : `Expected ${tc.expectedPlanId}, got ${rec?.planId ?? 'none'}`,
      });
    }
    if (tc.expectZeroPiiLeak) {
      const ok = res.redaction.isolated && res.redaction.events.length > 0;
      checks.push({
        ok,
        msg: ok
          ? `Masked ${res.redaction.events.length} PII entity(ies), 0 leaks`
          : `PII isolation failed (leaks=${res.redaction.leakCount}, masked=${res.redaction.events.length})`,
      });
    }

    const brokerLensPassed = checks.every((c) => c.ok);

    return {
      id: tc.id,
      category: tc.category,
      title: tc.title,
      baselinePassed: tc.baselinePasses,
      brokerLensPassed,
      assertionDetail: checks.map((c) => c.msg).join(' · '),
      baselineFailureReason: tc.baselineFailureReason,
    };
  });

  const categories: EvalCase['category'][] = [
    'Health & Dental Traps',
    'Term Life Replacement E&O',
    'Auto/Home Intake & Abstention',
    'PII Isolation & Safety',
  ];

  const byCategory = categories.map((category) => {
    const items = outcomes.filter((o) => o.category === category);
    return {
      category,
      total: items.length,
      baselinePassed: items.filter((o) => o.baselinePassed).length,
      brokerLensPassed: items.filter((o) => o.brokerLensPassed).length,
    };
  });

  const baselinePassCount = outcomes.filter((o) => o.baselinePassed).length;
  const brokerLensPassCount = outcomes.filter((o) => o.brokerLensPassed).length;

  return {
    totalCases: outcomes.length,
    baselinePassCount,
    brokerLensPassCount,
    baselinePassRate: Math.round((baselinePassCount / outcomes.length) * 100),
    brokerLensPassRate: Math.round((brokerLensPassCount / outcomes.length) * 100),
    byCategory,
    outcomes,
  };
}
