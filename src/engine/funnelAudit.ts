/**
 * Interactive reproductions and unit-tested fixes for three live product issues
 * observed while walking https://www.policyme.com on 2026-12-20.
 */

// 1. Term Life Quote Sticky-Footer Price Truncation (/life/life/life-insurance-quotes-continued)
export function formatStickyPriceBuggy(exactMonthly: number): string {
  // Observed live: $30.57/month on main card renders as "$30" in button[name="sticky-footer-price"]
  return `$${Math.floor(exactMonthly)}`;
}

export function formatStickyPriceFixed(exactMonthly: number): string {
  return `$${exactMonthly.toFixed(2)}`;
}

// 2. Health & Dental Questionnaire Dead-Branch State Machine (/life/hd/drug-ongoing-basis)
export type HdDrugStep =
  | '/life/hd/drug-ongoing-basis'
  | '/life/hd/drug-budget'
  | '/life/hd/drug-transition'
  | '/life/hd/dental-coverage-preference';

export function nextHdDrugStepBuggy(ongoingRx: 'Y' | 'N'): HdDrugStep[] {
  // Observed live: answering "No" still forces /drug-budget before /drug-transition ("NO PRESCRIPTIONS TODAY?")
  void ongoingRx;
  return ['/life/hd/drug-ongoing-basis', '/life/hd/drug-budget', '/life/hd/drug-transition', '/life/hd/dental-coverage-preference'];
}

export function nextHdDrugStepFixed(ongoingRx: 'Y' | 'N'): HdDrugStep[] {
  if (ongoingRx === 'N') {
    return ['/life/hd/drug-ongoing-basis', '/life/hd/drug-transition', '/life/hd/dental-coverage-preference'];
  }
  return ['/life/hd/drug-ongoing-basis', '/life/hd/drug-budget', '/life/hd/drug-transition', '/life/hd/dental-coverage-preference'];
}

export const TRAVEL_COPY_BUGGY = 'Two or four weeks (16 - 30 days)';
export const TRAVEL_COPY_FIXED = 'Two to four weeks (16 - 30 days)';

// 3. Auto-Only Consent Copy Leak (/app/auto/welcome/tell-us-about-you)
export type AutoHomeProduct = 'auto' | 'home' | 'bundle';

export function getAddressConsentBuggy(product: AutoHomeProduct): string {
  void product;
  return 'By clicking continue, I authorize PolicyMe to use my address to find information about my home for the purposes of obtaining insurance quotes and agree to the terms and conditions.';
}

export function getAddressConsentFixed(product: AutoHomeProduct): string {
  if (product === 'auto') {
    return 'By clicking continue, I authorize PolicyMe to use my address to determine my auto rating territory for the purposes of obtaining car insurance quotes and agree to the terms and conditions.';
  }
  if (product === 'home') {
    return 'By clicking continue, I authorize PolicyMe to use my address to find information about my home for the purposes of obtaining home insurance quotes and agree to the terms and conditions.';
  }
  return 'By clicking continue, I authorize PolicyMe to use my address to determine my auto rating territory and find information about my home for bundled insurance quotes and agree to the terms and conditions.';
}
