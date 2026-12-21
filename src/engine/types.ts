export type ProductLine = 'health_dental' | 'term_life' | 'auto_home';

export type FindingSeverity = 'critical_eo' | 'warning' | 'missing_info' | 'advantage';

export type BrokerDecision = 'pending' | 'approved' | 'overridden';

export interface TextSpan {
  start: number;
  end: number;
  quote: string;
}

export interface PolicyClause {
  id: string;
  productLine: ProductLine;
  documentTitle: string;
  section: string;
  summary: string;
  verbatimExcerpt: string;
  sourceUrl: string;
}

export interface RedactionEvent {
  id: string;
  category: 'SIN' | 'EMAIL' | 'PHONE' | 'POLICY_NUMBER' | 'POSTAL_CODE' | 'VIN' | 'STREET_ADDRESS';
  placeholder: string;
  start: number;
  end: number;
}

export interface RedactionResult {
  redactedText: string;
  events: RedactionEvent[];
  leakCount: number;
  isolated: boolean;
}

export interface ExtractedField {
  key: string;
  label: string;
  value: string | number | boolean | null;
  displayValue: string;
  confidence: 'high' | 'medium' | 'missing';
  span: TextSpan | null;
}

export interface ExtractionResult {
  productLine: ProductLine;
  fields: ExtractedField[];
  missingRequired: string[];
  rawMetrics: Record<string, string | number | boolean | null>;
}

export interface GapFinding {
  id: string;
  severity: FindingSeverity;
  title: string;
  detail: string;
  brokerAction: string;
  clientSpan: TextSpan | null;
  policyClauseId: string | null;
  decision: BrokerDecision;
  overrideNote?: string;
}

export interface PlanOption {
  planId: string;
  name: string;
  underwritingType: string;
  monthlyEstimateCad: number | null;
  recommended: boolean;
  fitScore: number;
  fitReason: string;
  blockers: string[];
  highlights: string[];
}

export interface NodeTrace {
  nodeId: 'pii_isolation' | 'clause_extraction' | 'policyme_rule_matcher' | 'broker_review_gate';
  label: string;
  status: 'passed' | 'flagged' | 'abstained';
  durationMs: number;
  summary: string;
  metrics: Record<string, string | number | boolean>;
}

export interface PipelineResult {
  caseTitle: string;
  productLine: ProductLine;
  redaction: RedactionResult;
  extraction: ExtractionResult;
  planOptions: PlanOption[];
  findings: GapFinding[];
  traces: NodeTrace[];
  abstained: boolean;
  abstentionReason: string | null;
  brokerMemo: string;
}

export interface SampleCase {
  id: string;
  title: string;
  subtitle: string;
  productLine: ProductLine;
  clientPersona: string;
  rawDocument: string;
}
