'use client';

import dynamic from 'next/dynamic';
import AiAuditDrawer from '@/components/AiAuditDrawer';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Cpu,
  FileText,
  MapPin,
  MessageSquareShare,
  Printer,
  Send,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  DEPARTURE_OPTIONS,
  DIVISIONS,
  INITIAL_BATCHES,
  SCALE_MODES,
  SHOCKS,
  SNAPSHOT_DATE,
  computeShockedAllocations,
  type ApprovalStatus,
  type DecisionType,
  type BatchItem,
  type CityKey,
  type ScaleKey,
  type ShockKey,
} from '@/data/fixtures';
const QuantileChart = dynamic(() => import('@/components/QuantileChart'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[260px] items-center justify-center border border-rule bg-paper-sunk font-mono text-xs text-ink-muted">
      Loading Quantile Chart...
    </div>
  ),
});
const AuditCharts = dynamic(() => import('@/components/AuditCharts'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[260px] items-center justify-center border border-rule bg-paper-sunk font-mono text-xs text-ink-muted">
      Loading FreshRetailNet-50K Benchmarks...
    </div>
  ),
});
const CsvImportModal = dynamic(() => import('@/components/CsvImportModal'), { ssr: false });

const RouteMap = dynamic(() => import('@/components/RouteMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center bg-paper-sunk font-mono text-xs text-ink-muted">
      Loading 8-Division Bangladesh Beat Map...
    </div>
  ),
});

// ---- UI primitives (v2: broadsheet paper / ink, one peach accent) ----
// One button system: primary = Burnt Peach with INK text (peach-on-white
// fails AA for text; ink on peach passes). Secondary = ruled paper.
// Radius: 2px for controls, 0 for surfaces, 10px only for the dark board.
const btnPrimary =
  'tactile inline-flex items-center gap-1.5 rounded-[2px] bg-peach px-3 py-1.5 text-xs font-semibold text-ink hover:bg-peach-hover';
const btnSecondary =
  'tactile inline-flex items-center gap-1.5 rounded-[2px] border border-rule bg-paper-raised px-3 py-1.5 text-xs font-semibold text-ink hover:bg-paper-sunk';
const btnSecondarySm =
  'tactile inline-flex items-center gap-1 rounded-[2px] border border-rule bg-paper-raised px-2 py-1 text-[11px] font-semibold text-ink hover:bg-paper-sunk';

