'use client';

import dynamic from 'next/dynamic';
import AiAuditDrawer from '@/components/AiAuditDrawer';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowRight,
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
    <div className="flex h-[260px] items-center justify-center rounded-md border border-line bg-panel font-mono text-xs text-muted">
      Loading Quantile Chart...
    </div>
  ),
});
const AuditCharts = dynamic(() => import('@/components/AuditCharts'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[260px] items-center justify-center rounded-md border border-line bg-panel font-mono text-xs text-muted">
      Loading FreshRetailNet-50K Benchmarks...
    </div>
  ),
});
const CsvImportModal = dynamic(() => import('@/components/CsvImportModal'), { ssr: false });

const RouteMap = dynamic(() => import('@/components/RouteMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center rounded-md border border-line bg-panel font-mono text-xs text-muted">
      Loading 8-Division Bangladesh Beat Map...
    </div>
  ),
});

// ---- UI primitives (v5 premium redesign — Solari Departure Board) ----
// ONE accent: signal yellow #F6C12E — the 6px top strip, the clock, the
// featured map route, the single PRINT pill, one number per chapter and
// 2px selected-row rules only. Yellow is NEVER a button fill anywhere
// else: the primary action is ink (#EDEBE4) on board, secondary is a
// hairline outline.
// Radius: board 18px, inner panels 6px, controls 6px, tiles 2.5px.
const btnPrimary =
  'tactile inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-board hover:bg-sub';
const btnSecondary =
  'tactile inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-ink hover:bg-board';
const btnSecondarySm =
  'tactile inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-board';
// PRINT is the ONLY pill on the screen (9999px, yellow fill, black text).
const printPill =
  'tactile inline-flex items-center gap-1.5 rounded-full bg-signal px-5 py-2 text-[13px] font-bold text-black hover:brightness-110';

// Status = an 8px dot + the word in a fixed right column. Colour is never
// carried alone and never a row background. Solari semantics: ALLOCATE =
// on-time green, DUAL-CHANNEL CLEAR = ink (the word carries it),
// BLOCK MOVE = delayed orange, CUTOFF MISSED = cancelled red.
function StatusDot({ decision }: { decision: DecisionType }) {
  const dot =
    decision === 'ALLOCATE'
      ? 'bg-ok'
      : decision === 'DUAL-CHANNEL CLEAR'
        ? 'bg-ink'
        : decision === 'BLOCK MOVE'
          ? 'bg-late'
          : 'bg-cancel';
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
      <span className="font-condensed text-[14px] font-semibold uppercase tracking-[1.5px] text-ink">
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
// snapshot. 2026-12-05 is a Saturday, so the board header reads
// SAT 05 DEC 2026 (derived, not hardcoded).
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
function parseDateUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function formatSnapshotDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')}-${MONTHS[m - 1]}-${y}`;
}
function formatHeaderDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
}
function daysToExpiry(batch: BatchItem): number {
  return Math.max(
    0,
    Math.round((parseDateUTC(batch.expDate) - parseDateUTC(SNAPSHOT_DATE)) / 86400000)
  );
}

/**
 * Money — IBM Plex Mono 700, tabular. The ৳ is set at 0.7em in --muted
 * (Stripe/Mercury rule). `signed` renders the +/− in front of the ৳:
 * the board always signs money.
 */
function Taka({
  value,
  signed = true,
  className = '',
}: {
  value: number;
  signed?: boolean;
  className?: string;
}) {
  const sign = value < 0 ? '−' : value > 0 ? '+' : '';
  return (
    <span className={`money ${className}`}>
      {signed && sign}
      <span className="money-cur">৳</span>
      {Math.abs(value).toLocaleString('en-IN')}
    </span>
  );
}

type FlapSize = 'md' | 'sm' | 'xs';

/**
 * Split-flap tiles — one tile per character, gradient housing, split line
 * + hinge notches (globals.css). Uppercase only; Bangla stays OUT of
 * flap cells (Latin/digits only). The ৳ sign is never a tile — it is set
 * in IBM Plex Mono beside the tiles.
 *
 * Motion discipline: the flap fall (0.42s, stagger 22ms/cell) runs
 * ONLY when `animate` is set — first paint of the featured batch code
 * and when the featured total changes (the parent re-keys the tiles, so
 * the animation replays once). Every other tile on the board (header
 * BATCH tag, challan batch no. + total) is a finished, static tile.
 */
function FlapTiles({
  value,
  size = 'md',
  animate = false,
}: {
  value: string;
  size?: FlapSize;
  animate?: boolean;
}) {
  const chars = value.toUpperCase().split('');
  return (
    <span className={`flap-row ${animate ? 'flap-anim' : ''}`} role="img" aria-label={value}>
      {chars.map((ch, i) => {
        const c = ch === ' ' ? ' ' : ch;
        return (
          <span
            key={i}
            className={`flap-tile${size === 'md' ? '' : ` flap-tile--${size}`}`}
            aria-hidden="true"
          >
            <span className="flap-char">{c}</span>
            <span
              className="flap-top"
              style={animate ? { animationDelay: `${i * 22}ms` } : undefined}
            >
              <span>{c}</span>
            </span>
            <span className="flap-shade" />
            <span className="flap-split" />
          </span>
        );
      })}
    </span>
  );
}

/** Live clock — mono 20px in --signal, ticking each second, blinking
 * colon (1s steps(1), ≤1Hz). No flap on the clock. Renders dashes until
 * mount so server and client HTML match (no hydration mismatch). */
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
      <span className="font-mono text-base font-bold tabular-nums text-signal sm:text-xl" aria-label="Current time">
        --:--:--
      </span>
    );
  }
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return (
    <span className="font-mono text-base font-bold tabular-nums text-signal sm:text-xl" aria-label={`Current time ${hh}:${mm}:${ss}`}>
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

/** Section header — 13px Barlow Condensed/600, +2.5px tracking, uppercase. */
function SectionHeader({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="section-label">{label}</h2>
      {right}
    </div>
  );
}

/** Money as a label/value pair with a hairline: label left (Barlow 14px,
 * muted), figure right (mono 16px 700, tabular). */
function LabelValueRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
      <span className="text-[14px] text-muted">{label}</span>
      <span className="text-right font-mono text-base font-semibold tabular-nums text-ink">{value}</span>
    </div>
  );
}

/** Audit-log entries are "time · note" strings; split for display only. */
function splitAuditEntry(entry: string): { time: string; note: string } {
  const idx = entry.indexOf(' · ');
  if (idx === -1) return { time: '', note: entry };
  return { time: entry.slice(0, idx), note: entry.slice(idx + 3) };
}

