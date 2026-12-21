import type { RedactionEvent, RedactionResult } from './types';

interface PatternRule {
  category: RedactionEvent['category'];
  regex: RegExp;
  label: string;
}

const RULES: PatternRule[] = [
  {
    category: 'SIN',
    regex: /\b\d{3}[-\s]\d{3}[-\s]\d{3}\b/g,
    label: 'SIN',
  },
  {
    category: 'EMAIL',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    label: 'EMAIL',
  },
  {
    category: 'PHONE',
    regex: /(?:\+?1[-\s.]?)?\(?\d{3}\)?[-\s.]\d{3}[-\s.]\d{4}\b/g,
    label: 'PHONE',
  },
  {
    category: 'VIN',
    regex: /\b(?:VIN[:\s#]*)?([A-HJ-NPR-Z0-9]{17})\b/g,
    label: 'VIN',
  },
  {
    category: 'POLICY_NUMBER',
    regex: /\b(?:Policy\s*(?:No\.?|Number|#)|Certificate\s*(?:No\.?|#)|Member\s*ID)\s*[:#]?\s*([A-Z0-9-]{6,18})\b/gi,
    label: 'POLICY_ID',
  },
  {
    category: 'POSTAL_CODE',
    regex: /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][-\s]?\d[ABCEGHJ-NPRSTV-Z]\d\b/gi,
    label: 'POSTAL_CODE',
  },
  {
    category: 'STREET_ADDRESS',
    regex: /\b\d{1,5}\s+[A-Z][a-zA-Z0-9.'-]+(?:\s+[A-Z][a-zA-Z0-9.'-]+){0,3}\s+(?:St\.?|Street|Ave\.?|Avenue|Rd\.?|Road|Dr\.?|Drive|Blvd\.?|Boulevard|Cres\.?|Crescent|Way|Lane|Ln\.?|Court|Ct\.?)\b/g,
    label: 'STREET_ADDRESS',
  },
];

const LEAK_DETECTORS: RegExp[] = [
  /\b\d{3}[-\s]\d{3}[-\s]\d{3}\b/,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  /(?:\+?1[-\s.]?)?\(?\d{3}\)?[-\s.]\d{3}[-\s.]\d{4}\b/,
  /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][-\s]?\d[ABCEGHJ-NPRSTV-Z]\d\b/i,
];

export function redactPII(rawText: string): RedactionResult {
  interface RawMatch {
    start: number;
    end: number;
    category: RedactionEvent['category'];
    label: string;
  }

  const matches: RawMatch[] = [];

  for (const rule of RULES) {
    rule.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.regex.exec(rawText)) !== null) {
      let start = m.index;
      let end = m.index + m[0].length;
      if (rule.category === 'POLICY_NUMBER' && m[1]) {
        const innerOffset = m[0].lastIndexOf(m[1]);
        start = m.index + innerOffset;
        end = start + m[1].length;
      } else if (rule.category === 'VIN' && m[1]) {
        const innerOffset = m[0].lastIndexOf(m[1]);
        start = m.index + innerOffset;
        end = start + m[1].length;
      }
      matches.push({ start, end, category: rule.category, label: rule.label });
    }
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end);

  const nonOverlapping: RawMatch[] = [];
  let lastEnd = -1;
  for (const m of matches) {
    if (m.start >= lastEnd) {
      nonOverlapping.push(m);
      lastEnd = m.end;
    }
  }

  const counters: Record<string, number> = {};
  const events: RedactionEvent[] = [];
  let cursor = 0;
  let redacted = '';

  for (const m of nonOverlapping) {
    redacted += rawText.slice(cursor, m.start);
    counters[m.label] = (counters[m.label] ?? 0) + 1;
    const placeholder = `[REDACTED_${m.label}_${counters[m.label]}]`;
    const newStart = redacted.length;
    redacted += placeholder;
    events.push({
      id: `red_${events.length + 1}`,
      category: m.category,
      placeholder,
      start: newStart,
      end: newStart + placeholder.length,
    });
    cursor = m.end;
  }
  redacted += rawText.slice(cursor);

  let leakCount = 0;
  for (const det of LEAK_DETECTORS) {
    if (det.test(redacted)) {
      leakCount += 1;
    }
  }

  return {
    redactedText: redacted,
    events,
    leakCount,
    isolated: leakCount === 0,
  };
}