// One badge system: the decision word IS the label, so colour is never
// carried alone. CLEAR gets the peach clearance stamp (peach double ring,
// ink text); ALLOCATE green, BLOCK MOVE red, CUTOFF MISSED amber.
function StatusBadge({ decision }: { decision: DecisionType }) {
  const cls =
    decision === 'ALLOCATE'
      ? 'border-good text-good'
      : decision === 'DUAL-CHANNEL CLEAR'
        ? 'border-peach text-ink outline outline-1 outline-peach outline-offset-[3px]'
        : decision === 'BLOCK MOVE'
          ? 'border-bad text-bad'
          : 'border-amber text-amber';
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-[2px] border-2 px-2 py-0.5 font-mono text-[10px] font-semibold ${cls}`}
    >
      {decision}
    </span>
  );
}

// Group names for the board: GO / CLEAR / HOLD, in the order you act.
const GROUP_LABEL: Record<DecisionType, string> = {
  ALLOCATE: 'GO',
  'DUAL-CHANNEL CLEAR': 'CLEAR',
  'BLOCK MOVE': 'HOLD',
  'BLOCKED: CUTOFF MISSED': 'HOLD',
};

type ViewKey = 'dispatch' | 'simulator' | 'audit' | 'challan';

interface SliderItem {
  id: string;
  label: string;
  val: number;
  setter: (n: number) => void;
  min: number;
  max: number;
  step: number;
  unit: string;
}

/**
 * Split-flap departure time — one tile per character, two-tone halves with
 * a split line. On load the top half settles (72ms/flip, cells 26ms apart,
 * rows 170ms apart, via inline animation-delay). Without animation the tiles
 * read as finished. Bangla stays OUT of flap cells (Latin/mono only).
 */
function FlapTime({
  label,
  rowIndex,
  cutoff,
}: {
  label: string;
  rowIndex: number;
  cutoff: boolean;
}) {
  return (
    <span className={cutoff ? 'flap-peach' : undefined} role="img" aria-label={label}>
      {label.split('').map((ch, i) => (
        <span key={i} className="flap" aria-hidden="true">
          <span className="flap-top" style={{ animationDelay: `${rowIndex * 170 + i * 26}ms` }}>
            <span>{ch === ' ' ? ' ' : ch}</span>
          </span>
          <span className="flap-bottom">
            <span>{ch === ' ' ? ' ' : ch}</span>
          </span>
        </span>
      ))}
    </span>
  );
}

/** Mono clock, ticking each second, blinking colon (1s steps(1), ≤1Hz).
 * Renders dashes until mount so server and client HTML match (no hydration
 * mismatch from the server clock). */
function MastheadClock({ paused }: { paused: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [paused]);
  if (!ready) {
    return (
      <span className="font-mono text-xs tabular-nums text-ink" aria-label="Current time">
        --:--:--
      </span>
    );
  }
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return (
    <span className="font-mono text-xs tabular-nums text-ink" aria-label={`Current time ${hh}:${mm}:${ss}`}>
      {hh}
      <span className="clock-colon" aria-hidden="true">
        :
      </span>
      {mm}
      <span className="clock-colon" aria-hidden="true">
        :
      </span>
      {ss}
    </span>
  );
}

/**
 * Net-recovery figure — counts up ONCE on load (600ms, easeOutCubic,
 * tabular-nums, en-IN grouping), and again when the batch changes.
 * The final value is rendered in SSR HTML, so the figure is visible in
 * first paint; the animation only rewrites text, never opacity.
 */
function CountUpFigure({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.textContent = `৳${value.toLocaleString('en-IN')}`;
      return;
    }
    const start = performance.now();
    const dur = 600;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = `৳${Math.round(value * eased).toLocaleString('en-IN')}`;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span ref={ref}>৳{value.toLocaleString('en-IN')}</span>;
}

/** q10 sell-through bar on the dark board: transform scaleX only (400ms). */
function Q10Bar({ pct, mounted }: { pct: number; mounted: boolean }) {
  const delta = pct - 60;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 font-mono text-[11px]">
        <span className="tabular-nums text-board-flap">q10 {pct}%</span>
        <span className="tabular-nums text-board-dim">
          {delta >= 0 ? `+${delta}pp` : `−${Math.abs(delta)}pp`} · floor 60%
        </span>
      </div>
      <div className="relative mt-1 h-1.5 bg-board-track">
        <div
          className="absolute inset-y-0 left-0 w-full origin-left bg-board-flap"
          style={{
            transform: mounted ? `scaleX(${Math.min(100, pct) / 100})` : 'scaleX(0)',
            transition: 'transform 400ms cubic-bezier(0.22,1,0.36,1)',
          }}
        />
        <div className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-board-flap" style={{ left: '60%' }} aria-hidden="true" />
      </div>
    </div>
  );
}

/** Audit-log entries are "time · note" strings; split for display only. */
function splitAuditEntry(entry: string): { time: string; note: string } {
  const idx = entry.indexOf(' · ');
  if (idx === -1) return { time: '', note: entry };
  return { time: entry.slice(0, idx), note: entry.slice(idx + 3) };
}

export default function BatchBachaoOS() {
  const [batches, setBatches] = useState<BatchItem[]>(INITIAL_BATCHES);
  const [view, setView] = useState<ViewKey>('dispatch');
  const [city, setCity] = useState<CityKey>('dhaka');
  const [shock, setShock] = useState<ShockKey>('normal');
  const [departureOffset, setDepartureOffset] = useState<number>(0);
  const [scaleMode, setScaleMode] = useState<ScaleKey>('batch');
  const [batchId, setBatchId] = useState<string>(INITIAL_BATCHES[0].id);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<Record<string, ApprovalStatus>>({});
  const [auditTrail, setAuditTrail] = useState<string[]>([
    '06:45 AM · System loaded deterministic 8-Division Bangladesh morning beat fixtures (2026-12-04).',
  ]);
  const [csvOpen, setCsvOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // v2 presentation state only: entrance mount, motion pause, arm-then-execute.
  const [mounted, setMounted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [armed, setArmed] = useState(false);
  const armTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // What-If Lab state
  const [labQty, setLabQty] = useState(140);
  const [labDte, setLabDte] = useState(2);
  const [labP50, setLabP50] = useState(95);
  const [labRet, setLabRet] = useState(60);
  const [labDisc, setLabDisc] = useState(10);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (armTimerRef.current) clearTimeout(armTimerRef.current);
    };
  }, []);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }

  const cityBatches = useMemo(() => batches.filter((b) => b.city === city), [batches, city]);
  const batch = useMemo(() => cityBatches.find((b) => b.id === batchId) || cityBatches[0], [cityBatches, batchId]);

  const { allocations: allocs, heldAtDepot } = useMemo(
    () => computeShockedAllocations(batch, shock, departureOffset),
    [batch, shock, departureOffset]
  );

  const summary = useMemo(() => {
    const moved = allocs.reduce((s, a) => s + a.reg + a.clr, 0);
    const recovery = allocs
      .filter((a) => a.decision !== 'BLOCK MOVE' && a.decision !== 'BLOCKED: CUTOFF MISSED')
      .reduce((s, a) => s + a.recovery, 0);
    const blocked = allocs.filter((a) => a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED').length;
    const kg = Number((moved * batch.unitWeightKg).toFixed(1));
    const scaleFactor = SCALE_MODES[scaleMode].factor;
    const scaledRecovery = Math.round(recovery * scaleFactor);
    const scaledKg = Math.round(kg * scaleFactor);
    const scaledCo2 = Math.round(scaledKg * 2.5);
    return { moved, recovery, blocked, kg, scaledRecovery, scaledKg, scaledCo2 };
  }, [allocs, batch.unitWeightKg, scaleMode]);

  // Display derivations for the masthead tally line and the exhibit caption.
  const minQ10 = useMemo(() => Math.min(...allocs.map((a) => a.q10SellThroughPct)), [allocs]);
  const nextCutoff = useMemo(
    () =>
      allocs.reduce((m, a) => (a.cutoffMinutesFromMidnight < m.cutoffMinutesFromMidnight ? a : m), allocs[0])
        .cutoffLabel,
    [allocs]
  );

  const currentApproval: ApprovalStatus = approvals[batch.id] || 'pending';

  function advanceApproval() {
    const next: ApprovalStatus = currentApproval === 'pending' ? 'approved' : currentApproval === 'approved' ? 'dispatched' : 'pending';
    setApprovals((prev) => ({ ...prev, [batch.id]: next }));
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setAuditTrail((prev) => [`${stamp} · Supervisor marked ${batch.id} as ${next.toUpperCase()} (${shock}, offset ${departureOffset}m).`, ...prev].slice(0, 8));
    notify(`Batch ${batch.id} marked ${next.toUpperCase()}`);
  }

  // Arm-then-execute for the dispatch sign-off: first click arms (label
  // changes to CONFIRM DISPATCH), second click within ~5s executes.
  function handleDispatchClick() {
    if (!armed) {
      setArmed(true);
      if (armTimerRef.current) clearTimeout(armTimerRef.current);
      armTimerRef.current = setTimeout(() => setArmed(false), 5000);
      return;
    }
    if (armTimerRef.current) clearTimeout(armTimerRef.current);
    setArmed(false);
    advanceApproval();
  }

  function disarm() {
    setArmed(false);
    if (armTimerRef.current) clearTimeout(armTimerRef.current);
  }

  const labOut = useMemo(() => {
    const mult = SHOCKS[shock].mult;
    const tp = batch.tpBdt;
    const dp = batch.dpBdt;
    const clrPrice = tp * (1 - labDisc / 100);
    const writeOff = tp * (1 - labRet / 100);
    const adjP50 = Math.round(labP50 * mult);
    const adjQ10 = Math.max(5, Math.round(adjP50 * 0.72));
    const clrCap = Math.round(adjP50 * 0.45);
    let xReg = Math.min(labQty, adjP50);
    let zClr = labDte <= 2 && labQty > xReg ? Math.min(labQty - xReg, clrCap) : 0;
    const moved = xReg + zClr;
    const expReg = Math.min(xReg, adjQ10) * 0.25 + Math.min(xReg, adjP50) * 0.5 + Math.min(xReg, Math.round(adjP50 * 1.25)) * 0.25;
    const expClr = Math.min(zClr, Math.round(clrCap * 0.75)) * 0.25 + Math.min(zClr, clrCap) * 0.75;
    const deltaPi = Math.round(expReg * (tp - dp + writeOff) + expClr * (clrPrice - dp + writeOff) - moved * 3.0 - 120);
    const downPct = moved > 0 ? Math.min(100, Math.round(((Math.min(xReg, adjQ10) + Math.min(zClr, Math.round(clrCap * 0.75))) / moved) * 100)) : 0;

    if (labDte === 1 && shock === 'hartal') {
      return {
        decision: 'BLOCK MOVE', xReg: 0, zClr: 0, deltaPi, downPct,
        reason: `Hard Operational Block: 1-day DTE combined with Hartal disruption triggers automatic depot hold regardless of point forecast.`
      };
    }
    if (deltaPi < 150 || downPct < 60) {
      return {
        decision: 'BLOCK MOVE', xReg: 0, zClr: 0, deltaPi, downPct,
        reason: `Blocked under ${shock.toUpperCase()} (${mult}x): net recovery (৳${deltaPi}) or q10 sell-through (${downPct}%) fails safety floor.`
      };
    }
    if (zClr > 0) {
      return {
        decision: 'DUAL-CHANNEL CLEAR', xReg, zClr, deltaPi, downPct,
        reason: `Splits ${xReg} regular packs (৳${tp} TP) + ${zClr} clearance packs (${labDisc}% off TP) to avoid ৳${writeOff.toFixed(2)}/pack expiry write-off.`
      };
    }
    return {
      decision: 'ALLOCATE', xReg, zClr: 0, deltaPi, downPct,
      reason: `Full-margin dispatch: regular velocity absorbs ${xReg} packs at ৳${tp} TP with ${downPct}% q10 confidence before ${labDte}d cutoff.`
    };
  }, [batch.tpBdt, batch.dpBdt, labQty, labDte, labP50, labRet, labDisc, shock]);

  const sliders: SliderItem[] = [
    { id: 'sl-qty', label: 'Batch Stock on Hand (Q_b)', val: labQty, setter: setLabQty, min: 20, max: 260, step: 10, unit: ' packs' },
    { id: 'sl-dte', label: 'Days to Expiry (DTE_b)', val: labDte, setter: setLabDte, min: 1, max: 5, step: 1, unit: ' days' },
    { id: 'sl-p50', label: 'Outlet Regular P50 Demand', val: labP50, setter: setLabP50, min: 15, max: 200, step: 5, unit: ' packs' },
    { id: 'sl-ret', label: 'Brand Return-Credit Rate', val: labRet, setter: setLabRet, min: 30, max: 80, step: 5, unit: '%' },
    { id: 'sl-disc', label: 'Clearance Discount (% off TP)', val: labDisc, setter: setLabDisc, min: 5, max: 20, step: 1, unit: '%' },
  ];

  const banglaChallanText =
    `BatchBachao ডেইলি চালান (${batch.depotId}) [${currentApproval.toUpperCase()}]\n` +
    `পণ্য: ${batch.skuName} | ব্যাচ: ${batch.id} | মেয়াদ: ${batch.expDate}\n` +
    allocs
      .filter((a) => a.decision !== 'BLOCK MOVE' && a.decision !== 'BLOCKED: CUTOFF MISSED')
      .map((r) => `- ${r.nameBn} (${r.beat}): ${r.reg + r.clr} প্যাক [${r.offer}] (ETA ${r.etaLabel})`)
      .join('\n') +
    `\nমোট বরাদ্দ: ${summary.moved} প্যাক (${summary.kg} kg) | ডিপোতে সংরক্ষিত: ${heldAtDepot} প্যাক | নিট উদ্ধার: ৳${summary.recovery}`;

  function copyBanglaChallan() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(banglaChallanText).then(() => notify('Bangla SR Challan copied to clipboard')).catch(() => notify('Copy failed'));
    }
  }

  const cityBn = DIVISIONS.find((d) => d.key === city)?.bn ?? '';
  const approvalBtnClass = armed
    ? 'tactile inline-flex items-center gap-1 rounded-[2px] bg-peach px-2.5 py-1 text-[11px] font-semibold text-ink outline outline-2 outline-ink outline-offset-2'
    : currentApproval === 'pending'
      ? 'tactile inline-flex items-center gap-1 rounded-[2px] bg-peach px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-peach-hover'
      : currentApproval === 'approved'
        ? 'tactile inline-flex items-center gap-1 rounded-[2px] bg-ink px-2.5 py-1 text-[11px] font-semibold text-paper'
        : 'tactile inline-flex items-center gap-1 rounded-[2px] border border-rule bg-paper-raised px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:bg-paper-sunk';

  return (
    <div className={`min-h-screen overflow-x-clip border-l-2 border-margin bg-paper text-ink ${paused ? 'motion-paused' : ''}`}>
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50 rounded-[2px] border-2 border-ink bg-paper-raised px-3.5 py-2.5 font-mono text-xs font-medium text-ink print:hidden">
          {toast}
        </div>
      )}

      {/* Masthead — wordmark, one kicker, 4px rule, modules, tally line. */}
      <header className="print:hidden">
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Depot {batch.depotId} — {batch.depotName} · Snapshot {SNAPSHOT_DATE}
            </p>
            <div className="flex items-center gap-3">
              <MastheadClock paused={paused} />
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="tactile rounded-[2px] border border-rule px-2 py-1 font-mono text-[11px] font-semibold text-ink-muted hover:bg-paper-sunk hover:text-ink"
              >
                {paused ? 'Resume motion' : 'Pause motion'}
              </button>
            </div>
          </div>
          <h1
            className="rise mt-2 font-display text-[clamp(40px,5vw,64px)] font-extrabold leading-none tracking-[-0.02em] text-ink"
            style={{ animationDelay: '80ms' }}
          >
            BATCHBACHAO
          </h1>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            Depot pre-expiry allocation OS · Category 2.3 FMCG &amp; Retail · UN SDG Target 12.3
          </p>
          <div className="rule-draw mt-3 h-1 bg-ink" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
            <a href="#batch" className="tactile hover:text-ink">Batch</a>
            <span aria-hidden="true">·</span>
            <a href="#decisions" className="tactile hover:text-ink">Decisions</a>
            <span aria-hidden="true">·</span>
            <a href="#evidence" className="tactile hover:text-ink">Beat map</a>
            <span aria-hidden="true">·</span>
            <a href="#evidence" className="tactile hover:text-ink">Shock</a>
            <span aria-hidden="true">·</span>
            <a href="#audit-log" className="tactile hover:text-ink">Audit</a>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule py-2 font-mono text-xs tabular-nums">
            <span>
              Net recovery <strong className="text-ink">৳{summary.scaledRecovery.toLocaleString('en-IN')}</strong>
              {' · '}
              {SCALE_MODES[scaleMode].label}
            </span>
            <span>
              Q10 lowest <strong className="text-ink">{minQ10}%</strong>
              {' · floor 60% · '}
              {minQ10 - 60 >= 0 ? `+${minQ10 - 60}pp` : `−${60 - minQ10}pp`}
            </span>
            <span>
              Next cutoff <strong className="text-ink">{nextCutoff}</strong>
            </span>
            <span className="bg-peach px-1.5 py-0.5 font-semibold text-ink">{summary.blocked} at risk</span>
          </div>
        </div>
      </header>

      {/* Stations + shock — ruled index rows, never pills. */}
      <div className="border-y border-rule bg-paper print:hidden">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
          <nav
            className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em]"
            aria-label="Board stations"
          >
            {([
              ['dispatch', 'Dispatch Board', Compass],
              ['simulator', 'What-If Bench', SlidersHorizontal],
              ['audit', 'Evidence', Cpu],
              ['challan', 'SR Challan', FileText],
            ] as const).map(([key, label, Icon], i) => (
              <span key={key} className="flex items-center gap-x-2">
                {i > 0 && (
                  <span aria-hidden="true" className="text-rule">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setView(key)}
                  aria-current={view === key ? 'page' : undefined}
                  className={`tactile px-2 py-1 ${
                    view === key ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="mr-1 inline h-3.5 w-3.5 align-[-2px]" strokeWidth={1.5} aria-hidden="true" />
                  {label}
                </button>
              </span>
            ))}
          </nav>
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em]"
            role="group"
            aria-label="Demand shock mode"
          >
            <span className="text-ink-muted">Shock</span>
            {(Object.keys(SHOCKS) as ShockKey[]).map((k) => (
              <span key={k} className="flex items-center gap-x-2">
                <span aria-hidden="true" className="text-rule">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => setShock(k)}
                  className={`tactile px-2 py-1 ${
                    shock === k ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {SHOCKS[k].label}
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Front page — the batch ticket (lead, 2 cols) + today's run (1 col). */}
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-6" id="batch">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="ticket flex bg-paper-raised">
              <div className="min-w-0 flex-1 p-5 sm:p-6">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Morning dispatch docket · {SNAPSHOT_DATE}
                </p>
                <h2
                  className="rise mt-2 font-display text-[clamp(30px,4vw,54px)] font-semibold leading-[1.0] tracking-[-0.02em] text-ink"
                  style={{ animationDelay: '160ms' }}
                >
                  {batch.skuName}
                </h2>
                <p className="mt-2 font-banglaDisplay text-lg leading-snug text-ink-muted">
                  {cityBn} · {batch.depotName}
                </p>
                <p className="mt-3 font-mono text-xs text-ink-muted">
                  {batch.id} · {batch.depotId} · Expires {batch.expDate} · MRP ৳{batch.mrpBdt} / TP ৳
                  {batch.tpBdt}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div>
                    <div className="font-mono text-3xl font-bold tabular-nums leading-none text-ink">
                      {batch.dteDays}d
                    </div>
                    <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                      to expiry
                    </div>
                  </div>
                  <div className="h-10 w-px bg-rule" aria-hidden="true" />
                  <div>
                    <div className="font-mono text-3xl font-bold tabular-nums leading-none text-ink">
                      {batch.qtyOnHand}
                    </div>
                    <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                      packs on hand
                    </div>
                  </div>
                  <span
                    key={currentApproval}
                    className={`stamp stamp-in px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] ${
                      currentApproval === 'pending'
                        ? 'text-ink'
                        : currentApproval === 'approved'
                          ? 'text-good'
                          : 'text-margin'
                    }`}
                  >
                    {currentApproval === 'pending' ? 'Draft' : currentApproval === 'approved' ? 'Approved' : 'Dispatched'}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => setView('challan')} className={btnPrimary}>
                    <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Dispatch Challan
                  </button>
                  <span className="font-mono text-[11px] text-ink-muted">
                    Round 1 static — live LightGBM + SciPy MILP activates Dec 11
                  </span>
                </div>
              </div>
              <div className="ticket-perf flex w-[180px] shrink-0 flex-col justify-between p-4 sm:w-[260px] sm:p-5">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Net recovery · {SCALE_MODES[scaleMode].label}
                  </p>
                  <p className="mt-1 whitespace-nowrap font-display text-[clamp(30px,5vw,72px)] font-bold leading-none tracking-[-0.02em] text-ink">
                    <CountUpFigure value={summary.recovery} />
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-ink-muted">
                    {summary.moved} / {batch.qtyOnHand} pcs moved · {summary.blocked} blocked
                  </p>
                </div>
                <div>
                  <div className="barcode" aria-hidden="true" />
                  <p className="mt-1 text-center font-mono text-[11px] tracking-[0.2em] text-ink">{batch.id}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-4">
            <section aria-label="Hub selector">
              <h2 className="font-display text-xl font-bold text-ink">Today&apos;s run</h2>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                8-division hub network · pick a hub, pick a batch
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t-2 border-ink pt-3 font-mono text-xs font-semibold">
                {DIVISIONS.map((d, i) => (
                  <span key={d.key} className="flex items-center gap-x-2">
                    {i > 0 && (
                      <span aria-hidden="true" className="text-rule">
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCity(d.key);
                        const first = batches.find((b) => b.city === d.key);
                        if (first) setBatchId(first.id);
                        setSelectedOutletId(null);
                        disarm();
                      }}
                      className={`tactile px-2 py-1 ${
                        city === d.key ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {d.label}
                      {d.pilot && (
                        <span className="ml-1 text-[10px] uppercase tracking-wide opacity-70">Pilot</span>
                      )}
                    </button>
                  </span>
                ))}
              </div>
              <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                Expiring batches (&lt;96h) · {cityBatches.length}
              </p>
              <div className="mt-1">
                {cityBatches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setBatchId(b.id);
                      setSelectedOutletId(null);
                      disarm();
                    }}
                    className={`tactile block w-full border-l-2 py-2.5 pl-3 pr-1 text-left ${
                      b.id === batch.id ? 'border-ink bg-paper-raised' : 'border-transparent hover:bg-paper-raised'
                    }`}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-base font-bold leading-tight text-ink">{b.skuName}</span>
                      <span
                        className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          b.dteDays <= 2 ? 'text-bad' : 'text-amber'
                        }`}
                      >
                        {b.dteDays}d
                      </span>
                    </span>
                    <span className="mt-0.5 flex justify-between font-mono text-[11px] text-ink-muted">
                      <span>{b.id}</span>
                      <span>{b.qtyOnHand} pcs</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section aria-label="Run conditions">
              <h2 className="font-display text-xl font-bold text-ink">Run conditions</h2>
              <div className="mt-3 border-t-2 border-ink pt-3">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Van departure
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs font-semibold">
                  {DEPARTURE_OPTIONS.map((opt, i) => (
                    <span key={opt.offsetMin} className="flex items-center gap-x-2">
                      {i > 0 && (
                        <span aria-hidden="true" className="text-rule">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setDepartureOffset(opt.offsetMin)}
                        className={`tactile px-2 py-1 ${
                          departureOffset === opt.offsetMin ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    </span>
                  ))}
                </div>
                <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  SDG 12.3 scope
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs font-semibold">
                  {(Object.keys(SCALE_MODES) as ScaleKey[]).map((sk, i) => (
                    <span key={sk} className="flex items-center gap-x-2">
                      {i > 0 && (
                        <span aria-hidden="true" className="text-rule">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setScaleMode(sk)}
                        className={`tactile px-2 py-1 ${
                          scaleMode === sk ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {SCALE_MODES[sk].label}
                      </button>
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{SCALE_MODES[scaleMode].desc}</p>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Main content — one centred container for every view. */}
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-6 sm:px-6">
        {view === 'dispatch' && (
          <div>
            <section id="decisions" aria-label="Decisions">
              <div className="border-t-2 border-ink pt-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[22px] font-bold leading-none text-ink">Decisions</h2>
                    <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                      {allocs.length} outlets · {batch.depotName} · q10 floor 60% · 2-hour cutoff buffer
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setCsvOpen(true)} className={btnSecondarySm}>
                      <Upload className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" /> Tally CSV
                    </button>
                    <button type="button" onClick={handleDispatchClick} className={approvalBtnClass}>
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      {armed
                        ? 'Confirm dispatch'
                        : currentApproval === 'pending'
                          ? 'Approve pick list'
                          : currentApproval === 'approved'
                            ? 'Mark dispatched'
                            : 'Dispatched ✓'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-x-8 gap-y-2 border-y border-rule py-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Moved', `${summary.moved} / ${batch.qtyOnHand} pcs`],
                  ['Blocked', `${summary.blocked} ${summary.blocked === 1 ? 'outlet' : 'outlets'}`],
                  ['Diverted', `${summary.scaledKg.toLocaleString('en-IN')} kg · ~${summary.scaledCo2.toLocaleString('en-IN')} kg CO2e`],
                  ['Held at depot', `${heldAtDepot} pcs`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline gap-2 font-mono text-xs">
                    <span className="uppercase tracking-[0.08em] text-ink-muted">{label}</span>
                    <span className="leader" aria-hidden="true" />
                    <strong className="font-semibold tabular-nums text-ink">{value}</strong>
                  </div>
                ))}
              </div>

              {/* The dark Solari board — the decision list as a departures board. */}
              <div className="mt-4 max-h-[55vh] overflow-y-auto rounded-[10px] bg-board p-3 text-board-flap shadow-board sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-board-track pb-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
                    Departures — {batch.depotId}
                  </p>
                  <p className="font-mono text-[11px] text-board-dim">
                    q10 floor 60% · 2h cutoff buffer · {allocs.length} rows
                  </p>
                </div>
                <div className="mt-2 hidden border-b border-board-track pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-board-dim lg:flex lg:gap-4">
                  <span className="w-[104px] shrink-0">Dep</span>
                  <span className="min-w-0 flex-1">Outlet</span>
                  <span className="w-[170px] shrink-0">Decision</span>
                  <span className="w-[120px] shrink-0 text-right">Recovery ৳</span>
                  <span className="w-[170px] shrink-0">Q10</span>
                </div>
                {(['ALLOCATE', 'DUAL-CHANNEL CLEAR', 'BLOCK MOVE', 'BLOCKED: CUTOFF MISSED'] as const).map(
                  (decision) => {
                    const group = allocs.filter((a) => a.decision === decision);
                    if (group.length === 0) return null;
                    const groupPacks = group.reduce((s, a) => s + a.reg + a.clr, 0);
                    const groupRecovery = group
                      .filter((a) => !a.decision.startsWith('BLOCK'))
                      .reduce((s, a) => s + a.recovery, 0);
                    return (
                      <div key={decision}>
                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 border-t border-board-track pt-2 font-mono text-[11px]">
                          <span className="font-semibold uppercase tracking-[0.08em]">
                            {GROUP_LABEL[decision]} — {decision}
                          </span>
                          <span className="tabular-nums text-board-dim">
                            {group.length} {group.length === 1 ? 'outlet' : 'outlets'} · {groupPacks} pcs
                            {!decision.startsWith('BLOCK') &&
                              ` · +৳${groupRecovery.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        {group.map((a) => {
                          const flatIdx = allocs.indexOf(a);
                          const cutoffMissed = a.decision === 'BLOCKED: CUTOFF MISSED';
                          return (
                            <div
                              key={a.id}
                              onClick={() => setSelectedOutletId(a.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedOutletId(a.id);
                                }
                              }}
                              className={`row-in cursor-pointer border-b border-l-2 border-board-track py-3 pl-3 last:border-b-0 hover:bg-board-top ${
                                selectedOutletId === a.id ? 'border-l-board-flap bg-board-top' : 'border-l-transparent'
                              }`}
                              style={{ animationDelay: `${240 + Math.min(flatIdx, 4) * 50}ms` }}
                            >
                              <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
                                <div className="flex items-center justify-between gap-3 lg:w-[104px] lg:shrink-0 lg:justify-start">
                                  <FlapTime label={a.etaLabel} rowIndex={flatIdx} cutoff={cutoffMissed} />
                                  <span
                                    className={`font-mono text-xs font-semibold lg:hidden ${
                                      cutoffMissed ? 'text-peach' : 'text-board-flap'
                                    }`}
                                  >
                                    {a.decision}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-semibold text-board-flap">{a.nameEn}</span>
                                    <span className="font-bangla text-sm text-board-dim">{a.nameBn}</span>
                                  </div>
                                  <div className="mt-0.5 font-mono text-[11px] text-board-dim">
                                    {a.beat} · Reg {a.reg} · Clr {a.clr} · {a.offer} · Cutoff {a.cutoffLabel}
                                  </div>
                                  <p className="mt-1 text-sm leading-relaxed text-board-dim">{a.rationale}</p>
                                </div>
                                <div className="hidden w-[170px] shrink-0 lg:block">
                                  <span
                                    className={`font-mono text-xs font-semibold ${
                                      cutoffMissed ? 'text-peach' : 'text-board-flap'
                                    }`}
                                  >
                                    {a.decision}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 lg:w-[120px] lg:shrink-0 lg:justify-end">
                                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-board-dim lg:hidden">
                                    Recovery
                                  </span>
                                  <span className="font-mono text-sm font-semibold tabular-nums text-board-flap">
                                    {a.decision.startsWith('BLOCK')
                                      ? `−৳${Math.abs(a.recovery).toLocaleString('en-IN')}`
                                      : `+৳${a.recovery.toLocaleString('en-IN')}`}
                                  </span>
                                </div>
                                <div className="lg:w-[170px] lg:shrink-0">
                                  <Q10Bar pct={a.q10SellThroughPct} mounted={mounted} />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  }
                )}
              </div>

              <section id="audit-log" aria-label="Supervisor audit log" className="mt-6">
                <h3 className="font-display text-xl font-bold text-ink">Supervisor audit log</h3>
                <ul className="mt-2 border-t-2 border-ink">
                  {auditTrail.slice(0, 4).map((entry) => {
                    const { time, note } = splitAuditEntry(entry);
                    return (
                      <li
                        key={entry}
                        className="row-in flex flex-wrap items-baseline gap-x-3 border-b border-rule py-2"
                      >
                        {time && (
                          <span className="font-mono text-xs font-semibold tabular-nums text-ink">{time}</span>
                        )}
                        <span className="text-sm leading-relaxed text-ink-muted">{note}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section id="evidence" aria-label="Evidence" className="mt-8">
                <div className="border-t-2 border-ink pt-4">
                  <h2 className="font-display text-[22px] font-bold leading-none text-ink">Evidence</h2>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                    Beat diagram · recovered demand · {SHOCKS[shock].badge}
                  </p>
                </div>
                <div className="mt-4 grid gap-8 lg:grid-cols-2">
                  <div>
                    <RouteMap batch={batch} allocations={allocs} selectedOutletId={selectedOutletId} />
                  </div>
                  <div>
                    <QuantileChart allocations={allocs} />
                    <p className="mt-4 border-t border-rule pt-3 text-sm leading-relaxed text-ink-muted">
                      Largest single allocation:{' '}
                      <strong className="text-ink">
                        {allocs.reduce((m, a) => (a.reg + a.clr > m.reg + m.clr ? a : m), allocs[0]).nameEn}
                      </strong>{' '}
                      —{' '}
                      {allocs.reduce((m, a) => (a.reg + a.clr > m.reg + m.clr ? a : m), allocs[0]).reg +
                        allocs.reduce((m, a) => (a.reg + a.clr > m.reg + m.clr ? a : m), allocs[0]).clr}{' '}
                      pcs assigned.
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">{SHOCKS[shock].note}</p>
                  </div>
                </div>
              </section>
            </section>
          </div>
        )}

        {view === 'simulator' && (
          <div>
            <div className="border-t-2 border-ink pt-4">
              <h2 className="font-display text-[22px] font-bold leading-none text-ink">What-If Bench</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Calibrated live to <strong className="text-ink">{batch.skuName}</strong> (TP ৳{batch.tpBdt},
                DP ৳{batch.dpBdt}, handling ৳3/pack).
              </p>
            </div>
            <div className="mt-5 grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Inputs
                </p>
                <div className="mt-2 border-t border-rule">
                  {sliders.map((s) => (
                    <div key={s.id} className="border-b border-rule py-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <label htmlFor={s.id} className="text-sm font-semibold text-ink">
                          {s.label}
                        </label>
                        <span className="font-mono text-xs tabular-nums text-ink">
                          {s.val}
                          {s.unit}
                        </span>
                      </div>
                      <input
                        id={s.id}
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={s.val}
                        onChange={(e) => s.setter(Number(e.target.value))}
                        className="mt-2 w-full"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-7">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Solver decision output
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
                  <span className="font-mono text-3xl font-bold tabular-nums text-ink">
                    {labOut.deltaPi >= 0
                      ? `+৳${labOut.deltaPi.toLocaleString('en-IN')}`
                      : `−৳${Math.abs(labOut.deltaPi).toLocaleString('en-IN')}`}
                  </span>
                  <StatusBadge decision={labOut.decision as DecisionType} />
                </div>
                <div className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-3">
                  {[
                    ['Regular (x*)', `${labOut.xReg} pcs`],
                    ['Clearance (z*)', `${labOut.zClr} pcs`],
                    ['q10 sell-through', `${labOut.downPct}%`],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-baseline gap-2 font-mono text-xs">
                      <span className="uppercase tracking-[0.08em] text-ink-muted">{label}</span>
                      <span className="leader" aria-hidden="true" />
                      <strong className="font-semibold tabular-nums text-ink">{value}</strong>
                    </div>
                  ))}
                </div>
                <p className="mt-4 border-t border-rule pt-3 text-sm leading-relaxed text-ink-muted">
                  {labOut.reason}
                </p>
                <p className="mt-3 font-mono text-[11px] text-ink-muted">
                  Active shock: {SHOCKS[shock].label} ({SHOCKS[shock].mult}x)
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'audit' && (
          <div>
            <div className="border-t-2 border-ink pt-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-3xl">
                  <h2 className="font-display text-[22px] font-bold leading-tight text-ink">
                    Why BatchBachao Is Not an AI Wrapper
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Grounded in <strong className="text-ink">Dingdong-Inc/FreshRetailNet-50K</strong> (CC BY
                    4.0, 4.5M train + 350K eval = 4.85M rows, <code>arXiv:2505.16319</code>) and KUET&apos;s
                    Oct 2026 perishable clearance framework (
                    <em>Cleaner Engineering &amp; Technology</em> 34, 101310).
                  </p>
                </div>
                <button type="button" onClick={() => setAuditOpen(true)} className={btnSecondary}>
                  <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> View AI Audit
                </button>
              </div>
            </div>
            <div className="mt-5">
              <AuditCharts />
            </div>
            <div className="mt-6">
              <div className="border-t-2 border-ink py-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Stage 01 · Imputation
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-ink">LightGBM Censored Recovery</h3>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
                  Trained strictly on uncensored hours (<code>hours_stock_status == 0</code>). Reconstructs
                  OOS demand monotonically via <code>max(y_obs, f_imp(z))</code>.
                </p>
              </div>
              <div className="border-t border-rule py-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Stage 02 · Uncertainty
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-ink">Non-Crossing Quantiles + Shocks</h3>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
                  Three quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh shock
                  multipliers <code>[0.50, 2.00]</code> over remaining DTE.
                </p>
              </div>
              <div className="border-t border-rule py-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Stage 03 · Optimization
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-ink">SciPy HiGHS Dual-Channel MILP</h3>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
                  Maximizes expected net contribution under strict stock conservation and 2-hour cutoff
                  buffers—issuing explicit blocks on unprofitable moves.
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'challan' && (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-banglaDisplay text-2xl font-bold text-ink">
                    ডেইলি এসআর লোডশিট / চালান
                  </span>
                  <span className="rounded-[2px] border border-good px-2 py-0.5 font-mono text-[11px] font-semibold text-good">
                    মূসক ৬.৭ Ready
                  </span>
                  <span className="rounded-[2px] border border-rule bg-paper-raised px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    {currentApproval === 'pending'
                      ? 'খসড়া / DRAFT'
                      : currentApproval === 'approved'
                        ? 'অনুমোদিত / APPROVED'
                        : 'ডিসপ্যাচড / DISPATCHED'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-ink-muted">
                  ডিপো: {batch.depotName} ({batch.depotId}) · পণ্য: {batch.skuName} · ব্যাচ: {batch.id} ·
                  মেয়াদ: {batch.expDate}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button type="button" onClick={copyBanglaChallan} className={btnSecondary}>
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Copy Bangla
                </button>
                <button type="button" onClick={() => window.print()} className={btnSecondary}>
                  <Printer className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Print Challan
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(banglaChallanText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnPrimary}
                >
                  <MessageSquareShare className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Send to
                  SR WhatsApp
                </a>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b-2 border-ink font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                    <th className="py-2.5 pr-4 font-semibold">দোকান / Outlet</th>
                    <th className="py-2.5 pr-4 font-semibold">বিট ও সময় (ETA)</th>
                    <th className="py-2.5 pr-4 text-right font-semibold">নিয়মিত</th>
                    <th className="py-2.5 pr-4 text-right font-semibold">ক্লিয়ারেন্স</th>
                    <th className="py-2.5 pr-4 font-semibold">ট্রেড অফার</th>
                    <th className="py-2.5 text-right font-semibold">নিট উদ্ধার</th>
                  </tr>
                </thead>
                <tbody>
                  {allocs.map((r) => (
                    <tr
                      key={r.id}
                      className={`border-b border-rule ${r.decision.startsWith('BLOCK') ? 'text-ink-muted' : ''}`}
                    >
                      <td className="py-3 pr-4">
                        <div className="font-bangla font-semibold text-ink">{r.nameBn}</div>
                        <div className="text-xs text-ink-muted">{r.nameEn}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {r.beat} · <span className="font-mono">{r.etaLabel}</span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums">{r.reg}</td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums text-ink">
                        {r.clr}
                      </td>
                      <td className="py-3 pr-4 text-xs">{r.offer}</td>
                      <td
                        className={`py-3 text-right font-mono font-semibold tabular-nums ${
                          r.decision.startsWith('BLOCK') ? 'text-bad' : 'text-good'
                        }`}
                      >
                        {r.decision.startsWith('BLOCK') ? 'স্থগিত (BLOCKED)' : `৳${r.recovery.toLocaleString('en-IN')}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3 font-mono text-xs">
              <span className="text-ink-muted">
                Dispatched:{' '}
                <strong className="tabular-nums text-ink">
                  {summary.moved} / {batch.qtyOnHand} pcs
                </strong>{' '}
                ({summary.kg} kg) · Held at Depot:{' '}
                <strong className="tabular-nums text-ink">{heldAtDepot} pcs</strong>
              </span>
              <span className="text-ink-muted">
                Projected Net Recovery:{' '}
                <strong className="tabular-nums text-good">৳{summary.recovery.toLocaleString('en-IN')}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-ink-muted">
              <div className="border-t-2 border-ink pt-2">Depot Supervisor Signature &amp; Seal</div>
              <div className="border-t-2 border-ink pt-2 text-right">
                Sales Representative (SR) Receipt Signature
              </div>
            </div>
          </div>
        )}
      </main>

      <AiAuditDrawer open={auditOpen} onClose={() => setAuditOpen(false)} />
      <CsvImportModal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        onImport={(imported) => {
          setBatches((prev) => [...imported, ...prev]);
          setCity(imported[0].city);
          setBatchId(imported[0].id);
          setAuditTrail((prev) => [`Imported ${imported.length} batch(es) from Tally CSV (${imported.map((b) => b.id).join(', ')}).`, ...prev].slice(0, 8));
          notify(`Imported ${imported.length} batch(es) into active queue`);
        }}
      />
    </div>
  );
}