// ---- v5 motion primitives -------------------------------------------------
// One easing signature (the settle: cubic-bezier(0.16, 1, 0.3, 1)) and one
// recurring motif (the flap). Entrances are choreographed per chapter,
// never the same fade-up: hero type rises behind a mask, ledger numerals
// count up, board rows flip in staggered, the challan slides in as a
// ticket. All of it is transform/opacity only, and reduced motion kills
// every one of them (globals.css) with content fully visible.

/** Reveal-on-scroll wrapper: content sits 24px low and transparent
 * until it enters the viewport, then settles once. Reduced motion and
 * no-IntersectionObserver environments show content immediately. */
function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof window === 'undefined' ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`reveal ${visible ? 'reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/** Ledger numeral that counts up (ease-out-expo) the first time it
 * scrolls into view, and re-counts when its value changes (batch /
 * shock switch). Reduced motion shows the final value at once. */
function CountUp({
  value,
  decimals = 0,
  duration = 900,
  className = '',
}: {
  value: number;
  decimals?: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [started, setStarted] = useState(false);
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof window === 'undefined' ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setStarted(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!started) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, value, duration]);
  return (
    <span ref={ref} className={className}>
      {display.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  );
}

/** Chapter head — mono index in signal (the one accent number per
 * chapter), small caps kicker, oversized left-aligned Oswald title. */
function ChapterHead({
  index,
  kicker,
  title,
  note,
}: {
  index: string;
  kicker: string;
  title: ReactNode;
  note?: ReactNode;
}) {
  return (
    <Reveal>
      <div className="flex items-baseline gap-4">
        <span className="font-mono text-xs font-bold tabular-nums text-signal">{index}</span>
        <span className="section-label">{kicker}</span>
      </div>
      <h2 className="mt-4 font-display text-[clamp(48px,7vw,120px)] font-bold uppercase leading-[0.95] tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {note ? (
        <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-muted">{note}</p>
      ) : null}
    </Reveal>
  );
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
  // v4 presentation state only: motion pause, arm-then-execute.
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

  // Problem-ledger derivations (live, from the active batch — never
  // hardcoded): write-off per wasted pack = TP × (1 − return credit);
  // margin per pack = TP − DP. Batch 1: ৳17.60 vs ৳2.50 — one wasted
  // pack costs ~7× the margin on it.
  const writeOffPerPack = batch.tpBdt * (1 - batch.returnCreditPct);
  const marginPerPack = batch.tpBdt - batch.dpBdt;
  const wasteRatio = marginPerPack > 0 ? Math.round(writeOffPerPack / marginPerPack) : 0;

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
  // Board sequence number for the header flap tag — the selected batch's
  // 1-based position in the day's queue (the report's "BATCH 07" is an
  // example value; the fixtures carry no sequence number, so it is
  // derived, never invented).
  const batchNo = String(batches.findIndex((b) => b.id === batch.id) + 1).padStart(2, '0');
  // Dispatch action: ink fill, board text. No yellow fills anywhere
  // except the single PRINT pill. Armed state = 2px ink outline.
  const approvalBtnClass = armed
    ? 'tactile inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-[13px] font-semibold text-board outline outline-2 outline-ink outline-offset-2'
    : currentApproval === 'dispatched'
      ? 'tactile inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-3 py-2 text-[13px] font-semibold text-muted hover:bg-board hover:text-ink'
      : 'tactile inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-[13px] font-semibold text-board hover:bg-sub';

  return (
    <div className={`min-h-screen overflow-x-clip bg-page font-sans text-ink ${paused ? 'motion-paused' : ''}`}>
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50 rounded-md border border-line bg-board-panel px-3.5 py-2.5 font-mono text-xs font-medium text-ink print:hidden">
          {toast}
        </div>
      )}

      {/* 6px signal strip across the very top of the viewport. */}
      <div className="h-1.5 w-full bg-signal print:hidden" aria-hidden="true" />

      {/* Header (56px): left — DEPOT DISPATCH — SAT 05 DEC 2026 in 13px
          yellow Barlow +2.5px tracking; right — live clock in signal mono
          20px + BATCH flap tag. On phones the date and the tag hide so the
          header never overflows. */}
      <header className="border-b border-line print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-10">
          <p className="font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-signal">
            Depot Dispatch
            <span className="hidden sm:inline"> — {formatHeaderDate(SNAPSHOT_DATE)}</span>
          </p>
          <div className="flex shrink-0 items-center gap-4">
            <TopBarClock paused={paused} />
            <span className="hidden md:block">
              <FlapTiles value={`Batch ${batchNo}`} size="xs" />
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="tactile rounded-md border border-line px-2 py-1 font-mono text-[11px] font-semibold text-muted hover:bg-board hover:text-ink"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>
      </header>

      {/* View nav — quiet Barlow links, active = ink + 2px ink underline. */}
      <nav className="border-b border-line print:hidden" aria-label="Views">
        <div className="mx-auto flex w-full max-w-[1280px] items-center gap-6 overflow-x-auto px-4 py-2.5 sm:px-10">
          {VIEW_NAV.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-current={view === key ? 'page' : undefined}
              className={`tactile shrink-0 border-b-2 py-0.5 font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] ${
                view === key
                  ? 'border-ink text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* Control strip: hub + batch pickers as quiet text links. */}
      <div className="border-b border-line print:hidden">
        <div className="mx-auto w-full max-w-[1280px] space-y-2.5 px-4 py-3 sm:px-10">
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
                  className={`tactile border-b-2 px-1 py-0.5 font-condensed text-[14px] ${
                    city === d.key
                      ? 'border-ink font-semibold text-ink'
                      : 'border-transparent font-medium text-muted hover:text-ink'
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
                  b.id === batch.id ? 'border-ink' : 'border-transparent hover:border-line'
                }`}
              >
                <span className="font-condensed text-[15px] font-semibold text-ink">{b.skuName}</span>{' '}
                <span className="font-mono text-[11px] text-muted">
                  {b.id} · {daysToExpiry(b)}d
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-4 sm:px-10">
        {view === 'dispatch' && (
          <div>
            {/* Chapter 01 — Hero, type-led. Oversized BATCHBACHAO, one line,
                left-aligned; the live flap-board line beneath it; a
                four-corners frame: name top-left, context top-right,
                depot context bottom-left, one action bottom-right. */}
            <section aria-label="BatchBachao" className="border-b border-line pb-10 pt-10 sm:pb-16 sm:pt-16">
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                  BatchBachao — Depot Pre-Expiry Allocation OS
                </p>
                <p className="hidden font-mono text-[11px] uppercase tracking-[0.08em] text-muted sm:block">
                  Aethermind 2026 · SDG 12.3
                </p>
              </div>
              <h1 className="hero-mask mt-10 font-display text-[clamp(52px,11vw,190px)] font-bold uppercase leading-[0.9] tracking-[-0.03em] text-ink sm:mt-16">
                <span className="hero-mask-inner">BatchBachao</span>
              </h1>
              <p className="mt-6 max-w-[52ch] text-[18px] leading-relaxed text-muted sm:text-[19px]">
                The solver that moves near-expiry FMCG stock out of the depot
                before it dies — at full Trade Price, split into clearance, or
                held. Built for Bangladesh FMCG distributors, across all
                8 divisions.
              </p>
              {/* Live flap line — the featured batch, ticking. */}
              <div className="mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-line pt-6">
                <div key={batch.id} className="min-w-0">
                  <p className="section-label">Featured batch — live</p>
                  <div className="mt-3">
                    <FlapTiles value={batch.id} animate />
                  </div>
                  <p className="mt-3 font-mono text-xs text-muted">
                    {batch.skuName} · {cityBn} · {batch.depotName}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="section-label">Net recovery · {SCALE_MODES[scaleMode].label}</p>
                  <div className="mt-3 flex items-start gap-2 sm:justify-end" key={String(summary.scaledRecovery)}>
                    <span className="font-mono text-[27px] font-bold leading-none text-muted">৳</span>
                    <FlapTiles value={summary.scaledRecovery.toLocaleString('en-IN')} size="sm" animate />
                  </div>
                  <p className="mt-3 font-mono text-[11px] text-faint">
                    {summary.moved} / {batch.qtyOnHand} pcs moved · {summary.blocked}{' '}
                    {summary.blocked === 1 ? 'outlet' : 'outlets'} blocked
                  </p>
                </div>
              </div>
              <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                  {batch.depotName} · {batch.depotId} · Expires {batch.expDate} · {dte}d to expiry
                </p>
                <a
                  href="#board"
                  className="tactile inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-[13px] font-semibold text-board hover:bg-sub"
                >
                  See the board <ArrowDown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                </a>
              </div>
            </section>

            {/* Chapter 02 — The problem, a ledger. Big numerals,
                left-aligned, asymmetric 60-40. One idea: one wasted pack
                already costs more than the margin on it. */}
            <section aria-label="The problem" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="02"
                kicker="The problem"
                title={<>Every unsold pack is a loss.</>}
                note="Stockouts censor demand, so the naive DMS average orders blind — and the depot only finds out at expiry."
              />
              <div className="mt-12 grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="border-t border-line py-5">
                    <p className="font-display text-[clamp(56px,8vw,96px)] font-bold leading-none tabular-nums text-ink">
                      <CountUp value={batch.qtyOnHand} />
                    </p>
                    <p className="mt-2 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-muted">
                      Packs on hand — {batch.skuName}
                    </p>
                  </div>
                  <div className="border-t border-line py-5">
                    <p className="font-display text-[clamp(56px,8vw,96px)] font-bold leading-none tabular-nums text-ink">
                      <CountUp value={dte} />
                      <span className="ml-3 font-condensed text-[24px] font-semibold uppercase tracking-[1.5px] text-muted">
                        {dte === 1 ? 'day left' : 'days left'}
                      </span>
                    </p>
                    <p className="mt-2 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-muted">
                      To expiry — {batch.expDate}
                    </p>
                  </div>
                  <div className="grid gap-5 border-t border-line py-5 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[clamp(28px,4vw,44px)] font-bold leading-none tabular-nums text-ink">
                        <span className="money-cur text-[0.7em]">৳</span>
                        <CountUp value={writeOffPerPack} decimals={2} />
                      </p>
                      <p className="mt-2 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-muted">
                        Write-off per wasted pack
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[clamp(28px,4vw,44px)] font-bold leading-none tabular-nums text-muted">
                        <span className="money-cur text-[0.7em]">৳</span>
                        <CountUp value={marginPerPack} decimals={2} />
                      </p>
                      <p className="mt-2 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-muted">
                        Margin per pack (TP − DP)
                      </p>
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-5 lg:pt-16">
                  <p className="font-condensed text-[clamp(28px,3.4vw,40px)] font-semibold leading-[1.1] text-ink">
                    One wasted pack costs {wasteRatio}× the margin on it.
                  </p>
                  <p className="mt-4 max-w-[46ch] text-[17px] leading-relaxed text-muted">
                    At ৳{batch.tpBdt} Trade Price with {Math.round(batch.returnCreditPct * 100)}% return
                    credit, every pack that expires costs ৳{writeOffPerPack.toFixed(2)} — against ৳
                    {marginPerPack.toFixed(2)} of margin. The depot does not need a better guess. It
                    needs the stock moved before the clock runs out.
                  </p>
                  <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.08em] text-faint">
                    Write-off = TP × (1 − return credit) · Margin = TP − DP
                  </p>
                </div>
              </div>
            </section>

            {/* Chapter 03 — The board, the product. Full-bleed departure
                board: per-outlet decisions, flap motion, the centrepiece. */}
            <section aria-label="The board" id="board" className="scroll-mt-4 border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="03"
                kicker="The board"
                title={<>Today&apos;s departures.</>}
                note="Every outlet, one decision. The solver moves stock at full Trade Price, splits it into clearance, or holds it — before the 2-hour cutoff."
              />
              <div className="mt-10">
                <h3 className="font-display text-[28px] font-bold leading-none text-ink">{batch.skuName}</h3>
                <p className="mt-2 font-bangla text-[15px] leading-snug text-muted">
                  {cityBn} · {batch.depotName}
                </p>
                <p className="mt-2 font-mono text-xs text-muted">
                  {batch.id} · {batch.depotId} · Expires {batch.expDate} · {dte}d to expiry · MRP ৳
                  {batch.mrpBdt} / TP ৳{batch.tpBdt}
                </p>
              </div>

              {/* Control rail — departure, scope, shock. One source of
                  truth for the whole page; the map chapter below reads
                  the same shock state. */}
              <div className="mt-8 grid gap-6 border-y border-line py-6 lg:grid-cols-3">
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
                          className={`tactile border-b-2 px-1 py-0.5 font-condensed text-[14px] ${
                            departureOffset === opt.offsetMin
                              ? 'border-ink font-semibold text-ink'
                              : 'border-transparent font-medium text-muted hover:text-ink'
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
                          className={`tactile border-b-2 px-1 py-0.5 font-condensed text-[14px] ${
                            scaleMode === sk
                              ? 'border-ink font-semibold text-ink'
                              : 'border-transparent font-medium text-muted hover:text-ink'
                          }`}
                        >
                          {SCALE_MODES[sk].label}
                        </button>
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    {SCALE_MODES[scaleMode].desc}
                  </p>
                </div>
                <div>
                  <p className="section-label">Demand shock</p>
                  <div
                    className="relative mt-2 flex w-full max-w-[340px] rounded-md border border-line bg-panel p-0.5"
                    role="group"
                    aria-label="Demand shock mode"
                  >
                    <span
                      className="absolute inset-y-0.5 left-0.5 w-[calc(25%-2px)] rounded border border-board-line bg-board transition-transform duration-200 ease-out"
                      style={{ transform: `translateX(${shockIdx * 100}%)` }}
                      aria-hidden="true"
                    />
                    {(Object.keys(SHOCKS) as ShockKey[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setShock(k)}
                        aria-pressed={shock === k}
                        className={`tactile relative z-10 flex-1 rounded px-2 py-1.5 font-condensed text-[13px] font-semibold ${
                          shock === k ? 'text-ink' : 'text-muted hover:text-sub'
                        }`}
                      >
                        {SHOCKS[k].label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">{SHOCKS[shock].note}</p>
                  <p className="mt-1 font-mono text-[11px] text-faint">{SHOCKS[shock].badge}</p>
                </div>
              </div>

              {/* Sign-off row — status stamp + arm-then-execute. */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    key={currentApproval}
                    className={`stamp stamp-in px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] ${
                      currentApproval === 'pending'
                        ? 'text-muted'
                        : currentApproval === 'approved'
                          ? 'text-ink'
                          : 'text-ok'
                    }`}
                  >
                    {currentApproval === 'pending'
                      ? 'Draft'
                      : currentApproval === 'approved'
                        ? 'Approved'
                        : 'Dispatched'}
                  </span>
                  <p className="font-mono text-[11px] text-faint">
                    Round 1 static — live LightGBM + SciPy MILP activates Dec 11
                  </p>
                </div>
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

              {/* The departure board itself — full width, rows flip in
                  staggered on first paint. */}
              <div className="mt-10">
                <SectionHeader
                  label="Per-outlet decisions"
                  right={
                    <span className="font-mono text-[11px] text-muted">
                      {allocs.length} outlets · q10 floor 60% · 2-hour cutoff buffer
                    </span>
                  }
                />
                <p className="mt-2 font-mono text-[11px] text-muted">
                  {batch.depotName} · next cutoff {nextCutoff} · lowest q10 {minQ10}% (
                  {minQ10 - 60 >= 0 ? `+${minQ10 - 60}pp` : `−${60 - minQ10}pp`})
                </p>
                <div className="mt-3 overflow-hidden rounded-md border border-line bg-panel">
                  <div className="hidden grid-cols-[76px_minmax(0,1fr)_100px_140px_130px] gap-x-4 border-b border-line px-5 py-2.5 lg:grid">
                    <span className="section-label">Time</span>
                    <span className="section-label">Outlet</span>
                    <span className="section-label text-right">Cases</span>
                    <span className="section-label text-right">৳ Amount</span>
                    <span className="section-label text-right">Status</span>
                  </div>
                  {(['ALLOCATE', 'DUAL-CHANNEL CLEAR', 'BLOCK MOVE', 'BLOCKED: CUTOFF MISSED'] as const).map(
                    (decision) => {
                      const group = allocs.filter((a) => a.decision === decision);
                      if (group.length === 0) return null;
                      const groupPacks = group.reduce((s, a) => s + a.reg + a.clr, 0);
                      return (
                        <div key={decision}>
                          <div className="flex items-baseline justify-between gap-2 border-t border-line bg-board px-4 pb-1.5 pt-3 lg:px-5">
                            <span className="section-label">
                              {GROUP_LABEL[decision]} — {decision}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-faint">
                              {group.length} {group.length === 1 ? 'outlet' : 'outlets'} · {groupPacks} pcs
                            </span>
                          </div>
                          {group.map((a, i) => {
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
                                style={{ animationDelay: `${i * 70}ms` }}
                                className={`board-row-in group relative min-h-[48px] cursor-pointer border-t border-line px-4 py-2.5 hover:bg-board lg:min-h-[52px] lg:px-5 ${
                                  selected ? 'bg-board' : ''
                                }`}
                              >
                                {selected && (
                                  <span className="absolute inset-y-0 left-0 w-0.5 bg-signal" aria-hidden="true" />
                                )}
                                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-1 lg:grid-cols-[76px_minmax(0,1fr)_100px_140px_130px] lg:items-center lg:gap-x-4">
                                  <div className="col-start-1 row-start-1">
                                    <span
                                      className={`font-mono text-sm font-semibold tabular-nums ${
                                        cutoffMissed ? 'text-cancel' : 'text-ink'
                                      }`}
                                    >
                                      {a.etaLabel}
                                    </span>
                                  </div>
                                  <div className="col-start-2 row-start-1 min-w-0">
                                    <div className="flex flex-wrap items-baseline gap-x-2">
                                      <span className="font-mono text-[11px] text-faint">{a.id}</span>
                                      <span className="font-condensed text-[16px] font-semibold leading-tight text-ink">
                                        {a.nameEn}
                                      </span>
                                      <span className="font-bangla text-[13px] text-muted">{a.nameBn}</span>
                                    </div>
                                    <div className="mt-0.5 font-mono text-[11px] text-muted">
                                      {a.beat} · {a.offer} · Cutoff {a.cutoffLabel} · q10{' '}
                                      {a.q10SellThroughPct}% · floor 60%
                                    </div>
                                    <div
                                      className={`grid transition-all duration-200 ease-out ${
                                        selected
                                          ? 'grid-rows-[1fr] opacity-100'
                                          : 'grid-rows-[0fr] opacity-0 group-hover:grid-rows-[1fr] group-hover:opacity-100'
                                      }`}
                                    >
                                      <p className="min-h-0 overflow-hidden text-[14px] leading-relaxed text-muted">
                                        {a.rationale}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="col-start-2 row-start-2 lg:col-start-3 lg:row-start-1 lg:text-right">
                                    <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                                      {a.reg + a.clr} pcs
                                    </span>{' '}
                                    <span className="font-mono text-[11px] text-muted">
                                      REG {a.reg} · CLR {a.clr}
                                    </span>
                                  </div>
                                  <div className="col-start-3 row-start-2 lg:col-start-4 lg:row-start-1 lg:text-right">
                                    <Taka value={a.recovery} className="text-base" />
                                  </div>
                                  <div className="col-start-3 row-start-1 lg:col-start-5 lg:row-start-1 lg:flex lg:justify-end">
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
                <p className="mt-3 font-mono text-[11px] text-faint">
                  Tap a row to inspect its rationale · {summary.moved} / {batch.qtyOnHand} pcs moved
                </p>
                <div className="mt-5 grid gap-x-10 border-t border-line pt-2 sm:grid-cols-2">
                  <div>
                    <LabelValueRow
                      label="Packs moved"
                      value={`${summary.moved} / ${batch.qtyOnHand} pcs`}
                    />
                    <LabelValueRow label="Held at depot" value={`${heldAtDepot} pcs`} />
                  </div>
                  <div>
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
            </section>

            {/* Chapter 04 — How it works, a dispatch ledger. Four steps on
                one horizontal ledger line, staggered, not four equal
                cards. */}
            <section aria-label="How it works" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="04"
                kicker="How it works"
                title={<>Four moves before 07:00.</>}
                note="The van leaves at seven. Everything the solver does happens before that — from a TallyPrime export the depot already makes."
              />
              <div className="mt-12 grid gap-8 lg:grid-cols-4 lg:gap-6">
                <div className="border-t border-line pt-5">
                  <p className="font-display text-[40px] font-bold leading-none text-ink">01</p>
                  <h3 className="mt-3 font-condensed text-[19px] font-semibold leading-tight text-ink">
                    TallyPrime export in
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    The depot&apos;s morning TallyPrime export lands as CSV — batch, SKU, qty on hand, days to
                    expiry. No new system to learn, no migration.
                  </p>
                  <button type="button" onClick={() => setCsvOpen(true)} className={`${btnSecondarySm} mt-4`}>
                    <Upload className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" /> Tally CSV
                  </button>
                </div>
                <div className="border-t border-line pt-5 lg:mt-8">
                  <p className="font-display text-[40px] font-bold leading-none text-ink">02</p>
                  <h3 className="mt-3 font-condensed text-[19px] font-semibold leading-tight text-ink">
                    Demand recovery
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    LightGBM recovers demand censored by stockouts, trained on uncensored hours only. Naive DMS
                    averages understate real demand by 7.37% WPE on the FreshRetailNet-50K benchmark.
                  </p>
                </div>
                <div className="border-t border-line pt-5 lg:mt-16">
                  <p className="font-display text-[40px] font-bold leading-none text-ink">03</p>
                  <h3 className="mt-3 font-condensed text-[19px] font-semibold leading-tight text-ink">
                    Range forecast q10 / q50 / q90
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    Three non-crossing quantile models forecast the range, not a point — the downside (q10), the
                    likely (q50), the upside (q90). Shocks scale the range: monsoon 0.72×, hartal 0.55×, Eid
                    1.35×.
                  </p>
                </div>
                <div className="border-t border-line pt-5 lg:mt-24">
                  <p className="font-display text-[40px] font-bold leading-none text-ink">04</p>
                  <h3 className="mt-3 font-condensed text-[19px] font-semibold leading-tight text-ink">
                    MILP plus guards
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    SciPy HiGHS MILP maximises expected net contribution under strict stock conservation, a 60%
                    q10 floor and a 2-hour cutoff buffer. Unprofitable moves are blocked, explicitly.
                  </p>
                </div>
              </div>
              <div className="mt-12">
                <button
                  type="button"
                  onClick={() => setView('audit')}
                  className="tactile inline-flex items-center gap-2 border-b-2 border-ink pb-0.5 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-ink hover:text-sub"
                >
                  Read the evidence <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </section>

            {/* Chapter 05 — Shock test, the map chapter. Beat map
                full-bleed; monsoon / hartal as the story. Guards as mono
                annotations. The shock control lives on the board above;
                this chapter reads the same live state. */}
            <section aria-label="Shock test" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="05"
                kicker="Shock test"
                title={<>When the weather turns.</>}
                note="Monsoon rain cuts demand and slows every route. The solver blocks the risky beats and protects van margin — change the shock on the board and the map follows."
              />
              <Reveal className="mt-10" delay={100}>
                <RouteMap batch={batch} allocations={allocs} selectedOutletId={selectedOutletId} />
              </Reveal>
              <div className="mt-8 grid gap-5 sm:grid-cols-3">
                <div className="border-t border-line pt-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                    Guard 01 — 2-hour cutoff buffer
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    Vans must arrive 120 minutes before store cutoff. A route that misses the buffer is blocked
                    automatically — no human override in the morning rush.
                  </p>
                </div>
                <div className="border-t border-line pt-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                    Guard 02 — 60% q10 floor
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    Downside sell-through below 60% blocks the move. A transfer that destroys margin is worse
                    than holding stock at the depot.
                  </p>
                </div>
                <div className="border-t border-line pt-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                    Live shock — {SHOCKS[shock].label}
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    {SHOCKS[shock].badge}. {SHOCKS[shock].note}
                  </p>
                </div>
              </div>
            </section>

            {/* Chapter 06 — The math, the chart. Quantile bands drawn, not
                carded. Full citation in small mono. */}
            <section aria-label="The math" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="06"
                kicker="The math"
                title={<>The range, not the point.</>}
                note="Naive DMS averages are censored by stockouts. The recovered P50 beats them — and the q10 downside decides whether a van moves at all."
              />
              <Reveal className="mt-10" delay={100}>
                <QuantileChart allocations={allocs} />
              </Reveal>
              <p className="mt-8 max-w-[72ch] font-mono text-[11px] leading-relaxed text-muted">
                FreshRetailNet-50K — Dingdong-Inc, CC BY 4.0, 4.5M train + 350K eval = 4.85M rows, arXiv:2505.16319
                · Mostafiz et al., KUET, Oct 2026, Cleaner Engineering and Technology 34, 101310 · WPE −7.37% →
                0.57–2.58% · stockout 26% by 20:00
              </p>
            </section>

            {/* Chapter 07 — Market, editorial numerals. One numeral per
                line, big, left-aligned. No chart-card grid. */}
            <section aria-label="The market" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="07"
                kicker="The market"
                title={<>The scale of the waste.</>}
                note="The depot problem is a national problem. The numbers below are the market BatchBachao is built for."
              />
              <div className="mt-12">
                <div className="grid items-baseline gap-2 border-t border-line py-6 sm:grid-cols-12">
                  <p className="font-display text-[clamp(56px,8vw,104px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    <CountUp value={34} />%
                  </p>
                  <p className="font-condensed text-[20px] font-semibold leading-tight text-ink sm:col-span-5">
                    of food is lost or wasted
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">
                    CPD / World Bank, Sep 2025
                  </p>
                </div>
                <div className="grid items-baseline gap-2 border-t border-line py-6 sm:grid-cols-12">
                  <p className="font-display text-[clamp(56px,8vw,104px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    ~<CountUp value={4} />%
                  </p>
                  <p className="font-condensed text-[20px] font-semibold leading-tight text-ink sm:col-span-5">
                    of GDP
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">
                    CPD / World Bank, Sep 2025
                  </p>
                </div>
                <div className="grid items-baseline gap-2 border-t border-line py-6 sm:grid-cols-12">
                  <p className="font-display text-[clamp(56px,8vw,104px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    ~<CountUp value={13} />%
                  </p>
                  <p className="font-condensed text-[20px] font-semibold leading-tight text-ink sm:col-span-5">
                    of greenhouse-gas emissions
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">
                    CPD / World Bank, Sep 2025
                  </p>
                </div>
                <div className="grid items-baseline gap-2 border-t border-line py-6 sm:grid-cols-12">
                  <p className="font-display text-[clamp(56px,8vw,104px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    <CountUp value={4.5} decimals={1} />m
                  </p>
                  <p className="font-condensed text-[20px] font-semibold leading-tight text-ink sm:col-span-5">
                    mudi dokans — 98% of retail
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">
                    Industry estimate, 2020–2021
                  </p>
                </div>
                <div className="grid items-baseline gap-2 border-y border-line py-6 sm:grid-cols-12">
                  <p className="font-display text-[clamp(32px,4.2vw,60px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    $4.8bn → $5.8bn
                  </p>
                  <p className="font-condensed text-[20px] font-semibold leading-tight text-ink sm:col-span-5">
                    FMCG market by 2030
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">CPD citing BIDA</p>
                </div>
              </div>
            </section>

            {/* Chapter 08 — The challan, the ticket. The one tactile
                moment: perforation, stamp, the live totals. The full
                challan lives on its own view. */}
            <section aria-label="The challan" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="08"
                kicker="The challan"
                title={<>The paper that proves it.</>}
                note="The SR leaves the depot with a printed loadsheet, not a dashboard. This is the ticket — the same numbers the board approved, in Bangla, on paper."
              />
              <Reveal className="mt-10" delay={100}>
                <div className="ticket-in relative mx-auto max-w-[720px] overflow-hidden rounded-[18px] border border-board-line bg-board-panel">
                  <div className="px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-banglaDisplay text-[22px] font-semibold leading-[1.05] text-ink">
                          ডেইলি এসআর লোডশিট / চালান
                        </p>
                        <p className="mt-2 font-mono text-[11px] text-muted">
                          {batch.depotName} ({batch.depotId}) · {batch.skuName}
                        </p>
                      </div>
                      <span
                        key={currentApproval}
                        className={`stamp stamp-in px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] ${
                          currentApproval === 'pending'
                            ? 'text-muted'
                            : currentApproval === 'approved'
                              ? 'text-ink'
                              : 'text-ok'
                        }`}
                      >
                        {currentApproval === 'pending'
                          ? 'Draft'
                          : currentApproval === 'approved'
                            ? 'Approved'
                            : 'Dispatched'}
                      </span>
                    </div>
                    <div className="mt-5">
                      {allocs.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-baseline justify-between gap-3 border-t border-line py-2.5"
                        >
                          <div className="min-w-0">
                            <span className="font-bangla font-semibold text-ink">{r.nameBn}</span>{' '}
                            <span className="text-[13px] text-muted">{r.nameEn}</span>
                            <span className="ml-2 font-mono text-[11px] text-faint">
                              {r.beat} · ETA {r.etaLabel}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink">
                            {r.decision.startsWith('BLOCK') ? 'স্থগিত' : `${r.reg + r.clr} pcs`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="relative border-t-2 border-dashed border-line px-5 py-4 sm:px-7">
                    <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-page" aria-hidden="true" />
                    <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-page" aria-hidden="true" />
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="section-label">Challan no</p>
                        <div className="mt-2 flex items-center gap-2">
                          <FlapTiles value={batch.id} size="xs" />
                          <span className="whitespace-nowrap font-mono text-xs text-muted">/ {formatSnapshotDate(SNAPSHOT_DATE)}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="section-label">Challan total · Trade Price</p>
                        <p className="mt-2 font-mono text-[27px] font-bold leading-none tabular-nums text-ink">
                          <span className="money-cur text-[0.7em]">৳</span>
                          {challanTotals.value.toLocaleString('en-IN')}
                        </p>
                        <p className="mt-2 font-mono text-[11px] text-muted">
                          {challanTotals.packs} packs · {summary.moved} dispatched · {heldAtDepot} held at depot
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setView('challan')}
                  className="tactile inline-flex items-center gap-2 border-b-2 border-ink pb-0.5 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-ink hover:text-sub"
                >
                  Open the full challan <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </section>

            {/* Chapter 09 — Business, a rate card. Pricing as ledger
                lines, not pricing cards. */}
            <section aria-label="Business" className="border-b border-line py-16 sm:py-24">
              <ChapterHead
                index="09"
                kicker="Business"
                title={<>Priced like a ledger.</>}
                note="Two tiers, no per-seat maze. The depot pays for the hub; the brand pays for the network."
              />
              <div className="mt-12">
                <div className="grid items-baseline gap-2 border-t border-line py-6 sm:grid-cols-12">
                  <p className="font-condensed text-[22px] font-semibold leading-tight text-ink sm:col-span-5">
                    Regional Hub SaaS
                  </p>
                  <p className="font-mono text-[clamp(20px,3vw,28px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    Tk 25,000–60,000
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">per hub / month</p>
                </div>
                <div className="grid items-baseline gap-2 border-t border-line py-6 sm:grid-cols-12">
                  <p className="font-condensed text-[22px] font-semibold leading-tight text-ink sm:col-span-5">
                    Enterprise Brand Tier
                  </p>
                  <p className="font-mono text-[clamp(20px,3vw,28px)] font-bold leading-none tabular-nums text-ink sm:col-span-4">
                    Tk 1.5–3.0 lakh
                  </p>
                  <p className="font-mono text-[11px] text-muted sm:col-span-3 sm:text-right">
                    per brand / month + optional 5% gainshare
                  </p>
                </div>
                <div className="grid items-baseline gap-2 border-y border-line py-6 sm:grid-cols-12">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink sm:col-span-5">
                    Pilot hypothesis — not a market fact
                  </p>
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-muted sm:col-span-7">
                    35–50% write-off cut · 3.5–4.5% margin uplift — to be measured in the pilot, not promised.
                  </p>
                </div>
              </div>
            </section>

            {/* Chapter 10 — SDG 12.3 + audit log, the final composition. */}
            <section aria-label="SDG 12.3 and audit log" className="py-16 sm:py-24">
              <ChapterHead
                index="10"
                kicker="Why it matters"
                title={<>Halve it by 2030.</>}
                note="UN SDG Target 12.3: halve food loss at retail by 2030. Every pack BatchBachao moves before expiry is a pack that never becomes waste."
              />
              <div className="mt-12 grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <p className="font-display text-[clamp(96px,16vw,220px)] font-bold leading-[0.85] tracking-[-0.02em] text-ink">
                    12.3
                  </p>
                  <p className="mt-4 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-muted">
                    SDG Target 12.3 — food loss at retail
                  </p>
                </div>
                <div className="lg:col-span-7 lg:pt-8">
                  <p className="font-condensed text-[clamp(24px,3vw,32px)] font-semibold leading-[1.15] text-ink">
                    At {SCALE_MODES[scaleMode].label.toLowerCase()} scale, this morning&apos;s board diverts{' '}
                    {summary.scaledKg.toLocaleString('en-IN')} kg — about{' '}
                    {summary.scaledCo2.toLocaleString('en-IN')} kg CO₂e — and recovers ৳
                    {summary.scaledRecovery.toLocaleString('en-IN')}.
                  </p>
                  <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-muted">
                    The pilot runs in Dhaka and Sylhet. The network model covers 100 depots across 8 divisions.
                    The math is the same at every scale — only the van count changes.
                  </p>
                </div>
              </div>

              {/* Audit log — mono 12px flap-change records, timestamp muted,
                  newest first, max 8 rows, 200ms fade on append. */}
              <div className="mt-16">
                <SectionHeader
                  label="Audit log"
                  right={<span className="font-mono text-[11px] text-muted">8 rows · newest first</span>}
                />
                <ul className="mt-3">
                  {auditTrail.slice(0, 8).map((entry) => {
                    const { time, note } = splitAuditEntry(entry);
                    return (
                      <li
                        key={entry}
                        className="log-in flex flex-wrap items-baseline gap-x-2 border-b border-line py-2.5 font-mono text-xs last:border-b-0"
                      >
                        {time && <span className="font-semibold tabular-nums text-muted">{time}</span>}
                        <span className="text-faint" aria-hidden="true">
                          →
                        </span>
                        <span className="leading-relaxed text-sub">{note}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          </div>
        )}

        {view === 'simulator' && (
          <div className="py-16 sm:py-24">
            <Reveal>
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-xs font-bold tabular-nums text-signal">W-1</span>
                <span className="section-label">What-If Bench</span>
              </div>
              <h2 className="mt-4 font-display text-[clamp(48px,7vw,120px)] font-bold uppercase leading-[0.95] tracking-[-0.02em] text-ink">
                Change one number. Watch the solver flinch.
              </h2>
              <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-muted">
                Calibrated live to <strong className="font-semibold text-ink">{batch.skuName}</strong> (TP ৳
                {batch.tpBdt}, DP ৳{batch.dpBdt}, handling ৳3/pack). Move a slider — the decision, the split and
                the recovery all recompute.
              </p>
            </Reveal>
            <div className="mt-12 grid gap-12 lg:grid-cols-12">
              <Reveal className="lg:col-span-5" delay={100}>
                <p className="section-label">Inputs</p>
                <div className="mt-3">
                  {sliders.map((s) => (
                    <div key={s.id} className="border-t border-line py-4 first:border-t-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <label htmlFor={s.id} className="font-condensed text-[16px] font-semibold text-ink">
                          {s.label}
                        </label>
                        <span className="font-mono text-sm tabular-nums text-ink">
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
                        className="mt-3 w-full"
                      />
                    </div>
                  ))}
                </div>
              </Reveal>
              <Reveal className="lg:col-span-7" delay={200}>
                <p className="section-label">Solver decision output</p>
                <p className="mt-4">
                  <Taka value={labOut.deltaPi} className="text-[clamp(48px,7vw,88px)] leading-none" />
                </p>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                  Net recovery delta · What-If
                </p>
                <div className="mt-6">
                  <StatusDot decision={labOut.decision as DecisionType} />
                </div>
                <div className="mt-6 border-t border-line">
                  <LabelValueRow label="Regular (x*)" value={`${labOut.xReg} pcs`} />
                  <LabelValueRow label="Clearance (z*)" value={`${labOut.zClr} pcs`} />
                  <LabelValueRow label="q10 sell-through" value={`${labOut.downPct}%`} />
                </div>
                <p className="mt-6 max-w-[56ch] text-[16px] leading-relaxed text-muted">{labOut.reason}</p>
                <p className="mt-4 font-mono text-[11px] text-faint">
                  Active shock: {SHOCKS[shock].label} ({SHOCKS[shock].mult}x) · change it on the board — the
                  bench follows
                </p>
                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => setView('dispatch')}
                    className="tactile inline-flex items-center gap-2 border-b-2 border-ink pb-0.5 font-condensed text-[15px] font-semibold uppercase tracking-[1.5px] text-ink hover:text-sub"
                  >
                    Back to the board <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
              </Reveal>
            </div>
          </div>
        )}

        {view === 'audit' && (
          <div className="py-16 sm:py-24">
            <Reveal>
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-xs font-bold tabular-nums text-signal">E-1</span>
                <span className="section-label">Evidence</span>
              </div>
              <h2 className="mt-4 font-display text-[clamp(48px,7vw,120px)] font-bold uppercase leading-[0.95] tracking-[-0.02em] text-ink">
                Not an AI wrapper.
              </h2>
              <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
                <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">
                  Why BatchBachao is not an AI wrapper — grounded in{' '}
                  <strong className="font-semibold text-ink">Dingdong-Inc/FreshRetailNet-50K</strong> (CC BY
                  4.0, 4.5M train + 350K eval = 4.85M rows, <code>arXiv:2505.16319</code>) and KUET&apos;s
                  Oct 2026 perishable clearance framework (
                  <em>Cleaner Engineering &amp; Technology</em> 34, 101310).
                </p>
                <button type="button" onClick={() => setAuditOpen(true)} className={btnSecondary}>
                  <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> View AI Audit
                </button>
              </div>
            </Reveal>
            <Reveal className="mt-12" delay={100}>
              <AuditCharts />
            </Reveal>
            <div className="mt-16">
              <div className="grid gap-4 border-t border-line py-6 sm:grid-cols-12">
                <p className="font-display text-[40px] font-bold leading-none text-ink sm:col-span-2">01</p>
                <div className="sm:col-span-10">
                  <p className="section-label">Stage 01 · Imputation</p>
                  <h3 className="mt-2 font-condensed text-[22px] font-semibold text-ink">LightGBM Censored Recovery</h3>
                  <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted">
                    Trained strictly on uncensored hours (<code>hours_stock_status == 0</code>). Reconstructs
                    OOS demand monotonically via <code>max(y_obs, f_imp(z))</code>.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 border-t border-line py-6 sm:grid-cols-12">
                <p className="font-display text-[40px] font-bold leading-none text-ink sm:col-span-2">02</p>
                <div className="sm:col-span-10">
                  <p className="section-label">Stage 02 · Uncertainty</p>
                  <h3 className="mt-2 font-condensed text-[22px] font-semibold text-ink">Non-Crossing Quantiles + Shocks</h3>
                  <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted">
                    Three quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh shock
                    multipliers <code>[0.50, 2.00]</code> over remaining DTE.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 border-y border-line py-6 sm:grid-cols-12">
                <p className="font-display text-[40px] font-bold leading-none text-ink sm:col-span-2">03</p>
                <div className="sm:col-span-10">
                  <p className="section-label">Stage 03 · Optimization</p>
                  <h3 className="mt-2 font-condensed text-[22px] font-semibold text-ink">SciPy HiGHS Dual-Channel MILP</h3>
                  <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted">
                    Maximizes expected net contribution under strict stock conservation and 2-hour cutoff
                    buffers—issuing explicit blocks on unprofitable moves.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'challan' && (
          <div className="py-16 sm:py-24">
            <Reveal>
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-xs font-bold tabular-nums text-signal">C-1</span>
                <span className="section-label">The challan</span>
              </div>
              <h2 className="mt-4 font-banglaDisplay text-[clamp(40px,6vw,88px)] font-semibold leading-[1.05] text-ink">
                ডেইলি এসআর লোডশিট / চালান
              </h2>
              <p className="mt-4 font-mono text-[11px] text-muted">
                {batch.depotName} ({batch.depotId}) · {batch.skuName} · Batch {batch.id} · Expires{' '}
                {batch.expDate}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                  মূসক ৬.৭ Ready
                </span>
                <span className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                  {currentApproval === 'pending'
                    ? 'খসড়া / DRAFT'
                    : currentApproval === 'approved'
                      ? 'অনুমোদিত / APPROVED'
                      : 'ডিসপ্যাচড / DISPATCHED'}
                </span>
              </div>
            </Reveal>
            <div className="mt-8 flex flex-wrap items-center gap-2 print:hidden">
              <button type="button" onClick={copyBanglaChallan} className={btnSecondary}>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Copy Bangla
              </button>
              <button type="button" onClick={() => window.print()} className={printPill}>
                <Printer className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" /> Print Challan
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

            {/* Ticket stub — board panel, 18px radius; the totals sit below
                a dashed perforation; signature line at the foot. */}
            <Reveal className="mt-8" delay={100}>
              <div className="ticket-in relative overflow-x-auto rounded-[18px] border border-board-line bg-board-panel">
                <table className="w-full text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="px-5 py-3 font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-muted">
                        দোকান / Outlet
                      </th>
                      <th className="px-4 py-3 font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-muted">
                        বিট ও সময় (ETA)
                      </th>
                      <th className="px-4 py-3 text-right font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-muted">
                        নিয়মিত
                      </th>
                      <th className="px-4 py-3 text-right font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-muted">
                        ক্লিয়ারেন্স
                      </th>
                      <th className="px-4 py-3 font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-muted">
                        ট্রেড অফার
                      </th>
                      <th className="px-5 py-3 text-right font-condensed text-[13px] font-semibold uppercase tracking-[2.5px] text-muted">
                        নিট উদ্ধার
                      </th>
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
                          <div className="text-[13px] text-muted">{r.nameEn}</div>
                        </td>
                        <td className="px-4 py-3 text-[13px]">
                          {r.beat} · <span className="font-mono">{r.etaLabel}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums">{r.reg}</td>
                        <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums text-ink">
                          {r.clr}
                        </td>
                        <td className="px-4 py-3 text-[13px]">{r.offer}</td>
                        <td
                          className={`px-5 py-3 text-right font-mono text-sm font-semibold tabular-nums ${
                            r.decision.startsWith('BLOCK') ? 'text-cancel' : 'text-ok'
                          }`}
                        >
                          {r.decision.startsWith('BLOCK') ? 'স্থগিত (BLOCKED)' : <Taka value={r.recovery} />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="relative border-t-2 border-dashed border-line px-5 py-4">
                  <span className="absolute -left-3 -top-3 hidden h-6 w-6 rounded-full bg-page sm:block" aria-hidden="true" />
                  <span className="absolute -right-3 -top-3 hidden h-6 w-6 rounded-full bg-page sm:block" aria-hidden="true" />
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="section-label">Challan no</p>
                      <div className="mt-2 flex items-center gap-2">
                        <FlapTiles value={batch.id} size="xs" />
                        <span className="whitespace-nowrap font-mono text-xs text-muted">/ {formatSnapshotDate(SNAPSHOT_DATE)}</span>
                      </div>
                      <span
                        key={currentApproval}
                        className={`stamp stamp-in mt-4 px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] ${
                          currentApproval === 'pending'
                            ? 'text-muted'
                            : currentApproval === 'approved'
                              ? 'text-ink'
                              : 'text-ok'
                        }`}
                      >
                        {currentApproval === 'pending'
                          ? 'Draft'
                          : currentApproval === 'approved'
                            ? 'Approved'
                            : 'Dispatched'}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="section-label">Challan total · Trade Price</p>
                      <div className="mt-2 flex items-start justify-end gap-2">
                        <span className="font-mono text-[27px] font-bold leading-none text-muted">৳</span>
                        <FlapTiles value={challanTotals.value.toLocaleString('en-IN')} size="sm" />
                      </div>
                    </div>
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
                      value={<Taka value={summary.recovery} signed={false} className="text-base" />}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-8 border-t border-line px-5 py-4 text-xs text-muted">
                  <div className="border-t border-line pt-2">Depot Supervisor Signature &amp; Seal</div>
                  <div className="border-t border-line pt-2 text-right">
                    Sales Representative (SR) Receipt Signature
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        )}
      </main>

      {/* Footer — every view ends here, never in a void. Big wordmark,
          repo + demo links, snapshot line. */}
      <footer className="border-t border-line print:hidden">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-10">
          <p className="font-display text-[clamp(44px,9vw,120px)] font-bold uppercase leading-[0.9] tracking-[-0.02em] text-ink">
            BatchBachao
          </p>
          <div className="mt-8 flex flex-wrap items-baseline justify-between gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[12px]">
              <a
                href="https://github.com/rafsan-j/batchbachao"
                target="_blank"
                rel="noopener noreferrer"
                className="tactile text-ink underline decoration-line underline-offset-4 hover:text-sub"
              >
                GitHub — rafsan-j/batchbachao
              </a>
              <a
                href="https://batchbachao-eight.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="tactile text-ink underline decoration-line underline-offset-4 hover:text-sub"
              >
                Live demo — batchbachao-eight.vercel.app
              </a>
            </div>
            <p className="font-mono text-[11px] text-faint">
              Snapshot {SNAPSHOT_DATE} · {formatHeaderDate(SNAPSHOT_DATE)} · Static mockup — no backend
            </p>
          </div>
          <p className="mt-4 font-mono text-[11px] text-muted">BatchBachao · Aethermind 2026 · SDG 12.3</p>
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
