import type { SampleCase } from './types';

export const SAMPLE_CASES: SampleCase[] = [
  {
    id: 'hd-group-transition',
    title: 'Leaving Group Benefits → PolicyMe Health & Dental',
    subtitle: 'Ontario contractor losing employer Sun Life plan with biologic Rx, 6-month dental & 21-day trip',
    productLine: 'health_dental',
    clientPersona: '34yo Ontario contractor (no employer benefits starting Feb 1)',
    rawDocument: `CURRENT EMPLOYER BENEFITS SUMMARY (EXPIRING JAN 31, 2027)
Member: Maya Chen | Province: Ontario | Age: 34 | Email: maya.chen@example.ca | Phone: (416) 555-0192
Member ID: SLF-8849201 | SIN: 412-889-104
Address: 214 King Street, Toronto, ON M5H 1K4

Current Group Coverage & Usage:
- Prescription Drugs: Currently spending $2,850/year on prescriptions, including a specialty biologic medication for Crohn's management.
- Dental Care: Goes for routine dental recall exams every 6 months and plans to get a porcelain crown (major dental work) in October 2027.
- Vision & Eyewear: Needs new prescription glasses ($240) in March 2027 (next month after policy start).
- Paramedical & Mental Health: Uses physiotherapy and clinical psychotherapy ($550/year mental health, $450/year physio).
- Travel Medical: Takes a 21-day family trip to Europe every summer. No recent hospitalizations or pending tests.
- CDCP Status: Not eligible for Canadian Dental Care Plan (household income above threshold).
- Goal: Looking for a private PolicyMe Health & Dental plan to replace expiring workplace benefits without gaps.`,
  },
  {
    id: 'term-life-replacement',
    title: 'Replacing In-Force Term Life → PolicyMe Term Life',
    subtitle: '38yo Waterloo parent replacing 5-year-old RBC 20-year term policy, 4 months before next birthday',
    productLine: 'term_life',
    clientPersona: '38yo Ontario homeowner with 2 kids & existing $500k policy',
    rawDocument: `EXISTING TERM LIFE POLICY STATEMENT — REPLACEMENT REVIEW
Policyholder: David Patel | Province: Ontario | Date of Birth: 1988-03-10 (Age: 38; next birthday in 3 months)
Email: david.patel@example.ca | Phone: (519) 555-0148 | Policy No: RBC-9021844
Address: 88 Erb Street, Waterloo, ON N2J 1L8

In-Force Policy Details:
- Carrier: RBC Insurance | Product: Term 20 Life Insurance
- Policy Effective Date: 2021-04-15 (In force for 5 years, 8 months)
- Death Benefit: $500,000 | Term Length: 20 years | Current Monthly Premium: $46.80/month
- Smoking Status: Non-Smoker | Spouse also interested in applying together for coverage.
- Dependents: Two children under legal guardianship, ages 4 and 7.
- Client Notes: Wants to lower monthly premium with PolicyMe Term Life, and also asked whether they can later convert the policy into permanent whole life insurance for estate planning.`,
  },
  {
    id: 'auto-home-renewal-shock',
    title: 'Ontario Auto + Home Renewal → PolicyMe Brokerage Intake',
    subtitle: 'Declarations page extraction for RIBO #6603 remarketing + missing-field abstention check',
    productLine: 'auto_home',
    clientPersona: 'Ontario homeowner facing 22% renewal jump on Auto + Home',
    rawDocument: `ONTARIO AUTO & HOME RENEWAL DECLARATIONS PAGE
Named Insured: Sarah Tremblay | Province: Ontario | Postal Code: L4C 3B2
Email: s.tremblay@example.ca | Phone: (905) 555-0183
Policy No: INT-77482910 | Address: 45 Yonge Street, Richmond Hill, ON L4C 3B2

AUTO SECTION:
- Vehicle: 2022 Honda CR-V Touring AWD | VIN: 2HKRW2H95NH204819
- Third Party Liability: $2,000,000 | OPCF 44R Family Protection: $2,000,000
- Collision Deductible: $1,000 | Comprehensive Deductible: $500
- Endorsements: OPCF 20 Loss of Use, Winter Tire Discount active.
- Expiring Annual Auto Premium: $2,140/year | Renewal Annual Auto Premium: $2,610/year (+22%)

HOME SECTION:
- Dwelling Coverage: $850,000 | Sewer Backup Endorsement: $100,000 | Overland Water: Included
- Roof Age: 14 years (asphalt shingles) | Plumbing: Copper/PEX
- Expiring Annual Home Premium: $1,420/year | Renewal Annual Home Premium: $1,690/year
- Driving History: Clean record, 0 at-fault claims in 6 years; ticket/conviction history not stated on renewal.`,
  },
  {
    id: 'hd-retiree-cdcp-snowbird',
    title: 'Retiree (CDCP Eligible) + 21-Day Winter Trip → H&D Plan Match',
    subtitle: '69yo Ontario retiree with no ongoing Rx, CDCP dental, and hypertension changed 120 days ago',
    productLine: 'health_dental',
    clientPersona: '69yo Ontario retiree comparing Core (CDCP) vs Plus vs Premium',
    rawDocument: `RETIREE HEALTH & TRAVEL INTAKE NOTES
Applicant: Robert Gagnon | Province: Ontario | Age: 69
Email: r.gagnon@example.ca | Phone: (613) 555-0177 | Postal Code: K1S 3W4
Address: 112 Bank Street, Ottawa, ON K1S 3W4

Health, Dental & Travel Profile:
- Prescriptions: No ongoing prescriptions today (budget $0/month). Wants baseline drug protection in case needs change.
- Dental Coverage: Enrolled in the federal Canadian Dental Care Plan (CDCP); does not want to pay for duplicate dental coverage.
- Travel Medical: Plans a 21-day winter trip to Arizona in February. Note: blood pressure dosage was adjusted 120 days ago (pre-existing condition stability is 120 days).
- Paramedical: Visits a massage therapist and chiropractor occasionally (~$350/year total).
- Policy Start Date: Looking to start July 1, 2027 and asked when the Personal Spending Account credits arrive.`,
  },
];
