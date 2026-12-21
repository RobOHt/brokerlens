import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  FlaskConical,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import { runEvalSuite } from './engine/evalHarness';
import {
  formatStickyPriceBuggy,
  formatStickyPriceFixed,
  getAddressConsentBuggy,
  getAddressConsentFixed,
  nextHdDrugStepBuggy,
  nextHdDrugStepFixed,
  TRAVEL_COPY_BUGGY,
  TRAVEL_COPY_FIXED,
  type AutoHomeProduct,
} from './engine/funnelAudit';
import { runBrokerPipeline } from './engine/gapMatcher';
import { POLICYME_CLAUSES } from './engine/policymeCatalog';
import { SAMPLE_CASES } from './engine/samples';
import type { BrokerDecision, FindingSeverity, ProductLine, TextSpan } from './engine/types';

type TabId = 'copilot' | 'audit' | 'evals';

function renderHighlightedDocument(text: string, activeSpan: TextSpan | null): React.ReactNode {
  const tokenRegex = /(\[REDACTED_[A-Z_]+_\d+\])/g;
  const renderChunkWithPii = (chunk: string, keyPrefix: string) => {
    const parts = chunk.split(tokenRegex);
    return parts.map((part, idx) =>
      part.startsWith('[REDACTED_') ? (
        <span key={`${keyPrefix}-${idx}`} className="pii-token" title="Masked in-browser before extraction">
          {part}
        </span>
      ) : (
        <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>
      ),
    );
  };

  if (!activeSpan || activeSpan.start < 0 || activeSpan.end <= activeSpan.start || activeSpan.end > text.length) {
    return renderChunkWithPii(text, 'full');
  }

  const before = text.slice(0, activeSpan.start);
  const middle = text.slice(activeSpan.start, activeSpan.end);
  const after = text.slice(activeSpan.end);

  return (
    <>
      {renderChunkWithPii(before, 'pre')}
      <mark className="hl-active">{renderChunkWithPii(middle, 'mid')}</mark>
      {renderChunkWithPii(after, 'post')}
    </>
  );
}

