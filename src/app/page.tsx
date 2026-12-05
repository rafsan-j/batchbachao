'use client';

import dynamic from 'next/dynamic';
import AiAuditDrawer from '@/components/AiAuditDrawer';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Cpu,
  MessageSquareShare,
  Printer,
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
    <div className="flex h-[260px] items-center justify-center rounded-xl border border-line bg-panel font-mono text-xs text-muted">
      Loading Quantile Chart...
    </div>
  ),
});
const AuditCharts = dynamic(() => import('@/components/AuditCharts'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[260px] items-center justify-center rounded-xl border border-line bg-panel font-mono text-xs text-muted">
      Loading FreshRetailNet-50K Benchmarks...
    </div>
  ),
});
const CsvImportModal = dynamic(() => import('@/components/CsvImportModal'), { ssr: false });

const RouteMap = dynamic(() => import('@/components/RouteMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center rounded-xl border border-line bg-panel font-mono text-xs text-muted">
      Loading 8-Division Bangladesh Beat Map...
    </div>
  ),
});

// ---- UI primitives (v3: dark console, one peach accent) ----
// One button system: primary = Burnt Peach with near-black text (ink text
// on peach passes AA; white on peach does not). Secondary = hairline panel.
// Radius: 8px for controls, 8–12px for panels. No shadows anywhere.
const btnPrimary =
  'tactile inline-flex items-center gap-1.5 rounded-lg bg-peach px-3 py-1.5 text-xs font-semibold text-base hover:bg-peach-hover';
const btnSecondary =
  'tactile inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-ink hover:bg-panel-raised';
const btnSecondarySm =
  'tactile inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-panel-raised';

// Status = an 8px dot + the word. Colour is never carried alone and never
// a row background. Green = GO/dispatched, amber = HOLD/waiting,
// red = exception/BLOCKED, peach = cutoff-missed signal.
function StatusDot({ decision }: { decision: DecisionType }) {
  const dot =
    decision === 'ALLOCATE'
      ? 'bg-good'
      : decision === 'DUAL-CHANNEL CLEAR'
        ? 'bg-ink'
        : decision === 'BLOCK MOVE'
          ? 'bg-amber'
          : 'bg-peach';
  const word =
    decision === 'ALLOCATE'
      ? 'Allocate'
      : decision === 'DUAL-CHANNEL CLEAR'
        ? 'Clear'
        : decision === 'BLOCK MOVE'
          ? 'Hold'
          : 'Cutoff missed';
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
        {word}
      </span>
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

// ---- Derived dates — everything follows SNAPSHOT_DATE (2026-12-05). ----
// No date or DTE string is hardcoded anywhere; DTE is expDate minus
// snapshot, so the "2d to expiry" of the 12-04 snapshot is now "1d".
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function parseDateUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function formatSnapshotDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')}-${MONTHS[m - 1]}-${y}`;
}
function daysToExpiry(batch: BatchItem): number {
  return Math.max(
    0,
    Math.round((parseDateUTC(batch.expDate) - parseDateUTC(SNAPSHOT_DATE)) / 86400000)
  );
}

/** 1-second ticker. Returns the current time; pauses under
 * prefers-reduced-motion or when the Pause toggle is on. */
