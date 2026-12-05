'use client';

import dynamic from 'next/dynamic';
import AiAuditDrawer from '@/components/AiAuditDrawer';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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

// ---- UI primitives (v4: Solari Departure Board, report §7) ----
// ONE accent: signal yellow #F6C12E — the 6px top strip, the clock, the
// featured map route, the single PRINT pill, and 2px selected-row rules
// only. Yellow is NEVER a button fill anywhere else: the primary action
// is ink (#EDEBE4) on board, secondary is a hairline outline.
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
 * Motion discipline (§7): the flap fall (0.42s, stagger 22ms/cell) runs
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
            {/* Featured batch — full-width board panel (#0B0C0E, 18px radius,
                1px #23262C). Batch code in 30x46px flap tiles (animated on
                first paint / batch change); total in 27px flap tiles
                (animated when the total changes); status word fixed right. */}
            <section aria-label="Featured batch" className="mt-8">
              <div className="rounded-[18px] border border-board-line bg-board-panel">
                <div className="p-5 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div key={batch.id}>
                      <FlapTiles value={batch.id} animate />
                    </div>
                    <div className="text-right">
                      <p className="section-label">Status</p>
                      <p
                        className={`mt-1 font-condensed text-[20px] font-semibold uppercase leading-none tracking-[1.5px] ${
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
                      </p>
                    </div>
                  </div>
                  <h1 className="mt-5 font-display text-[28px] font-extrabold leading-none text-ink">
                    {batch.skuName}
                  </h1>
                  <p className="mt-2 font-bangla text-[15px] leading-snug text-muted">
                    {cityBn} · {batch.depotName}
                  </p>
                  <p className="mt-2 font-mono text-xs text-muted">
                    {batch.id} · {batch.depotId} · Expires {batch.expDate} · {dte}d to expiry · MRP ৳
                    {batch.mrpBdt} / TP ৳{batch.tpBdt}
                  </p>

                  <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-t border-line pt-6">
                    <div>
                      <p className="section-label">Net recovery · {SCALE_MODES[scaleMode].label}</p>
                      <div className="mt-3 flex items-start gap-2" key={String(summary.scaledRecovery)}>
                        <span className="font-mono text-[27px] font-bold leading-none text-muted">৳</span>
                        <FlapTiles value={summary.scaledRecovery.toLocaleString('en-IN')} size="sm" animate />
                      </div>
                      <p className="mt-2 font-mono text-[11px] text-faint">
                        Single batch · {SCALE_MODES[scaleMode].label}
                      </p>
                    </div>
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
                  <p className="mt-3 font-mono text-[11px] text-faint">
                    Round 1 static — live LightGBM + SciPy MILP activates Dec 11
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

                  <div className="mt-5 grid gap-5 border-t border-line pt-5 lg:grid-cols-3">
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
                </div>
              </div>
            </section>

            {/* Board grid — decision table 8 cols / map 4 cols on laptop;
                stacked on phone (table, map, demand, log). */}
            <div className="mt-12 grid gap-6 lg:grid-cols-12">
              <section aria-label="Per-outlet decisions" className="lg:col-span-8">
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
                          {group.map((a) => {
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
                                className={`group relative min-h-[48px] cursor-pointer border-t border-line px-4 py-2.5 hover:bg-board lg:min-h-[52px] lg:px-5 ${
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
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] text-faint">
                    Tap a row to inspect its rationale · {summary.moved} / {batch.qtyOnHand} pcs moved
                  </p>
                  <button type="button" onClick={() => setCsvOpen(true)} className={btnSecondarySm}>
                    <Upload className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" /> Tally CSV
                  </button>
                </div>
              </section>

              <div className="space-y-6 lg:col-span-4">
                <section aria-label="Beat map">
                  <SectionHeader label="Beat map" />
                  <div className="mt-3 rounded-md border border-line bg-panel p-4 sm:p-5">
                    <RouteMap batch={batch} allocations={allocs} selectedOutletId={selectedOutletId} />
                  </div>
                </section>
                <section aria-label="Recovered demand">
                  <SectionHeader label="Recovered demand" />
                  <div className="mt-3 rounded-md border border-line bg-panel p-4 sm:p-5">
                    <QuantileChart allocations={allocs} />
                  </div>
                </section>
              </div>
            </div>

            {/* Audit log — mono 12px flap-change records, timestamp muted,
                newest first, max 8 rows, 200ms fade on append. */}
            <section aria-label="Audit log" className="mt-12">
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
            </section>
          </div>
        )}

        {view === 'simulator' && (
          <div>
            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[28px] font-extrabold uppercase leading-none text-ink">
                What-If Bench
              </h2>
            </div>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Calibrated live to <strong className="font-semibold text-ink">{batch.skuName}</strong> (TP ৳
              {batch.tpBdt}, DP ৳{batch.dpBdt}, handling ৳3/pack).
            </p>
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="rounded-md border border-line bg-panel p-5 sm:p-6 lg:col-span-5">
                <p className="section-label">Inputs</p>
                <div className="mt-3">
                  {sliders.map((s) => (
                    <div key={s.id} className="border-t border-line py-3 first:border-t-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <label htmlFor={s.id} className="font-condensed text-[15px] font-semibold text-ink">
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
              <div className="rounded-md border border-line bg-panel p-5 sm:p-6 lg:col-span-7">
                <p className="section-label">Solver decision output</p>
                <p className="mt-3">
                  <Taka value={labOut.deltaPi} className="text-[40px] leading-none" />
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
                <p className="mt-4 text-[14px] leading-relaxed text-muted">{labOut.reason}</p>
                <p className="mt-3 font-mono text-[11px] text-faint">
                  Active shock: {SHOCKS[shock].label} ({SHOCKS[shock].mult}x)
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'audit' && (
          <div>
            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[28px] font-extrabold uppercase leading-none text-ink">
                Evidence
              </h2>
            </div>
            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-3xl">
                <p className="text-[14px] leading-relaxed text-muted">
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
            <div className="mt-6 rounded-md border border-line bg-panel p-5 sm:p-6">
              <AuditCharts />
            </div>
            <div className="mt-6">
              <div className="border-t border-line py-4 first:border-t-0">
                <p className="section-label">Stage 01 · Imputation</p>
                <h3 className="mt-1 font-condensed text-[18px] font-semibold text-ink">LightGBM Censored Recovery</h3>
                <p className="mt-1 max-w-3xl text-[14px] leading-relaxed text-muted">
                  Trained strictly on uncensored hours (<code>hours_stock_status == 0</code>). Reconstructs
                  OOS demand monotonically via <code>max(y_obs, f_imp(z))</code>.
                </p>
              </div>
              <div className="border-t border-line py-4">
                <p className="section-label">Stage 02 · Uncertainty</p>
                <h3 className="mt-1 font-condensed text-[18px] font-semibold text-ink">Non-Crossing Quantiles + Shocks</h3>
                <p className="mt-1 max-w-3xl text-[14px] leading-relaxed text-muted">
                  Three quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh shock
                  multipliers <code>[0.50, 2.00]</code> over remaining DTE.
                </p>
              </div>
              <div className="border-t border-line py-4">
                <p className="section-label">Stage 03 · Optimization</p>
                <h3 className="mt-1 font-condensed text-[18px] font-semibold text-ink">SciPy HiGHS Dual-Channel MILP</h3>
                <p className="mt-1 max-w-3xl text-[14px] leading-relaxed text-muted">
                  Maximizes expected net contribution under strict stock conservation and 2-hour cutoff
                  buffers—issuing explicit blocks on unprofitable moves.
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'challan' && (
          <div>
            <div className="mt-8 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-banglaDisplay text-[28px] font-semibold leading-[1.05] text-ink">
                  ডেইলি এসআর লোডশিট / চালান
                </h2>
                <p className="mt-2 font-mono text-[11px] text-muted">
                  {batch.depotName} ({batch.depotId}) · {batch.skuName} · Batch {batch.id} · Expires{' '}
                  {batch.expDate}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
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
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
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
            </div>

            {/* Ticket stub — board panel, 18px radius; the totals sit below
                a dashed perforation; signature line at the foot. */}
            <div className="mt-6 overflow-x-auto rounded-[18px] border border-board-line bg-board-panel">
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
              <div className="border-t-2 border-dashed border-line px-5 py-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="section-label">Challan no</p>
                    <div className="mt-2 flex items-center gap-2">
                      <FlapTiles value={batch.id} size="xs" />
                      <span className="font-mono text-xs text-muted">/ {formatSnapshotDate(SNAPSHOT_DATE)}</span>
                    </div>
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
          </div>
        )}
      </main>

      {/* Footer — every view ends here, never in a void. */}
      <footer className="mx-auto mt-16 w-full max-w-[1280px] border-t border-line px-4 py-6 sm:px-10 print:hidden">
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
