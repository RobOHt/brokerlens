import type { ExtractedField, ExtractionResult, ProductLine, TextSpan } from './types';

function findSpan(text: string, regex: RegExp): { match: RegExpExecArray; span: TextSpan } | null {
  regex.lastIndex = 0;
  const match = regex.exec(text);
  if (!match) return null;
  const start = match.index;
  const end = match.index + match[0].length;
  return {
    match,
    span: { start, end, quote: match[0] },
  };
}

function parseCurrency(raw: string): number {
  return Number(raw.replace(/[,$\s]/g, ''));
}

export function detectProductLine(text: string, hint?: ProductLine): ProductLine {
  if (hint) return hint;
  const lower = text.toLowerCase();
  const scores: Record<ProductLine, number> = {
    health_dental: 0,
    term_life: 0,
    auto_home: 0,
  };
  if (/prescription|dental|cdcp|paramedical|orthodontics|eyewear|formulary|biologic/.test(lower)) {
    scores.health_dental += 3;
  }
  if (/death benefit|term life|term 20|term 10|term 30|whole life|contestability|beneficiar|non-smoker|smoker/.test(lower)) {
    scores.term_life += 3;
  }
  if (/opcf|collision|comprehensive|deductible|vin|sewer backup|overland water|dwelling|auto premium|roof age/.test(lower)) {
    scores.auto_home += 3;
  }
  const best = (Object.keys(scores) as ProductLine[]).sort((a, b) => scores[b] - scores[a])[0];
  return scores[best] > 0 ? best : 'health_dental';
}