function useNow(paused: boolean): Date {
  const [now, setNow] = useState(() => new Date());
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
  return now;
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
function TopBarClock({ paused }: { paused: boolean }) {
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
      <span className="font-mono text-xs tabular-nums text-muted" aria-label="Current time">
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
 * The one crafted signature, repeated identically in every panel header:
 * `UPDATED 12S AGO · 05:40:12`. Renders dashes until mount (no hydration
 * mismatch). `since` resets whenever the underlying data changes.
 */
function UpdatedLine({ since, now, mounted }: { since: number; now: Date; mounted: boolean }) {
  if (!mounted) {
    return (
      <span className="font-mono text-[11px] tabular-nums text-faint">UPDATED — · --:--:--</span>
    );
  }
  const secs = Math.max(0, Math.floor((now.getTime() - since) / 1000));
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return (
    <span className="font-mono text-[11px] tabular-nums text-faint">
      UPDATED {secs}S AGO · {hh}:{mm}:{ss}
    </span>
  );
}

/** Panel header: 11px uppercase grey label + the UPDATED signature line. */
function PanelHeader({
  label,
  since,
  now,
  mounted,
}: {
  label: string;
  since: number;
  now: Date;
  mounted: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="section-label">{label}</h2>
      <UpdatedLine since={since} now={now} mounted={mounted} />
    </div>
  );
}

/** Money as a label/value pair with a hairline (Stripe order-summary
 * pattern): label left 13px grey, figure right 14px tabular. */
function LabelValueRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="text-right font-mono text-sm font-semibold tabular-nums text-ink">{value}</span>
    </div>
  );
}