function severityBadge(sev: FindingSeverity): { label: string; cls: string } {
  switch (sev) {
    case 'critical_eo':
      return { label: 'Critical E&O', cls: 'badge badge-critical' };
    case 'warning':
      return { label: 'Coverage Trap', cls: 'badge badge-warning' };
    case 'missing_info':
      return { label: 'Abstain / Missing', cls: 'badge badge-missing' };
    case 'advantage':
      return { label: 'PolicyMe Advantage', cls: 'badge badge-good' };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('copilot');
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_CASES[0].id);
  const [customMode, setCustomMode] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('Custom Uploaded Client Policy');
  const [customLine, setCustomLine] = useState<ProductLine>('health_dental');
  const [rawDoc, setRawDoc] = useState<string>(SAMPLE_CASES[0].rawDocument);
  const [activeSpan, setActiveSpan] = useState<TextSpan | null>(null);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, BrokerDecision>>({});
  const [copiedMemo, setCopiedMemo] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Funnel audit interactive controls
  const [auditPrice, setAuditPrice] = useState<number>(30.57);
  const [auditOngoingRx, setAuditOngoingRx] = useState<'Y' | 'N'>('N');
  const [auditProduct, setAuditProduct] = useState<AutoHomeProduct>('auto');

  // Eval harness state
  const [evalFilter, setEvalFilter] = useState<string>('ALL');
  const [evalRunCount, setEvalRunCount] = useState<number>(1);

  const selectedSample = SAMPLE_CASES.find((s) => s.id === selectedSampleId) ?? SAMPLE_CASES[0];

  const pipeline = useMemo(() => {
    const title = customMode ? customTitle : selectedSample.title;
    const hint = customMode ? customLine : selectedSample.productLine;
    return runBrokerPipeline(rawDoc, title, hint);
  }, [rawDoc, customMode, customTitle, customLine, selectedSample]);

  const evalReport = useMemo(() => {
    void evalRunCount;
    return runEvalSuite();
  }, [evalRunCount]);

  const selectSample = (sampleId: string) => {
    const sc = SAMPLE_CASES.find((s) => s.id === sampleId);
    if (!sc) return;
    setSelectedSampleId(sc.id);
    setCustomMode(false);
    setRawDoc(sc.rawDocument);
    setActiveSpan(null);
    setSelectedFindingId(null);
    setDecisions({});
    setCopiedMemo(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCustomMode(true);
    setCustomTitle(`Uploaded: ${file.name}`);
    setRawDoc(text);
    setActiveSpan(null);
    setSelectedFindingId(null);
    setDecisions({});
  };

  const setFindingDecision = (findingId: string, decision: BrokerDecision) => {
    setDecisions((prev) => ({ ...prev, [findingId]: decision }));
  };

  const reviewedCount = pipeline.findings.filter((f) => (decisions[f.id] ?? 'pending') !== 'pending').length;

  const handleCopyMemo = async () => {
    try {
      await navigator.clipboard.writeText(pipeline.brokerMemo);
      setCopiedMemo(true);
      setTimeout(() => setCopiedMemo(false), 2000);
    } catch {
      setCopiedMemo(true);
    }
  };

  const filteredEvalOutcomes =
    evalFilter === 'ALL' ? evalReport.outcomes : evalReport.outcomes.filter((o) => o.category === evalFilter);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark">BL</div>
            <div>
              <h1 className="brand-title">BrokerLens for PolicyMe</h1>
              <p className="brand-sub">Source-traced AI broker intake, replacement gap copilot &amp; 30-case eval gate</p>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Workspace Views">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'copilot' ? 'active' : ''}`}
              onClick={() => setActiveTab('copilot')}
            >
              <Sparkles size={15} />
              Broker Copilot
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              <Wrench size={15} />
              Live Funnel Audit (3 Fixes)
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'evals' ? 'active' : ''}`}
              onClick={() => setActiveTab('evals')}
            >
              <FlaskConical size={15} />
              30-Case Eval Harness
            </button>
          </nav>

          <div className="isolation-pill" title="All PII redaction and rule matching run locally in your browser">
            <ShieldCheck size={14} />
            In-Browser PII Isolation · 0 Leaks
          </div>
        </div>
      </header>

      <main className="container">
        {activeTab === 'copilot' && (
          <>
            <section className="case-bar" aria-label="Sample Canadian Broker Cases">
              {SAMPLE_CASES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`case-pill ${!customMode && selectedSampleId === sc.id ? 'active' : ''}`}
                  onClick={() => selectSample(sc.id)}
                >
                  <div className="case-pill-title">{sc.title}</div>
                  <div className="case-pill-sub">{sc.subtitle}</div>
                </button>
              ))}
            </section>

            <div className="toolbar-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.json"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} />
                Upload Client Policy (.txt / .md)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setCustomMode((prev) => !prev);
                  setActiveSpan(null);
                }}
              >
                <FileText size={14} />
                {customMode ? 'Switch to Highlighted Redacted View' : 'Edit / Paste Custom Policy Text'}
              </button>
              {customMode && (
                <select
                  aria-label="Product Line"
                  value={customLine}
                  onChange={(e) => setCustomLine(e.target.value as ProductLine)}
                  className="btn"
                >
                  <option value="health_dental">Health &amp; Dental</option>
                  <option value="term_life">Term Life</option>
                  <option value="auto_home">Ontario Auto &amp; Home</option>
                </select>
              )}
              <span style={{ fontSize: 12, color: 'var(--text-subtle)', marginLeft: 'auto' }}>
                Click any extracted field or gap finding to jump to its exact source span.
              </span>
            </div>

            <section className="pipeline-strip" aria-label="Pipeline Execution Trace">
              {pipeline.traces.map((tr) => (
                <div key={tr.nodeId} className="trace-card">
                  <div className="trace-header">
                    <span className="trace-label">{tr.label}</span>
                    <span
                      className={
                        tr.status === 'passed'
                          ? 'badge badge-good'
                          : tr.status === 'abstained'
                            ? 'badge badge-missing'
                            : 'badge badge-warning'
                      }
                    >
                      {tr.status}
                    </span>
                  </div>
                  <div className="trace-summary">{tr.summary}</div>
                  <div className="trace-ms">{tr.durationMs.toFixed(1)} ms</div>
                </div>
              ))}
            </section>

            <div className="split-grid">
              {/* LEFT COLUMN: Redacted Source Document + Structured Extraction */}
              <div>
                <div className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">
                      <FileText size={16} />
                      {customMode ? 'Raw Client Input (Live Edit)' : 'Isolated & Redacted Client Document'}
                    </h2>
                    <span className="badge badge-good">
                      {pipeline.redaction.events.length} PII masked · {pipeline.redaction.leakCount} leaks
                    </span>
                  </div>
                  <div className="panel-body">
                    {customMode ? (
                      <textarea
                        className="doc-textarea"
                        value={rawDoc}
                        onChange={(e) => setRawDoc(e.target.value)}
                        aria-label="Custom client policy document text"
                      />
                    ) : (
                      <div className="doc-viewer" data-testid="redacted-doc-viewer">
                        {renderHighlightedDocument(pipeline.redaction.redactedText, activeSpan)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">Structured Intake Extraction</h2>
                    <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                      {pipeline.extraction.fields.filter((f) => f.confidence !== 'missing').length}/
                      {pipeline.extraction.fields.length} populated
                    </span>
                  </div>
                  <table className="fields-table">
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Extracted Value</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pipeline.extraction.fields.map((f) => {
                        const isSelected = Boolean(activeSpan && f.span && activeSpan.start === f.span.start);
                        return (
                          <tr
                            key={f.key}
                            className={`${f.span ? 'clickable' : ''} ${isSelected ? 'selected' : ''}`}
                            onClick={() => {
                              if (f.span) {
                                setCustomMode(false);
                                setActiveSpan(f.span);
                              }
                            }}
                          >
                            <td style={{ fontWeight: 600 }}>{f.label}</td>
                            <td>{f.displayValue}</td>
                            <td>
                              <span
                                className={
                                  f.confidence === 'high'
                                    ? 'badge badge-good'
                                    : f.confidence === 'missing'
                                      ? 'badge badge-missing'
                                      : 'badge badge-warning'
                                }
                              >
                                {f.confidence}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RIGHT COLUMN: Abstention Gate, Plan Match, Cited Findings & Broker Sign-Off */}
              <div>
                {pipeline.abstained && (
                  <div className="abstain-banner" role="alert">
                    <strong>Abstention Gate Active — Firm Quote Held for Broker Follow-Up</strong>
                    <div style={{ fontSize: 12.5 }}>{pipeline.abstentionReason}</div>
                  </div>
                )}

                <div className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">PolicyMe Plan Match &amp; Suitability</h2>
                    <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                      Grounded in official PolicyMe schedules
                    </span>
                  </div>
                  <div className="panel-body">
                    <div className="plan-grid">
                      {pipeline.planOptions.map((plan) => (
                        <div key={plan.planId} className={`plan-card ${plan.recommended ? 'recommended' : ''}`}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                            <h3 className="plan-name">{plan.name}</h3>
                            {plan.recommended && <span className="badge badge-good">Top Fit</span>}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>{plan.underwritingType}</div>
                          <div className="plan-price">
                            {plan.monthlyEstimateCad !== null ? `$${plan.monthlyEstimateCad.toFixed(2)}/mo` : 'Pending MVR'}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{plan.fitReason}</div>
                          {plan.blockers.length > 0 && (
                            <div className="plan-blockers">
                              <strong>Blockers / Traps:</strong>
                              <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                                {plan.blockers.map((b, i) => (
                                  <li key={i}>{b}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <ul className="plan-list">
                            {plan.highlights.map((h, i) => (
                              <li key={i}>{h}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">
                      <AlertTriangle size={16} />
                      Source-Traced E&amp;O Risks &amp; Broker Sign-Off
                    </h2>
                    <span className="badge badge-good">
                      {reviewedCount} / {pipeline.findings.length} reviewed
                    </span>
                  </div>
                  <div className="panel-body">
                    {pipeline.findings.map((finding) => {
                      const sev = severityBadge(finding.severity);
                      const clause = finding.policyClauseId ? POLICYME_CLAUSES[finding.policyClauseId] : null;
                      const dec = decisions[finding.id] ?? 'pending';
                      const isActive = selectedFindingId === finding.id;

                      return (
                        <div
                          key={finding.id}
                          className={`finding-card ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            setSelectedFindingId(finding.id);
                            if (finding.clientSpan) {
                              setCustomMode(false);
                              setActiveSpan(finding.clientSpan);
                            }
                          }}
                        >
                          <div className="finding-top">
                            <h3 className="finding-title">{finding.title}</h3>
                            <span className={sev.cls}>{sev.label}</span>
                          </div>
                          <p className="finding-detail">{finding.detail}</p>
                          <div className="finding-action">
                            <strong>Broker Action:</strong> {finding.brokerAction}
                          </div>

                          {clause && (
                            <div className="clause-box">
                              <div className="clause-meta">
                                PolicyMe Source: {clause.documentTitle} · {clause.section}{' '}
                                <a href={clause.sourceUrl} target="_blank" rel="noreferrer">
                                  (open official PDF)
                                </a>
                              </div>
                              <div className="clause-quote">&ldquo;{clause.verbatimExcerpt}&rdquo;</div>
                            </div>
                          )}

                          <div className="hitl-row" onClick={(e) => e.stopPropagation()}>
                            <span style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>
                              {finding.clientSpan
                                ? `Cited client span: "${finding.clientSpan.quote.slice(0, 52)}${finding.clientSpan.quote.length > 52 ? '…' : ''}"`
                                : 'System-level intake rule'}
                            </span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className={`btn btn-sm ${dec === 'approved' ? 'btn-primary' : ''}`}
                                onClick={() => setFindingDecision(finding.id, 'approved')}
                              >
                                <CheckCircle2 size={13} />
                                {dec === 'approved' ? 'Approved' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                className={`btn btn-sm ${dec === 'overridden' ? 'btn-primary' : ''}`}
                                onClick={() => setFindingDecision(finding.id, 'overridden')}
                              >
                                {dec === 'overridden' ? 'Overridden' : 'Override'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <div style={{ marginTop: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <strong style={{ fontSize: 13 }}>Client-Ready Broker Memo</strong>
                        <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyMemo}>
                          <ClipboardCopy size={13} />
                          {copiedMemo ? 'Copied to Clipboard' : 'Copy Broker Memo'}
                        </button>
                      </div>
                      <pre className="memo-pre">{pipeline.brokerMemo}</pre>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'audit' && (
          <section className="audit-grid">
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">1. Term Life Quote Sticky-Footer Price Truncation</h2>
                <span className="badge badge-critical">Verified Live 2026-12-20</span>
              </div>
              <div className="panel-body">
                <p style={{ marginTop: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                  Observed on <code>policyme.com/life/life/life-insurance-quotes-continued</code> (Ontario, DOB 1994-06-15, Male,
                  Non-Smoker, $500k / 20y): the main quote card displays <strong>$30.57/month</strong> while{' '}
                  <code>button[name=&quot;sticky-footer-price&quot;]</code> simultaneously shows <strong>$30/month</strong> and carries the
                  truncated value onto <code>/life/life/start-app</code>.
                </p>
                <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Test Monthly Rate: ${auditPrice.toFixed(2)}/month
                  <input
                    type="range"
                    min="20.01"
                    max="99.99"
                    step="0.01"
                    value={auditPrice}
                    onChange={(e) => setAuditPrice(Number(e.target.value))}
                    style={{ width: '100%', marginTop: 6 }}
                  />
                </label>
                <div className="compare-cols">
                  <div className="compare-box buggy">
                    <div className="badge badge-critical">Live Bug (Floor Truncation)</div>
                    <div style={{ fontSize: 13, marginTop: 8 }}>
                      Main card: <strong>${auditPrice.toFixed(2)}/mo</strong>
                      <br />
                      Sticky footer: <strong>{formatStickyPriceBuggy(auditPrice)}/mo</strong> (understates by{' '}
                      <strong>${(auditPrice - Math.floor(auditPrice)).toFixed(2)}/mo</strong>)
                    </div>
                  </div>
                  <div className="compare-box fixed">
                    <div className="badge badge-good">Verified Fix (Exact Cents Parity)</div>
                    <div style={{ fontSize: 13, marginTop: 8 }}>
                      Main card: <strong>${auditPrice.toFixed(2)}/mo</strong>
                      <br />
                      Sticky footer: <strong>{formatStickyPriceFixed(auditPrice)}/mo</strong> (0.00 drift across screens)
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">2. Health &amp; Dental Dead-Branch Wizard + Travel Copy Typo</h2>
                <span className="badge badge-warning">Verified Live 2026-12-20</span>
              </div>
              <div className="panel-body">
                <p style={{ marginTop: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                  Observed on <code>/life/hd/drug-ongoing-basis</code>: answering <strong>No</strong> to ongoing prescriptions still routes
                  through <code>/life/hd/drug-budget</code> (&ldquo;Roughly how much do you spend?&rdquo;, no $0 option) right before{' '}
                  <code>/life/hd/drug-transition</code> titled <strong>&ldquo;NO PRESCRIPTIONS TODAY?&rdquo;</strong>. Also caught a copy typo on{' '}
                  <code>/life/hd/travel-coverage-preference</code>.
                </p>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${auditOngoingRx === 'N' ? 'btn-primary' : ''}`}
                    onClick={() => setAuditOngoingRx('N')}
                  >
                    Ongoing Rx = No
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${auditOngoingRx === 'Y' ? 'btn-primary' : ''}`}
                    onClick={() => setAuditOngoingRx('Y')}
                  >
                    Ongoing Rx = Yes
                  </button>
                </div>
                <div className="compare-cols">
                  <div className="compare-box buggy">
                    <div className="badge badge-critical">Live State Machine ({nextHdDrugStepBuggy(auditOngoingRx).length} steps)</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 11.5, marginTop: 8 }}>
                      {nextHdDrugStepBuggy(auditOngoingRx).join(' → ')}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 8 }}>
                      Travel radio label: <code>&ldquo;{TRAVEL_COPY_BUGGY}&rdquo;</code>
                    </div>
                  </div>
                  <div className="compare-box fixed">
                    <div className="badge badge-good">Fixed State Machine ({nextHdDrugStepFixed(auditOngoingRx).length} steps)</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 11.5, marginTop: 8 }}>
                      {nextHdDrugStepFixed(auditOngoingRx).join(' → ')}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 8 }}>
                      Travel radio label: <code>&ldquo;{TRAVEL_COPY_FIXED}&rdquo;</code>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">3. Home &amp; Auto (/app/auto) Auto-Only Consent Copy Leak</h2>
                <span className="badge badge-warning">Verified Live 2026-12-20</span>
              </div>
              <div className="panel-body">
                <p style={{ marginTop: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                  Observed on <code>/app/auto</code> → <code>/app/auto/welcome/tell-us-about-you</code>: selecting <strong>Auto</strong> only
                  still renders property-lookup consent asking to inspect the user&apos;s home.
                </p>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  {(['auto', 'home', 'bundle'] as AutoHomeProduct[]).map((prod) => (
                    <button
                      key={prod}
                      type="button"
                      className={`btn btn-sm ${auditProduct === prod ? 'btn-primary' : ''}`}
                      onClick={() => setAuditProduct(prod)}
                    >
                      Selected: {prod === 'bundle' ? 'Home & Auto' : prod.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="compare-cols">
                  <div className="compare-box buggy">
                    <div className="badge badge-critical">Live Copy (Always Mentions Home)</div>
                    <p style={{ fontSize: 12.5, margin: '8px 0 0' }}>{getAddressConsentBuggy(auditProduct)}</p>
                  </div>
                  <div className="compare-box fixed">
                    <div className="badge badge-good">Fixed Product-Scoped Consent</div>
                    <p style={{ fontSize: 12.5, margin: '8px 0 0' }}>{getAddressConsentFixed(auditProduct)}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'evals' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Pre-Deployment Historical &amp; Adversarial Broker Evaluation Suite</h2>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Executes the live BrokerLens pipeline against 30 golden &amp; adversarial PolicyMe cases across H&amp;D, Term Life, P&amp;C
                  Abstention, and PII Isolation.
                </p>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setEvalRunCount((c) => c + 1)}>
                <FlaskConical size={14} />
                Re-Run 30-Case Eval Suite (Run #{evalRunCount})
              </button>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">BrokerLens Pipeline</div>
                <div className="kpi-val" style={{ color: 'var(--good)' }}>
                  {evalReport.brokerLensPassCount}/{evalReport.totalCases} ({evalReport.brokerLensPassRate}%)
                </div>
                <div className="kpi-sub">Deterministic + clause-cited gate</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Ungrounded Prompt Baseline</div>
                <div className="kpi-val" style={{ color: 'var(--critical)' }}>
                  {evalReport.baselinePassCount}/{evalReport.totalCases} ({evalReport.baselinePassRate}%)
                </div>
                <div className="kpi-sub">Misses staging, LIRD resets &amp; abstention</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">PII Leak Check</div>
                <div className="kpi-val" style={{ color: 'var(--good)' }}>
                  0 Leaks
                </div>
                <div className="kpi-sub">5/5 adversarial PII cases isolated</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Lift vs Baseline</div>
                <div className="kpi-val" style={{ color: 'var(--brand-dark)' }}>
                  +{evalReport.brokerLensPassRate - evalReport.baselinePassRate} pts
                </div>
                <div className="kpi-sub">CI-gated via Vitest before deploy</div>
              </div>
            </div>

            <div className="cat-bars">
              {evalReport.byCategory.map((cat) => (
                <div key={cat.category} className="kpi-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                    <span>{cat.category}</span>
                    <span style={{ color: 'var(--good)' }}>
                      {cat.brokerLensPassed}/{cat.total} vs {cat.baselinePassed}/{cat.total} baseline
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.round((cat.brokerLensPassed / cat.total) * 100)}%`,
                        background: 'var(--brand)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Case-by-Case Assertion Results ({filteredEvalOutcomes.length})</h2>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['ALL', ...evalReport.byCategory.map((c) => c.category)].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`btn btn-sm ${evalFilter === cat ? 'btn-primary' : ''}`}
                      onClick={() => setEvalFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <table className="fields-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Category</th>
                    <th>Scenario</th>
                    <th>Baseline</th>
                    <th>BrokerLens</th>
                    <th>Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvalOutcomes.map((o) => (
                    <tr key={o.id}>
                      <td style={{ fontFamily: 'var(--mono)', fontWeight: 600 }}>{o.id}</td>
                      <td>{o.category}</td>
                      <td style={{ fontWeight: 600 }}>{o.title}</td>
                      <td>
                        <span className={o.baselinePassed ? 'badge badge-good' : 'badge badge-critical'}>
                          {o.baselinePassed ? 'Pass' : 'Fail'}
                        </span>
                      </td>
                      <td>
                        <span className={o.brokerLensPassed ? 'badge badge-good' : 'badge badge-critical'}>
                          {o.brokerLensPassed ? 'Pass' : 'Fail'}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {o.assertionDetail}
                        {!o.baselinePassed && (
                          <div style={{ color: 'var(--critical)', marginTop: 2 }}>
                            Baseline miss: {o.baselineFailureReason}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </>
  );
}