export function extractDocument(redactedText: string, productLineHint?: ProductLine): ExtractionResult {
  const productLine = detectProductLine(redactedText, productLineHint);
  const fields: ExtractedField[] = [];
  const rawMetrics: Record<string, string | number | boolean | null> = {};
  const missingRequired: string[] = [];

  // Shared province extraction
  const provHit = findSpan(
    redactedText,
    /\b(?:Province[:\s]*)?(Ontario|Alberta|British Columbia|Quebec|Québec|Manitoba|Saskatchewan|Nova Scotia|New Brunswick|Newfoundland|Prince Edward Island)\b/i,
  );
  const province = provHit ? provHit.match[1] : null;
  rawMetrics.province = province;
  fields.push({
    key: 'province',
    label: 'Province',
    value: province,
    displayValue: province ?? 'Not stated',
    confidence: province ? 'high' : 'missing',
    span: provHit?.span ?? null,
  });

  if (productLine === 'health_dental') {
    const ageHit = findSpan(redactedText, /\bAge[:\s]+(\d{1,2})\b/i);
    const age = ageHit ? Number(ageHit.match[1]) : null;
    rawMetrics.age = age;
    fields.push({
      key: 'age',
      label: 'Applicant Age',
      value: age,
      displayValue: age !== null ? `${age} years old` : 'Missing',
      confidence: age !== null ? 'high' : 'missing',
      span: ageHit?.span ?? null,
    });
    if (age === null) missingRequired.push('Applicant age');

    const rxAnnualHit = findSpan(
      redactedText,
      /(?:spending|rx|prescriptions?)[^.\n]{0,45}\$([\d,]+(?:\.\d{1,2})?)\s*\/\s*(?:year|yr)|\$([\d,]+(?:\.\d{1,2})?)\s*\/\s*(?:year|yr)[^.\n]{0,35}(?:rx|prescription|drug)/i,
    );
    const rxMonthlyHit = findSpan(
      redactedText,
      /(?:budget|spending|prescriptions?)[^.\n]{0,35}\$([\d,]+(?:\.\d{1,2})?)\s*\/\s*(?:month|mo)/i,
    );
    const noRxHit = findSpan(redactedText, /\bno ongoing prescriptions?\b|\b0\/month\b/i);
    let rxAnnual: number | null = null;
    let rxSpan: TextSpan | null = null;
    if (rxAnnualHit) {
      rxAnnual = parseCurrency(rxAnnualHit.match[1] || rxAnnualHit.match[2]);
      rxSpan = rxAnnualHit.span;
    } else if (noRxHit) {
      rxAnnual = 0;
      rxSpan = noRxHit.span;
    } else if (rxMonthlyHit) {
      rxAnnual = parseCurrency(rxMonthlyHit.match[1]) * 12;
      rxSpan = rxMonthlyHit.span;
    }
    rawMetrics.rxAnnualCad = rxAnnual;
    fields.push({
      key: 'rxAnnualCad',
      label: 'Annual Prescription Spend',
      value: rxAnnual,
      displayValue: rxAnnual !== null ? `$${rxAnnual.toLocaleString()}/year` : 'Missing',
      confidence: rxAnnual !== null ? 'high' : 'missing',
      span: rxSpan,
    });

    const specialtyHit = findSpan(redactedText, /\b(?:specialty\s+(?:biologic|drug|medication)|biologic\s+medication)\b/i);
    rawMetrics.needsSpecialtyDrug = Boolean(specialtyHit);
    fields.push({
      key: 'needsSpecialtyDrug',
      label: 'Specialty / Biologic Drug',
      value: Boolean(specialtyHit),
      displayValue: specialtyHit ? 'Yes (requires prior authorization)' : 'None stated',
      confidence: specialtyHit ? 'high' : 'medium',
      span: specialtyHit?.span ?? null,
    });

    const recallHit = findSpan(redactedText, /\b(?:dental\s+recall|recall\s+exams?|cleanings?)[^.\n]{0,30}every\s+(\d+)\s+months?\b/i);
    const recallMonths = recallHit ? Number(recallHit.match[1]) : null;
    rawMetrics.dentalRecallMonths = recallMonths;
    fields.push({
      key: 'dentalRecallMonths',
      label: 'Expected Dental Recall',
      value: recallMonths,
      displayValue: recallMonths ? `Every ${recallMonths} months` : 'Not stated',
      confidence: recallMonths ? 'high' : 'medium',
      span: recallHit?.span ?? null,
    });

    const majorDentalHit = findSpan(
      redactedText,
      /\b(?:porcelain\s+crown|crown|bridge|denture|major\s+dental|orthodontics|braces)\b[^.\n]{0,45}/i,
    );
    rawMetrics.needsMajorDental = Boolean(majorDentalHit);
    fields.push({
      key: 'needsMajorDental',
      label: 'Major Dental / Ortho Need',
      value: Boolean(majorDentalHit),
      displayValue: majorDentalHit ? 'Yes (planned major work)' : 'None stated',
      confidence: majorDentalHit ? 'high' : 'medium',
      span: majorDentalHit?.span ?? null,
    });

    const immediateVisionHit = findSpan(
      redactedText,
      /\b(?:glasses|eyewear|vision|contact lenses|diabetic supplies|homecare)[^.\n]{0,65}(?:next month|within\s+[12]\s+months?|in\s+(?:march|30 days|60 days)|immediately)\b/i,
    );
    rawMetrics.needsImmediateWaitingBenefit = Boolean(immediateVisionHit);
    fields.push({
      key: 'needsImmediateWaitingBenefit',
      label: 'Immediate Vision / DME Claim (<3 mo)',
      value: Boolean(immediateVisionHit),
      displayValue: immediateVisionHit ? 'Yes (within 3-month wait window)' : 'None stated',
      confidence: immediateVisionHit ? 'high' : 'medium',
      span: immediateVisionHit?.span ?? null,
    });

    const tripHit = findSpan(redactedText, /\b(\d{1,3})[\s-]day(?:s)?\s+(?:family\s+|winter\s+|international\s+)?trip\b/i);
    const tripDays = tripHit ? Number(tripHit.match[1]) : null;
    rawMetrics.tripDays = tripDays;
    fields.push({
      key: 'tripDays',
      label: 'Typical Out-of-Province Trip',
      value: tripDays,
      displayValue: tripDays !== null ? `${tripDays} days` : 'Not stated',
      confidence: tripDays !== null ? 'high' : 'medium',
      span: tripHit?.span ?? null,
    });

    const stabilityHit = findSpan(
      redactedText,
      /(?:stability\s+(?:is\s+)?|adjusted\s+|changed\s+)(\d{1,3})\s+days?\b/i,
    );
    const stabilityDays = stabilityHit ? Number(stabilityHit.match[1]) : null;
    rawMetrics.preExistingStabilityDays = stabilityDays;
    fields.push({
      key: 'preExistingStabilityDays',
      label: 'Pre-Existing Condition Stability',
      value: stabilityDays,
      displayValue: stabilityDays !== null ? `${stabilityDays} days stable` : 'None reported',
      confidence: stabilityDays !== null ? 'high' : 'medium',
      span: stabilityHit?.span ?? null,
    });

    const cdcpNotEligible = findSpan(redactedText, /\bnot\s+eligible\s+for\s+(?:the\s+)?(?:federal\s+)?(?:canadian dental care plan|cdcp)\b/i);
    const cdcpEligibleHit = !cdcpNotEligible
      ? findSpan(redactedText, /\b(?:enrolled in|eligible for|qualif(?:y|ies) for)\s+(?:the\s+)?(?:federal\s+)?(?:canadian dental care plan|cdcp)\b/i)
      : null;
    const cdcpEligible = cdcpNotEligible ? false : Boolean(cdcpEligibleHit);
    rawMetrics.cdcpEligible = cdcpEligible;
    fields.push({
      key: 'cdcpEligible',
      label: 'CDCP Dental Eligibility',
      value: cdcpEligible,
      displayValue: cdcpEligible ? 'Enrolled / Eligible' : 'Not eligible',
      confidence: cdcpEligibleHit || cdcpNotEligible ? 'high' : 'medium',
      span: (cdcpEligibleHit ?? cdcpNotEligible)?.span ?? null,
    });

    const massageHit = findSpan(redactedText, /\b(?:massage\s+therapist|acupuncturist|naturopath|osteopath|psychotherap(?:y|ist))\b/i);
    rawMetrics.usesBroadParamedical = Boolean(massageHit);
    fields.push({
      key: 'usesBroadParamedical',
      label: 'Paramedical Beyond Chiro/Physio',
      value: Boolean(massageHit),
      displayValue: massageHit ? 'Yes (massage/psychotherapy/other)' : 'Not stated',
      confidence: massageHit ? 'high' : 'medium',
      span: massageHit?.span ?? null,
    });

    const midYearPsaHit = findSpan(
      redactedText,
      /\b(?:start\s+(?:date[:\s]+)?(?:july|august|september|october|november|june)\b|personal\s+spending\s+account)\b/i,
    );
    rawMetrics.asksMidYearPsa = Boolean(midYearPsaHit);
    if (midYearPsaHit) {
      fields.push({
        key: 'asksMidYearPsa',
        label: 'Mid-Year PSA Reset Check',
        value: true,
        displayValue: 'July/mid-year start — PSA deposits Jan 1',
        confidence: 'high',
        span: midYearPsaHit.span,
      });
    }
  } else if (productLine === 'term_life') {
    const faceHit = findSpan(redactedText, /(?:Death Benefit|Coverage Amount|Face Amount)[:\s]*\$([\d,]+)/i);
    const faceAmount = faceHit ? parseCurrency(faceHit.match[1]) : null;
    rawMetrics.faceAmount = faceAmount;
    fields.push({
      key: 'faceAmount',
      label: 'Death Benefit',
      value: faceAmount,
      displayValue: faceAmount ? `$${faceAmount.toLocaleString()}` : 'Missing',
      confidence: faceAmount ? 'high' : 'missing',
      span: faceHit?.span ?? null,
    });
    if (!faceAmount) missingRequired.push('Death benefit amount');

    const termHit = findSpan(redactedText, /\b(?:Term Length[:\s]*(\d{2})\s*years?|Term\s+(\d{2}))\b/i);
    const termYears = termHit ? Number(termHit.match[1] || termHit.match[2]) : null;
    rawMetrics.termYears = termYears;
    fields.push({
      key: 'termYears',
      label: 'Term Length',
      value: termYears,
      displayValue: termYears ? `${termYears}-year term` : 'Missing',
      confidence: termYears ? 'high' : 'missing',
      span: termHit?.span ?? null,
    });
    if (!termYears) missingRequired.push('Term length');

    const inForceHit = findSpan(
      redactedText,
      /\b(?:In force for\s+(\d+)\s+years?|Effective Date[:\s]*(\d{4}-\d{2}-\d{2}))\b/i,
    );
    let inForceYears: number | null = null;
    if (inForceHit) {
      if (inForceHit.match[1]) {
        inForceYears = Number(inForceHit.match[1]);
      } else if (inForceHit.match[2]) {
        const effYear = Number(inForceHit.match[2].slice(0, 4));
        inForceYears = Math.max(0, 2026 - effYear);
      }
    }
    rawMetrics.inForceYears = inForceYears;
    fields.push({
      key: 'inForceYears',
      label: 'Existing Policy Age',
      value: inForceYears,
      displayValue: inForceYears !== null ? `${inForceYears}+ years in force` : 'New policy (no replacement)',
      confidence: inForceHit ? 'high' : 'medium',
      span: inForceHit?.span ?? null,
    });

    const premHit = findSpan(redactedText, /(?:Current Monthly Premium|Monthly Premium)[:\s]*\$([\d,.]+)\s*\/?\s*(?:month|mo)?/i);
    const currentMonthly = premHit ? parseCurrency(premHit.match[1]) : null;
    rawMetrics.currentMonthlyCad = currentMonthly;
    fields.push({
      key: 'currentMonthlyCad',
      label: 'Current Monthly Premium',
      value: currentMonthly,
      displayValue: currentMonthly !== null ? `$${currentMonthly.toFixed(2)}/mo` : 'Not stated',
      confidence: currentMonthly !== null ? 'high' : 'medium',
      span: premHit?.span ?? null,
    });

    const ageHit = findSpan(redactedText, /\bAge[:\s]+(\d{1,2})\b/i);
    const age = ageHit ? Number(ageHit.match[1]) : null;
    rawMetrics.age = age;
    fields.push({
      key: 'age',
      label: 'Actual Age',
      value: age,
      displayValue: age !== null ? `${age} years old` : 'Missing',
      confidence: age !== null ? 'high' : 'missing',
      span: ageHit?.span ?? null,
    });
    if (age === null) missingRequired.push('Applicant age / DOB');

    const nearBdayHit = findSpan(redactedText, /\bnext birthday in\s+([1-5])\s+months?\b/i);
    const monthsToNextBirthday = nearBdayHit ? Number(nearBdayHit.match[1]) : null;
    rawMetrics.monthsToNextBirthday = monthsToNextBirthday;
    fields.push({
      key: 'monthsToNextBirthday',
      label: 'Insurance Age Nearest Birthday',
      value: monthsToNextBirthday !== null && age !== null ? age + 1 : age,
      displayValue:
        monthsToNextBirthday !== null && age !== null
          ? `Rated as Age ${age + 1} (${monthsToNextBirthday} mo to birthday)`
          : age !== null
            ? `Rated as Age ${age}`
            : 'Unknown',
      confidence: nearBdayHit ? 'high' : 'medium',
      span: nearBdayHit?.span ?? null,
    });

    const permHit = findSpan(redactedText, /\bconvert[^.\n]{0,45}(?:permanent|whole life|universal life)\b/i);
    rawMetrics.wantsPermanentConversion = Boolean(permHit);
    fields.push({
      key: 'wantsPermanentConversion',
      label: 'Permanent Conversion Expectation',
      value: Boolean(permHit),
      displayValue: permHit ? 'Yes (expects whole/permanent conversion)' : 'None stated',
      confidence: permHit ? 'high' : 'medium',
      span: permHit?.span ?? null,
    });

    const childHit = findSpan(
      redactedText,
      /\b(?:two|one|three|\d+)\s+child(?:ren)?[^.\n]{0,55}(?:ages?\s+[\d,\sand]+|under legal guardianship)\b/i,
    );
    rawMetrics.hasEligibleChildren = Boolean(childHit);
    fields.push({
      key: 'hasEligibleChildren',
      label: 'Eligible Children (6m–18y)',
      value: Boolean(childHit),
      displayValue: childHit ? 'Yes ($10k/child free rider applies)' : 'None stated',
      confidence: childHit ? 'high' : 'medium',
      span: childHit?.span ?? null,
    });

    const spouseHit = findSpan(redactedText, /\b(?:spouse|partner)[^.\n]{0,45}(?:applying together|joint|couples|also interested)\b/i);
    rawMetrics.hasPartnerApplying = Boolean(spouseHit);
    fields.push({
      key: 'hasPartnerApplying',
      label: 'Couples 10% Year-1 Discount',
      value: Boolean(spouseHit),
      displayValue: spouseHit ? 'Eligible (10% off Year 1)' : 'Single applicant',
      confidence: spouseHit ? 'high' : 'medium',
      span: spouseHit?.span ?? null,
    });

    const smokerHit = findSpan(redactedText, /\b(Non-Smoker|Smoker)\b/i);
    const isSmoker = smokerHit ? smokerHit.match[1].toLowerCase() === 'smoker' : false;
    rawMetrics.isSmoker = isSmoker;
    fields.push({
      key: 'isSmoker',
      label: 'Nicotine / Tobacco Class',
      value: isSmoker,
      displayValue: smokerHit ? smokerHit.match[1] : 'Not stated',
      confidence: smokerHit ? 'high' : 'missing',
      span: smokerHit?.span ?? null,
    });
  } else {
    // auto_home
    const vehicleHit = findSpan(redactedText, /Vehicle[:\s]+([^\n|]+)/i);
    rawMetrics.vehicle = vehicleHit ? vehicleHit.match[1].trim() : null;
    fields.push({
      key: 'vehicle',
      label: 'Vehicle',
      value: rawMetrics.vehicle,
      displayValue: (rawMetrics.vehicle as string) ?? 'Missing',
      confidence: vehicleHit ? 'high' : 'missing',
      span: vehicleHit?.span ?? null,
    });
    if (!vehicleHit) missingRequired.push('Vehicle year/make/model');

    const vinHit = findSpan(redactedText, /VIN[:\s]+(\[REDACTED_VIN_\d+\]|[A-HJ-NPR-Z0-9]{17})/i);
    rawMetrics.hasVin = Boolean(vinHit);
    fields.push({
      key: 'hasVin',
      label: 'VIN Captured (Isolated)',
      value: Boolean(vinHit),
      displayValue: vinHit ? 'Captured & redacted for quote API' : 'Missing — required to bind',
      confidence: vinHit ? 'high' : 'missing',
      span: vinHit?.span ?? null,
    });
    if (!vinHit) missingRequired.push('17-character Vehicle Identification Number (VIN)');

    const tplHit = findSpan(redactedText, /Third Party Liability[:\s]*\$([\d,]+)/i);
    const tpl = tplHit ? parseCurrency(tplHit.match[1]) : null;
    rawMetrics.thirdPartyLiability = tpl;
    fields.push({
      key: 'thirdPartyLiability',
      label: 'Third Party Liability',
      value: tpl,
      displayValue: tpl ? `$${tpl.toLocaleString()}` : 'Missing',
      confidence: tpl ? 'high' : 'missing',
      span: tplHit?.span ?? null,
    });
    if (!tpl) missingRequired.push('Third Party Liability limit');

    const opcf44Hit = findSpan(redactedText, /OPCF\s*44R[^.\n|]{0,45}/i);
    rawMetrics.hasOpcf44r = Boolean(opcf44Hit);
    fields.push({
      key: 'hasOpcf44r',
      label: 'OPCF 44R Family Protection',
      value: Boolean(opcf44Hit),
      displayValue: opcf44Hit ? 'Active — must match on remarket' : 'Not detected',
      confidence: opcf44Hit ? 'high' : 'medium',
      span: opcf44Hit?.span ?? null,
    });

    const collHit = findSpan(redactedText, /Collision Deductible[:\s]*\$([\d,]+)/i);
    const compHit = findSpan(redactedText, /Comprehensive Deductible[:\s]*\$([\d,]+)/i);
    rawMetrics.collisionDeductible = collHit ? parseCurrency(collHit.match[1]) : null;
    rawMetrics.comprehensiveDeductible = compHit ? parseCurrency(compHit.match[1]) : null;
    fields.push({
      key: 'deductibles',
      label: 'Collision / Comp Deductibles',
      value: collHit && compHit ? `${rawMetrics.collisionDeductible}/${rawMetrics.comprehensiveDeductible}` : null,
      displayValue:
        collHit && compHit
          ? `$${rawMetrics.collisionDeductible} Coll / $${rawMetrics.comprehensiveDeductible} Comp`
          : 'Missing deductible(s)',
      confidence: collHit && compHit ? 'high' : 'missing',
      span: collHit?.span ?? compHit?.span ?? null,
    });
    if (!collHit || !compHit) missingRequired.push('Collision & Comprehensive deductibles');

    const renAutoHit = findSpan(redactedText, /Renewal Annual Auto Premium[:\s]*\$([\d,]+)/i);
    const expAutoHit = findSpan(redactedText, /Expiring Annual Auto Premium[:\s]*\$([\d,]+)/i);
    const renAuto = renAutoHit ? parseCurrency(renAutoHit.match[1]) : null;
    const expAuto = expAutoHit ? parseCurrency(expAutoHit.match[1]) : null;
    rawMetrics.renewalAutoAnnual = renAuto;
    rawMetrics.expiringAutoAnnual = expAuto;
    fields.push({
      key: 'renewalAutoAnnual',
      label: 'Renewal Auto Premium',
      value: renAuto,
      displayValue:
        renAuto && expAuto
          ? `$${renAuto.toLocaleString()}/yr (was $${expAuto.toLocaleString()}/yr, +${Math.round(((renAuto - expAuto) / expAuto) * 100)}%)`
          : renAuto
            ? `$${renAuto.toLocaleString()}/yr`
            : 'Not stated',
      confidence: renAuto ? 'high' : 'medium',
      span: renAutoHit?.span ?? null,
    });

    const homeHit = findSpan(redactedText, /Dwelling Coverage[:\s]*\$([\d,]+)/i);
    const sewerHit = findSpan(redactedText, /Sewer Backup[^.\n|]{0,40}/i);
    const overlandHit = findSpan(redactedText, /Overland Water[^.\n|]{0,30}/i);
    rawMetrics.hasHomeSection = Boolean(homeHit);
    rawMetrics.hasSewerBackup = Boolean(sewerHit);
    rawMetrics.hasOverlandWater = Boolean(overlandHit);
    fields.push({
      key: 'homeBundle',
      label: 'Home Section & Water Endorsements',
      value: Boolean(homeHit),
      displayValue: homeHit
        ? `Dwelling $${parseCurrency(homeHit.match[1]).toLocaleString()} | Sewer Backup ${sewerHit ? 'Yes' : 'No'} | Overland ${overlandHit ? 'Yes' : 'No'}`
        : 'Auto-only (no home declarations)',
      confidence: homeHit ? 'high' : 'medium',
      span: homeHit?.span ?? null,
    });

    const convMissingHit = findSpan(
      redactedText,
      /\b(?:ticket\/conviction history not stated|convictions? not stated|mvr missing|driver(?:'s)? license not stated)\b/i,
    );
    const convStatedHit = !convMissingHit
      ? findSpan(redactedText, /\b(?:0 minor convictions|no convictions|0 tickets|minor convictions?:\s*\d+)\b/i)
      : null;
    rawMetrics.hasConvictionHistory = Boolean(convStatedHit);
    fields.push({
      key: 'hasConvictionHistory',
      label: 'Ticket / Conviction History (3-Yr MVR)',
      value: Boolean(convStatedHit),
      displayValue: convStatedHit ? 'Stated on document' : 'Missing — broker must verify before firm quote',
      confidence: convStatedHit ? 'high' : 'missing',
      span: (convMissingHit ?? convStatedHit)?.span ?? null,
    });
    if (!convStatedHit) missingRequired.push('3-year ticket / conviction history (MVR)');
  }

  return {
    productLine,
    fields,
    missingRequired,
    rawMetrics,
  };
}
