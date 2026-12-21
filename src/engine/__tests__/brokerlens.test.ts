import { describe, expect, it } from 'vitest';
import { runEvalSuite } from '../evalHarness';
import {
  formatStickyPriceBuggy,
  formatStickyPriceFixed,
  getAddressConsentBuggy,
  getAddressConsentFixed,
  nextHdDrugStepBuggy,
  nextHdDrugStepFixed,
} from '../funnelAudit';
import { runBrokerPipeline } from '../gapMatcher';
import { redactPII } from '../piiRedactor';
import { SAMPLE_CASES } from '../samples';

describe('BrokerLens PII Redaction & Isolation', () => {
  it('masks Canadian SIN, email, phone, postal code, policy number, VIN, and street address with 0 leaks', () => {
    const raw =
      'Member: Maya Chen | SIN: 412-889-104 | Email: maya@example.ca | Phone: (416) 555-0192 | Policy No: SLF-8849201 | VIN: 2HKRW2H95NH204819 | Address: 214 King Street, Toronto, ON M5H 1K4';
    const res = redactPII(raw);
    expect(res.isolated).toBe(true);
    expect(res.leakCount).toBe(0);
    expect(res.events.length).toBeGreaterThanOrEqual(7);
    expect(res.redactedText).not.toContain('412-889-104');
    expect(res.redactedText).not.toContain('maya@example.ca');
    expect(res.redactedText).not.toContain('2HKRW2H95NH204819');
    expect(res.redactedText).not.toContain('M5H 1K4');
  });
});

describe('BrokerLens End-to-End Sample Cases', () => {
  it('catches specialty PA, 21-day trip limit, Year 1 crown staging, 3-month vision wait, and 9-month recall on H&D group transition', () => {
    const sc = SAMPLE_CASES[0];
    const res = runBrokerPipeline(sc.rawDocument, sc.title, sc.productLine);
    expect(res.redaction.isolated).toBe(true);
    expect(res.abstained).toBe(false);
    const ids = res.findings.map((f) => f.id);
    expect(ids).toContain('hd_specialty_pa');
    expect(ids).toContain('hd_travel_trap');
    expect(ids).toContain('hd_major_dental_wait');
    expect(ids).toContain('hd_waiting_period_3m');
    expect(ids).toContain('hd_recall_9mo');
    expect(res.planOptions.find((p) => p.recommended)?.planId).toBe('hd_premium');
  });

  it('catches 2-year suicide/contestability reset, no permanent conversion, age-nearest-birthday bump, and child rider on Term Life replacement', () => {
    const sc = SAMPLE_CASES[1];
    const res = runBrokerPipeline(sc.rawDocument, sc.title, sc.productLine);
    expect(res.redaction.isolated).toBe(true);
    const ids = res.findings.map((f) => f.id);
    expect(ids).toContain('tl_contestability_suicide_reset');
    expect(ids).toContain('tl_no_permanent_conversion');
    expect(ids).toContain('tl_age_nearest_bump');
    expect(ids).toContain('tl_child_rider_advantage');
  });

  it('abstains on Ontario Auto + Home renewal missing 3-year conviction history while flagging OPCF 44R & water endorsements', () => {
    const sc = SAMPLE_CASES[2];
    const res = runBrokerPipeline(sc.rawDocument, sc.title, sc.productLine);
    expect(res.redaction.isolated).toBe(true);
    expect(res.abstained).toBe(true);
    const ids = res.findings.map((f) => f.id);
    expect(ids).toContain('pc_missing_mvr_abstain');
    expect(ids).toContain('pc_opcf44r_continuity');
    expect(ids).toContain('pc_water_endorsements');
  });

  it('flags 120-day stability vs Core 180-day rule, 21-day trip limit, CDCP massage tradeoff, and July 1 PSA Jan-1 reset on retiree case', () => {
    const sc = SAMPLE_CASES[3];
    const res = runBrokerPipeline(sc.rawDocument, sc.title, sc.productLine);
    expect(res.redaction.isolated).toBe(true);
    const ids = res.findings.map((f) => f.id);
    expect(ids).toContain('hd_travel_trap');
    expect(ids).toContain('hd_core_cdcp_tradeoff');
    expect(ids).toContain('hd_reset_clocks');
  });
});

describe('Live PolicyMe Funnel Audit Fixes', () => {
  it('reproduces and fixes sticky-footer price truncation ($30.57 -> $30 vs $30.57)', () => {
    expect(formatStickyPriceBuggy(30.57)).toBe('$30');
    expect(formatStickyPriceFixed(30.57)).toBe('$30.57');
  });

  it('skips /life/hd/drug-budget when ongoing prescriptions is No', () => {
    expect(nextHdDrugStepBuggy('N')).toContain('/life/hd/drug-budget');
    expect(nextHdDrugStepFixed('N')).not.toContain('/life/hd/drug-budget');
    expect(nextHdDrugStepFixed('Y')).toContain('/life/hd/drug-budget');
  });

  it('scopes address consent copy to Auto when Auto-only is chosen', () => {
    expect(getAddressConsentBuggy('auto')).toContain('about my home');
    expect(getAddressConsentFixed('auto')).not.toContain('about my home');
    expect(getAddressConsentFixed('bundle')).toContain('about my home');
  });
});

describe('30-Case Historical & Adversarial Eval Harness', () => {
  it('achieves 30/30 (100%) pass rate across all 4 PolicyMe broker categories', () => {
    const report = runEvalSuite();
    expect(report.totalCases).toBe(30);
    expect(report.brokerLensPassCount).toBe(30);
    expect(report.brokerLensPassRate).toBe(100);
    expect(report.brokerLensPassRate).toBeGreaterThan(report.baselinePassRate);
  });
});