/**
 * Net-recovery figure — counts up ONCE on load (600ms, easeOutCubic,
 * tabular-nums, en-IN grouping), and again when the value changes.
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

/** q10 sell-through bar: transform scaleX only (400ms), 2px floor tick. */
function Q10Bar({ pct, mounted }: { pct: number; mounted: boolean }) {
  const delta = pct - 60;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 font-mono text-[11px]">
        <span className="tabular-nums text-ink">q10 {pct}%</span>
        <span className="tabular-nums text-muted">
          {delta >= 0 ? `+${delta}pp` : `−${Math.abs(delta)}pp`} · floor 60%
        </span>
      </div>
      <div className="relative mt-1 h-1.5 rounded-full bg-flap-track">
        <div
          className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-ink"
          style={{
            transform: mounted ? `scaleX(${Math.min(100, pct) / 100})` : 'scaleX(0)',
            transition: 'transform 400ms cubic-bezier(0.22,1,0.36,1)',
          }}
        />
        <div
          className="absolute -bottom-0.5 -top-0.5 w-0.5 bg-ink"
          style={{ left: '60%' }}
          aria-hidden="true"
        />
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

const VIEW_NAV: { key: ViewKey; label: string }[] = [
  { key: 'dispatch', label: 'Dispatch' },
  { key: 'simulator', label: 'What-If' },
  { key: 'audit', label: 'Evidence' },
  { key: 'challan', label: 'Challan' },
];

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
    `06:45 AM · System loaded deterministic 8-Division Bangladesh morning beat fixtures (${SNAPSHOT_DATE}).`,
  ]);
  const [csvOpen, setCsvOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // v3 presentation state only: entrance mount, motion pause, arm-then-execute.
  const [mounted, setMounted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [armed, setArmed] = useState(false);
  const armTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "UPDATED … AGO" signature: resets whenever the underlying data changes.
  const [dataUpdatedAt, setDataUpdatedAt] = useState(() => Date.now());
  const now = useNow(paused);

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
    setDataUpdatedAt(Date.now());
  }, [batchId, shock, departureOffset, scaleMode, city, batches]);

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

  // Display derivations for the decisions header.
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

  // SR Challan — totals recomputed from ALL allocation rows at Trade Price.
  // Audit bug (v1 live): the total showed "150 packs · ৳2,640" — that is
  // 150 × ৳17.60 write-off value, not Trade Price. Correct: Σ(reg+clr) × TP.
  // Batch 1, normal shock: (90+0)×44 + (36+24)×44 + 0 = 150 packs · ৳6,600.
  const challanTotals = useMemo(() => {
    const packs = allocs.reduce((s, a) => s + a.reg + a.clr, 0);
    const value = allocs.reduce((s, a) => s + (a.reg + a.clr) * batch.tpBdt, 0);
    return { packs, value };
  }, [allocs, batch.tpBdt]);

  // Challan number is never blank: batch code + snapshot date.
  const challanNo = `${batch.id} / ${formatSnapshotDate(SNAPSHOT_DATE)}`;
  const dte = daysToExpiry(batch);

  const banglaChallanText =
    `BatchBachao ডেইলি চালান (${batch.depotId}) [${currentApproval.toUpperCase()}] · চালান নং: ${challanNo}\n` +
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
  const shockIdx = (Object.keys(SHOCKS) as ShockKey[]).indexOf(shock);
  const approvalBtnClass = armed
    ? 'tactile inline-flex items-center gap-1.5 rounded-lg bg-peach px-3 py-2 text-[13px] font-semibold text-base outline outline-2 outline-ink outline-offset-2'
    : currentApproval === 'pending'
      ? 'tactile inline-flex items-center gap-1.5 rounded-lg bg-peach px-3 py-2 text-[13px] font-semibold text-base hover:bg-peach-hover'
      : currentApproval === 'approved'
        ? 'tactile inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-[13px] font-semibold text-base hover:bg-ink-dim'
        : 'tactile inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-[13px] font-semibold text-muted hover:bg-panel-raised hover:text-ink';

  return (
    <div className={`min-h-screen overflow-x-clip bg-base text-ink ${paused ? 'motion-paused' : ''}`}>
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50 rounded-lg border border-line bg-panel-raised px-3.5 py-2.5 font-mono text-xs font-medium text-ink print:hidden">
          {toast}
        </div>
      )}

      {/* Slim top bar (~64px): wordmark · view links · depot meta · clock · pause. */}
      <header className="border-b border-line print:hidden">
        <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <span className="shrink-0 text-[15px] font-semibold tracking-[-0.03em] text-ink">
              BatchBachao
            </span>
            <nav className="hidden items-center gap-5 md:flex" aria-label="Views">
              {VIEW_NAV.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  aria-current={view === key ? 'page' : undefined}
                  className={`tactile border-b-2 py-1 text-[13px] ${
                    view === key
                      ? 'border-ink font-semibold text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <p className="hidden font-mono text-[11px] text-muted lg:block">
              {batch.depotId} · {SNAPSHOT_DATE}
            </p>
            <TopBarClock paused={paused} />
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="tactile rounded-lg border border-line px-2 py-1 font-mono text-[11px] font-semibold text-muted hover:bg-panel-raised hover:text-ink"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>
        <nav
          className="flex items-center gap-5 overflow-x-auto border-t border-line px-4 py-2 md:hidden"
          aria-label="Views"
        >
          {VIEW_NAV.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-current={view === key ? 'page' : undefined}
              className={`tactile shrink-0 border-b-2 py-0.5 text-[13px] ${
                view === key
                  ? 'border-ink font-semibold text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {/* Control strip: hub + batch pickers as quiet text links. */}
      <div className="border-b border-line print:hidden">
        <div className="mx-auto w-full max-w-[1240px] space-y-2.5 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <span className="section-label mr-2">Hub</span>
            {DIVISIONS.map((d, i) => (
              <span key={d.key} className="flex items-center">
                {i > 0 && (
                  <span aria-hidden="true" className="mx-1 text-faint">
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
                  className={`tactile border-b-2 px-1 py-0.5 text-[13px] ${
                    city === d.key
                      ? 'border-ink font-semibold text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {d.label}
                  {d.pilot && <span className="ml-1 text-[10px] uppercase tracking-wide text-faint">Pilot</span>}
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <span className="section-label mr-2">Batch</span>
            {cityBatches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setBatchId(b.id);
                  setSelectedOutletId(null);
                  disarm();
                }}
                className={`tactile border-b-2 px-1 py-0.5 text-left ${
                  b.id === batch.id ? 'border-ink' : 'border-transparent hover:border-line-strong'
                }`}
              >
                <span className="text-[13px] font-semibold text-ink">{b.skuName}</span>{' '}
                <span className="font-mono text-[11px] text-muted">
                  {b.id} · {daysToExpiry(b)}d
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1240px] px-4 pb-4 sm:px-6">
        {view === 'dispatch' && (
          <div>
            {/* Zone 1 — Featured batch. */}
            <section aria-label="Featured batch" className="mt-16">
              <PanelHeader label="Featured batch" since={dataUpdatedAt} now={now} mounted={mounted} />
              <div className="mt-4 rounded-xl border border-line bg-panel">
                <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                      Morning dispatch docket · {SNAPSHOT_DATE}
                    </p>
                    <h1
                      className="rise mt-3 text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink"
                      style={{ animationDelay: '80ms' }}
                    >
                      {batch.skuName}
                    </h1>
                    <p className="mt-2 font-bangla text-[15px] leading-snug text-muted">
                      {cityBn} · {batch.depotName}
                    </p>
                    <p className="mt-3 font-mono text-xs text-muted">
                      {batch.id} · {batch.depotId} · Expires {batch.expDate} · {dte}d to expiry · MRP ৳
                      {batch.mrpBdt} / TP ৳{batch.tpBdt}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <span
                        key={currentApproval}
                        className={`stamp stamp-in px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] ${
                          currentApproval === 'pending'
                            ? 'text-muted'
                            : currentApproval === 'approved'
                              ? 'text-amber'
                              : 'text-good'
                        }`}
                      >
                        {currentApproval === 'pending'
                          ? 'Draft'
                          : currentApproval === 'approved'
                            ? 'Approved'
                            : 'Dispatched'}
                      </span>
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
                    <p className="mt-3 font-mono text-[11px] text-faint">
                      Round 1 static — live LightGBM + SciPy MILP activates Dec 11
                    </p>
                  </div>
                  <div className="lg:col-span-5 lg:border-l lg:border-line lg:pl-8">
                    <p className="section-label">Net recovery · {SCALE_MODES[scaleMode].label}</p>
                    <p className="mt-2 font-mono text-[40px] font-semibold leading-none tabular-nums text-ink">
                      <CountUpFigure value={summary.scaledRecovery} />
                    </p>
                    <div className="mt-5 border-t border-line">
                      <LabelValueRow
                        label="Packs moved"
                        value={`${summary.moved} / ${batch.qtyOnHand} pcs`}
                      />
                      <LabelValueRow label="Held at depot" value={`${heldAtDepot} pcs`} />
                      <LabelValueRow
                        label="Diverted"
                        value={`${summary.scaledKg.toLocaleString('en-IN')} kg · ~${summary.scaledCo2.toLocaleString('en-IN')} kg CO₂e`}
                      />
                      <LabelValueRow
                        label="Blocked"
                        value={`${summary.blocked} ${summary.blocked === 1 ? 'outlet' : 'outlets'}`}
                      />
                    </div>
                  </div>
                </div>
                <div className="border-t border-line px-6 py-5 sm:px-8">
                  <div className="grid gap-5 lg:grid-cols-3">
                    <div>
                      <p className="section-label">Van departure</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
                        {DEPARTURE_OPTIONS.map((opt, i) => (
                          <span key={opt.offsetMin} className="flex items-center">
                            {i > 0 && (
                              <span aria-hidden="true" className="mx-1 text-faint">
                                ·
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setDepartureOffset(opt.offsetMin)}
                              className={`tactile border-b-2 px-1 py-0.5 text-[13px] ${
                                departureOffset === opt.offsetMin
                                  ? 'border-ink font-semibold text-ink'
                                  : 'border-transparent text-muted hover:text-ink'
                              }`}
                            >
                              {opt.label}
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="section-label">SDG 12.3 scope</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
                        {(Object.keys(SCALE_MODES) as ScaleKey[]).map((sk, i) => (
                          <span key={sk} className="flex items-center">
                            {i > 0 && (
                              <span aria-hidden="true" className="mx-1 text-faint">
                                ·
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setScaleMode(sk)}
                              className={`tactile border-b-2 px-1 py-0.5 text-[13px] ${
                                scaleMode === sk
                                  ? 'border-ink font-semibold text-ink'
                                  : 'border-transparent text-muted hover:text-ink'
                              }`}
                            >
                              {SCALE_MODES[sk].label}
                            </button>
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 text-[13px] leading-relaxed text-muted">
                        {SCALE_MODES[scaleMode].desc}
                      </p>
                    </div>
                    <div>
                      <p className="section-label">Demand shock</p>
                      <div
                        className="relative mt-2 flex w-full max-w-[340px] rounded-lg border border-line bg-panel-sunk p-0.5"
                        role="group"
                        aria-label="Demand shock mode"
                      >
                        <span
                          className="absolute inset-y-0.5 left-0.5 w-[calc(25%-2px)] rounded-md border border-line-strong bg-panel-raised transition-transform duration-200 ease-out"
                          style={{ transform: `translateX(${shockIdx * 100}%)` }}
                          aria-hidden="true"
                        />
                        {(Object.keys(SHOCKS) as ShockKey[]).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setShock(k)}
                            aria-pressed={shock === k}
                            className={`tactile relative z-10 flex-1 rounded-md px-2 py-1.5 text-[12px] font-semibold ${
                              shock === k ? 'text-ink' : 'text-muted hover:text-ink-dim'
                            }`}
                          >
                            {SHOCKS[k].label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-2 text-[13px] leading-relaxed text-muted">{SHOCKS[shock].note}</p>
                      <p className="mt-1 font-mono text-[11px] text-faint">{SHOCKS[shock].badge}</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Zone 2 — Per-outlet decisions. */}
            <section aria-label="Per-outlet decisions" className="mt-20">
              <PanelHeader label="Per-outlet decisions" since={dataUpdatedAt} now={now} mounted={mounted} />
              <p className="mt-2 font-mono text-[11px] text-muted">
                {allocs.length} outlets · {batch.depotName} · q10 floor 60% · 2-hour cutoff buffer ·
                next cutoff {nextCutoff} · lowest q10 {minQ10}% ({minQ10 - 60 >= 0 ? `+${minQ10 - 60}pp` : `−${60 - minQ10}pp`})
              </p>
              <div className="mt-4 overflow-hidden rounded-xl border border-line bg-panel">
                <div className="hidden grid-cols-[96px_minmax(0,1fr)_110px_120px_168px_128px] gap-4 border-b border-line px-5 py-2.5 lg:grid">
                  <span className="section-label">Dep</span>
                  <span className="section-label">Outlet</span>
                  <span className="section-label text-right">Reg · Clr</span>
                  <span className="section-label text-right">Recovery ৳</span>
                  <span className="section-label">Q10</span>
                  <span className="section-label text-right">Decision</span>
                </div>
                {(['ALLOCATE', 'DUAL-CHANNEL CLEAR', 'BLOCK MOVE', 'BLOCKED: CUTOFF MISSED'] as const).map(
                  (decision) => {
                    const group = allocs.filter((a) => a.decision === decision);
                    if (group.length === 0) return null;
                    const groupPacks = group.reduce((s, a) => s + a.reg + a.clr, 0);
                    return (
                      <div key={decision}>
                        <div className="flex items-baseline justify-between gap-2 border-t border-line bg-panel-sunk px-5 pb-1.5 pt-3">
                          <span className="section-label">
                            {GROUP_LABEL[decision]} — {decision}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-faint">
                            {group.length} {group.length === 1 ? 'outlet' : 'outlets'} · {groupPacks} pcs
                          </span>
                        </div>
                        {group.map((a) => {
                          const flatIdx = allocs.indexOf(a);
                          const cutoffMissed = a.decision === 'BLOCKED: CUTOFF MISSED';
                          const selected = selectedOutletId === a.id;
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
                              className={`row-in group cursor-pointer border-t border-line px-5 py-3 hover:bg-panel-raised ${
                                selected ? 'bg-panel-raised' : ''
                              }`}
                              style={{ animationDelay: `${240 + Math.min(flatIdx, 4) * 50}ms` }}
                            >
                              <div className="grid gap-2 lg:grid-cols-[96px_minmax(0,1fr)_110px_120px_168px_128px] lg:items-center lg:gap-4">
                                <div>
                                  <FlapTime label={a.etaLabel} rowIndex={flatIdx} cutoff={cutoffMissed} />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-mono text-[11px] text-faint">{a.id}</span>
                                    <span className="text-[13px] font-semibold text-ink">{a.nameEn}</span>
                                    <span className="font-bangla text-[13px] text-muted">{a.nameBn}</span>
                                  </div>
                                  <div className="mt-0.5 font-mono text-[11px] text-muted">
                                    {a.beat} · {a.offer} · Cutoff {a.cutoffLabel}
                                  </div>
                                  <div
                                    className={`grid transition-all duration-200 ease-out ${
                                      selected
                                        ? 'grid-rows-[1fr] opacity-100'
                                        : 'grid-rows-[0fr] opacity-0 group-hover:grid-rows-[1fr] group-hover:opacity-100'
                                    }`}
                                  >
                                    <p className="min-h-0 overflow-hidden text-[13px] leading-relaxed text-muted">
                                      {a.rationale}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right font-mono text-[13px] tabular-nums text-ink">
                                  REG {a.reg} · CLR {a.clr}
                                </div>
                                <div className="text-right font-mono text-sm font-semibold tabular-nums text-ink">
                                  {a.decision.startsWith('BLOCK')
                                    ? `−৳${Math.abs(a.recovery).toLocaleString('en-IN')}`
                                    : `+৳${a.recovery.toLocaleString('en-IN')}`}
                                </div>
                                <div>
                                  <Q10Bar pct={a.q10SellThroughPct} mounted={mounted} />
                                </div>
                                <div className="flex lg:justify-end">
                                  <StatusDot decision={a.decision} />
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
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] text-faint">
                  Tap a row to inspect its rationale · {summary.moved} / {batch.qtyOnHand} pcs moved
                </p>
                <button type="button" onClick={() => setCsvOpen(true)} className={btnSecondarySm}>
                  <Upload className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" /> Tally CSV
                </button>
              </div>
            </section>

            {/* Zone 3 — Beat map + recovered demand. */}
            <section className="mt-20 grid gap-6 lg:grid-cols-2">
              <div>
                <PanelHeader label="Beat map" since={dataUpdatedAt} now={now} mounted={mounted} />
                <div className="mt-4 rounded-xl border border-line bg-panel p-5 sm:p-6">
                  <RouteMap batch={batch} allocations={allocs} selectedOutletId={selectedOutletId} />
                </div>
              </div>
              <div>
                <PanelHeader label="Recovered demand" since={dataUpdatedAt} now={now} mounted={mounted} />
                <div className="mt-4 rounded-xl border border-line bg-panel p-5 sm:p-6">
                  <QuantileChart allocations={allocs} />
                </div>
              </div>
            </section>

            {/* Zone 4 — Audit log. */}
            <section aria-label="Audit log" className="mt-20">
              <PanelHeader label="Audit log" since={dataUpdatedAt} now={now} mounted={mounted} />
              <ul className="mt-4 space-y-3">
                {auditTrail.slice(0, 4).map((entry) => {
                  const { time, note } = splitAuditEntry(entry);
                  return (
                    <li
                      key={entry}
                      className="row-in flex flex-wrap items-baseline gap-x-3 border-b border-line pb-3 last:border-b-0"
                    >
                      {time && (
                        <span className="font-mono text-xs font-semibold tabular-nums text-ink">{time}</span>
                      )}
                      <span className="text-[13px] leading-relaxed text-muted">{note}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}

        {view === 'simulator' && (
          <div>
            <div className="mt-16 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">
                What-If Bench
              </h2>
              <UpdatedLine since={dataUpdatedAt} now={now} mounted={mounted} />
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Calibrated live to <strong className="font-semibold text-ink">{batch.skuName}</strong> (TP ৳
              {batch.tpBdt}, DP ৳{batch.dpBdt}, handling ৳3/pack).
            </p>
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-line bg-panel p-5 sm:p-6 lg:col-span-5">
                <p className="section-label">Inputs</p>
                <div className="mt-3">
                  {sliders.map((s) => (
                    <div key={s.id} className="border-t border-line py-3 first:border-t-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <label htmlFor={s.id} className="text-[13px] font-semibold text-ink">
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
              <div className="rounded-xl border border-line bg-panel p-5 sm:p-6 lg:col-span-7">
                <p className="section-label">Solver decision output</p>
                <p className="mt-3 font-mono text-[40px] font-semibold leading-none tabular-nums text-ink">
                  {labOut.deltaPi >= 0
                    ? `+৳${labOut.deltaPi.toLocaleString('en-IN')}`
                    : `−৳${Math.abs(labOut.deltaPi).toLocaleString('en-IN')}`}
                </p>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                  Net recovery delta · What-If
                </p>
                <div className="mt-4">
                  <StatusDot decision={labOut.decision as DecisionType} />
                </div>
                <div className="mt-4 border-t border-line">
                  <LabelValueRow label="Regular (x*)" value={`${labOut.xReg} pcs`} />
                  <LabelValueRow label="Clearance (z*)" value={`${labOut.zClr} pcs`} />
                  <LabelValueRow label="q10 sell-through" value={`${labOut.downPct}%`} />
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-muted">{labOut.reason}</p>
                <p className="mt-3 font-mono text-[11px] text-faint">
                  Active shock: {SHOCKS[shock].label} ({SHOCKS[shock].mult}x)
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'audit' && (
          <div>
            <div className="mt-16 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">
                Evidence
              </h2>
              <UpdatedLine since={dataUpdatedAt} now={now} mounted={mounted} />
            </div>
            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-3xl">
                <p className="text-[13px] leading-relaxed text-muted">
                  Why BatchBachao is not an AI wrapper — grounded in{' '}
                  <strong className="font-semibold text-ink">Dingdong-Inc/FreshRetailNet-50K</strong> (CC BY
                  4.0, 4.5M train + 350K eval = 4.85M rows, <code>arXiv:2505.16319</code>) and KUET&apos;s
                  Oct 2026 perishable clearance framework (
                  <em>Cleaner Engineering &amp; Technology</em> 34, 101310).
                </p>
              </div>
              <button type="button" onClick={() => setAuditOpen(true)} className={btnSecondary}>
                <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> View AI Audit
              </button>
            </div>
            <div className="mt-6 rounded-xl border border-line bg-panel p-5 sm:p-6">
              <AuditCharts />
            </div>
            <div className="mt-6">
              <div className="border-t border-line py-4 first:border-t-0">
                <p className="section-label">Stage 01 · Imputation</p>
                <h3 className="mt-1 text-sm font-semibold text-ink">LightGBM Censored Recovery</h3>
                <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-muted">
                  Trained strictly on uncensored hours (<code>hours_stock_status == 0</code>). Reconstructs
                  OOS demand monotonically via <code>max(y_obs, f_imp(z))</code>.
                </p>
              </div>
              <div className="border-t border-line py-4">
                <p className="section-label">Stage 02 · Uncertainty</p>
                <h3 className="mt-1 text-sm font-semibold text-ink">Non-Crossing Quantiles + Shocks</h3>
                <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-muted">
                  Three quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh shock
                  multipliers <code>[0.50, 2.00]</code> over remaining DTE.
                </p>
              </div>
              <div className="border-t border-line py-4">
                <p className="section-label">Stage 03 · Optimization</p>
                <h3 className="mt-1 text-sm font-semibold text-ink">SciPy HiGHS Dual-Channel MILP</h3>
                <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-muted">
                  Maximizes expected net contribution under strict stock conservation and 2-hour cutoff
                  buffers—issuing explicit blocks on unprofitable moves.
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'challan' && (
          <div>
            <div className="mt-16 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-banglaDisplay text-[28px] font-semibold leading-[1.05] text-ink">
                  ডেইলি এসআর লোডশিট / চালান
                </h2>
                <p className="mt-2 font-mono text-[11px] text-muted">
                  Challan no — {challanNo} · {batch.depotName} ({batch.depotId}) · {batch.skuName} · Batch{' '}
                  {batch.id} · Expires {batch.expDate}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-line px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                    মূসক ৬.৭ Ready
                  </span>
                  <span className="rounded-lg border border-line px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                    {currentApproval === 'pending'
                      ? 'খসড়া / DRAFT'
                      : currentApproval === 'approved'
                        ? 'অনুমোদিত / APPROVED'
                        : 'ডিসপ্যাচড / DISPATCHED'}
                  </span>
                </div>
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

            <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-panel">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                    <th className="px-5 py-3 font-semibold">দোকান / Outlet</th>
                    <th className="px-4 py-3 font-semibold">বিট ও সময় (ETA)</th>
                    <th className="px-4 py-3 text-right font-semibold">নিয়মিত</th>
                    <th className="px-4 py-3 text-right font-semibold">ক্লিয়ারেন্স</th>
                    <th className="px-4 py-3 font-semibold">ট্রেড অফার</th>
                    <th className="px-5 py-3 text-right font-semibold">নিট উদ্ধার</th>
                  </tr>
                </thead>
                <tbody>
                  {allocs.map((r) => (
                    <tr
                      key={r.id}
                      className={`border-t border-line ${r.decision.startsWith('BLOCK') ? 'text-muted' : ''}`}
                    >
                      <td className="px-5 py-3">
                        <div className="font-bangla font-semibold text-ink">{r.nameBn}</div>
                        <div className="text-xs text-muted">{r.nameEn}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {r.beat} · <span className="font-mono">{r.etaLabel}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{r.reg}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-ink">
                        {r.clr}
                      </td>
                      <td className="px-4 py-3 text-xs">{r.offer}</td>
                      <td
                        className={`px-5 py-3 text-right font-mono font-semibold tabular-nums ${
                          r.decision.startsWith('BLOCK') ? 'text-bad' : 'text-good'
                        }`}
                      >
                        {r.decision.startsWith('BLOCK') ? 'স্থগিত (BLOCKED)' : `৳${r.recovery.toLocaleString('en-IN')}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="border-t border-line-strong px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="section-label">Challan total · Trade Price</span>
                  <span className="font-mono text-[20px] font-semibold tabular-nums text-ink">
                    ৳{challanTotals.value.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="mt-3 border-t border-line">
                  <LabelValueRow label="Total packs" value={`${challanTotals.packs} packs`} />
                  <LabelValueRow
                    label="Dispatched"
                    value={`${summary.moved} / ${batch.qtyOnHand} pcs (${summary.kg} kg)`}
                  />
                  <LabelValueRow label="Held at depot" value={`${heldAtDepot} pcs`} />
                  <LabelValueRow
                    label="Projected net recovery"
                    value={`৳${summary.recovery.toLocaleString('en-IN')}`}
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-8 text-xs text-muted">
              <div className="border-t border-line-strong pt-2">Depot Supervisor Signature &amp; Seal</div>
              <div className="border-t border-line-strong pt-2 text-right">
                Sales Representative (SR) Receipt Signature
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer — every view ends here, never in a void. */}
      <footer className="mx-auto mt-24 w-full max-w-[1240px] border-t border-line px-4 py-6 sm:px-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] text-muted">BatchBachao · Aethermind 2026 · SDG 12.3</p>
          <p className="font-mono text-[11px] text-faint">
            Snapshot {SNAPSHOT_DATE} · Static mockup — no backend
          </p>
        </div>
      </footer>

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
