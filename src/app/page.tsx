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
  loading: () => <div className="flex h-[260px] items-center justify-center rounded-lg border border-line bg-muted text-xs text-faint">Loading Quantile Chart...</div>,
});
const AuditCharts = dynamic(() => import('@/components/AuditCharts'), {
  ssr: false,
  loading: () => <div className="flex h-[260px] items-center justify-center rounded-lg border border-line bg-muted text-xs text-faint">Loading FreshRetailNet-50K Benchmarks...</div>,
});
const CsvImportModal = dynamic(() => import('@/components/CsvImportModal'), { ssr: false });

const RouteMap = dynamic(() => import('@/components/RouteMap'), {
  ssr: false,
  loading: () => <div className="flex h-[360px] items-center justify-center bg-muted text-xs text-faint">Loading 8-Division Bangladesh Beat Map...</div>,
});

// ---- UI primitives (Agentman App Styleguide) ----
// One button system: primary = Burnt Peach, secondary = bordered surface.
// One badge system: STATUS_BADGE maps each solver decision to one semantic colour.
const btnPrimary =
  'tactile inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover';
const btnSecondary =
  'tactile inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-muted';
const btnSecondarySm =
  'tactile inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-grey hover:bg-muted';

const STATUS_BADGE: Record<DecisionType, string> = {
  ALLOCATE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  'DUAL-CHANNEL CLEAR': 'border-blue-200 bg-blue-50 text-blue-800',
  'BLOCK MOVE': 'border-red-200 bg-red-50 text-red-800',
  'BLOCKED: CUTOFF MISSED': 'border-amber-200 bg-amber-50 text-amber-800',
};

// q10 sell-through bar colour — same semantic colour as the decision badge.
const Q10_BAR: Record<DecisionType, string> = {
  ALLOCATE: 'bg-emerald-600',
  'DUAL-CHANNEL CLEAR': 'bg-blue-600',
  'BLOCK MOVE': 'bg-red-600',
  'BLOCKED: CUTOFF MISSED': 'bg-amber-600',
};

function StatusBadge({ decision }: { decision: DecisionType }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${STATUS_BADGE[decision]}`}
    >
      {decision}
    </span>
  );
}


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

  // What-If Lab state
  const [labQty, setLabQty] = useState(140);
  const [labDte, setLabDte] = useState(2);
  const [labP50, setLabP50] = useState(95);
  const [labRet, setLabRet] = useState(60);
  const [labDisc, setLabDisc] = useState(10);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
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

  const currentApproval: ApprovalStatus = approvals[batch.id] || 'pending';

  function advanceApproval() {
    const next: ApprovalStatus = currentApproval === 'pending' ? 'approved' : currentApproval === 'approved' ? 'dispatched' : 'pending';
    setApprovals((prev) => ({ ...prev, [batch.id]: next }));
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setAuditTrail((prev) => [`${stamp} · Supervisor marked ${batch.id} as ${next.toUpperCase()} (${shock}, offset ${departureOffset}m).`, ...prev].slice(0, 8));
    notify(`Batch ${batch.id} marked ${next.toUpperCase()}`);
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

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50 rounded-lg bg-ink px-3.5 py-2.5 text-xs font-medium text-white shadow-sm print:hidden">
          {toast}
        </div>
      )}

      {/* PageHeader — the batch ticket: what is on the van this morning */}
      <header className="border-b border-line bg-surface print:hidden">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold tracking-wide text-primary">MORNING DISPATCH BOARD · 07:00 · {SNAPSHOT_DATE}</p>
              <div className="mt-1 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary font-display text-sm font-extrabold text-white">BB</div>
                <h1 className="font-display text-2xl font-bold leading-tight text-ink">{batch.skuName}</h1>
              </div>
              <p className="mt-1 text-xs text-faint">{batch.id} · {batch.depotName} ({batch.depotId}) · Expires {batch.expDate} · MRP ৳{batch.mrpBdt} / TP ৳{batch.tpBdt}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-lg border border-line bg-muted px-3 py-2 text-center">
                <div className="font-mono text-xl font-bold leading-none text-ink tabular-nums">{batch.dteDays}d</div>
                <div className="mt-0.5 text-[11px] font-medium text-faint">to expiry</div>
              </div>
              <span className={`rounded-lg border-2 px-3 py-2 font-mono text-xs font-bold tracking-wide ${currentApproval === 'pending' ? 'border-amber-600 bg-amber-50 text-amber-800' : currentApproval === 'approved' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-ink bg-muted text-ink'}`}>
                {currentApproval === 'pending' ? 'DRAFT' : currentApproval === 'approved' ? 'APPROVED' : 'DISPATCHED'}
              </span>
              <button type="button" onClick={() => setView('challan')} className={btnPrimary}>
                <Send className="h-3.5 w-3.5" /> Dispatch Challan
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-faint">
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> UN SDG Target 12.3</span>
            <span aria-hidden="true">·</span>
            <span>Category 2.3 FMCG &amp; Retail</span>
            <span aria-hidden="true">·</span>
            <span>Round 1 Static — Live LightGBM + SciPy MILP activates Dec 11</span>
          </div>
        </div>

        {/* PageTabs — the four stations of the board, always visible (no hidden rail nav) */}
        <div className="border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
            <nav className="flex flex-wrap items-center gap-1" aria-label="Board stations">
              {([
                ['dispatch', 'Dispatch Board', Compass],
                ['simulator', 'What-If Bench', SlidersHorizontal],
                ['audit', 'Evidence', Cpu],
                ['challan', 'SR Challan', FileText],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  aria-current={view === key ? 'page' : undefined}
                  className={`tactile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    view === key ? 'bg-primary text-white' : 'text-grey hover:bg-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <div className="inline-flex rounded-lg border border-line bg-muted p-0.5" role="group" aria-label="Demand shock mode">
              {(Object.keys(SHOCKS) as ShockKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setShock(k)}
                  className={`tactile rounded-md px-2.5 py-1 text-xs font-semibold ${shock === k ? 'bg-surface text-ink shadow-sm' : 'text-grey hover:text-ink'}`}
                >
                  {SHOCKS[k].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Today's run — pick a hub, pick a batch. Two cards, separated, never a rail. */}
      <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6">
        <p className="mb-2 font-mono text-[11px] font-semibold tracking-wide text-faint">TODAY&apos;S RUN — PICK A HUB, PICK A BATCH</p>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-line bg-surface p-4 shadow-sm" aria-label="Hub selector">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-grey">8-Division Hub Network</h2>
              <span className="font-mono text-[11px] font-semibold text-emerald-700">BD Wide</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DIVISIONS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => {
                    setCity(d.key);
                    const first = batches.find((b) => b.city === d.key);
                    if (first) setBatchId(first.id);
                    setSelectedOutletId(null);
                  }}
                  className={`tactile inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    city === d.key ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-grey hover:bg-muted'
                  }`}
                >
                  {d.label}
                  {d.pilot && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" title="Pilot hub" />}
                </button>
              ))}
            </div>
          </section>
          <section className="rounded-lg border border-line bg-surface p-4 shadow-sm" aria-label="Expiring batches">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-grey">Expiring Batches (&lt;96h)</h2>
              <span className="font-mono text-[11px] text-grey">{cityBatches.length}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {cityBatches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => { setBatchId(b.id); setSelectedOutletId(null); }}
                  className={`tactile rounded-lg border p-2.5 text-left ${
                    b.id === batch.id ? 'border-primary bg-primary-soft shadow-sm' : 'border-line bg-surface hover:bg-muted'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-ink">{b.skuName}</span>
                    <span className={`shrink-0 font-mono text-[11px] font-semibold ${b.dteDays <= 2 ? 'text-red-600' : 'text-amber-700'}`}>{b.dteDays}d</span>
                  </div>
                  <div className="mt-0.5 flex justify-between font-mono text-[11px] text-faint">
                    <span>{b.id}</span>
                    <span>{b.qtyOnHand} pcs</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Main content — one centred container for every view */}
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4 sm:px-6">


        {view === 'dispatch' && (
          <div>
            {/* Run conditions — departure + scope for this batch only */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 text-xs shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-grey"><Clock className="h-3.5 w-3.5 text-amber-700" /> Van Departure:</span>
                {DEPARTURE_OPTIONS.map((opt) => (
                  <button
                    key={opt.offsetMin}
                    type="button"
                    onClick={() => setDepartureOffset(opt.offsetMin)}
                    className={`tactile rounded-md border px-2 py-1 font-mono text-[11px] font-medium ${
                      departureOffset === opt.offsetMin ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-grey hover:bg-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-faint">SDG 12.3 Scope:</span>
                {(Object.keys(SCALE_MODES) as ScaleKey[]).map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setScaleMode(sk)}
                    className={`tactile rounded-md px-2 py-1 text-[11px] font-semibold ${
                      scaleMode === sk ? 'bg-primary text-white' : 'bg-surface border border-line text-grey hover:bg-muted'
                    }`}
                  >
                    {SCALE_MODES[sk].label}
                  </button>
                ))}
              </div>
            </div>

                        {/* Morning tally — one ledger line, not four KPI cards */}
            <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3 shadow-sm">
              <span className="text-xs font-semibold text-grey">Morning tally</span>
              <span className="text-sm"><strong className="font-mono tabular-nums text-ink">{summary.moved} / {batch.qtyOnHand} pcs</strong> <span className="text-xs text-faint">moved</span></span>
              <span className="text-sm"><strong className="font-mono tabular-nums text-emerald-700">৳{summary.scaledRecovery.toLocaleString()}</strong> <span className="text-xs text-faint">recovered · {SCALE_MODES[scaleMode].label}</span></span>
              <span className="text-sm"><strong className="font-mono tabular-nums text-red-600">{summary.blocked} {summary.blocked === 1 ? 'outlet' : 'outlets'}</strong> <span className="text-xs text-faint">blocked</span></span>
              <span className="text-sm"><strong className="font-mono tabular-nums text-ink">{summary.scaledKg.toLocaleString()} kg</strong> <span className="text-xs text-faint">diverted · ~{summary.scaledCo2.toLocaleString()} kg CO2e</span></span>
              <span className="ml-auto text-xs text-faint">Held at depot: {heldAtDepot} pcs</span>
            </div>

<div className="space-y-4">
              <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-6 py-3 bg-muted">
                  <span className="text-xs font-semibold text-ink">Today&apos;s board — one decision per outlet</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setCsvOpen(true)} className={btnSecondarySm}>
                      <Upload className="h-3 w-3" /> Tally CSV
                    </button>
                    <button
                      type="button"
                      onClick={advanceApproval}
                      className={`tactile inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white ${
                        currentApproval === 'pending' ? 'bg-primary hover:bg-primary-hover' : currentApproval === 'approved' ? 'bg-blue-700 hover:bg-blue-800' : 'bg-ink hover:bg-ink'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {currentApproval === 'pending' ? 'Approve Pick List' : currentApproval === 'approved' ? 'Mark Dispatched' : 'Dispatched ✓'}
                    </button>
                  </div>
                </div>

                <div className="flex-1">
                  {(['ALLOCATE', 'DUAL-CHANNEL CLEAR', 'BLOCK MOVE', 'BLOCKED: CUTOFF MISSED'] as const).map((decision) => {
                    const group = allocs.filter((a) => a.decision === decision);
                    if (group.length === 0) return null;
                    const groupPacks = group.reduce((s, a) => s + a.reg + a.clr, 0);
                    const groupRecovery = group
                      .filter((a) => !a.decision.startsWith('BLOCK'))
                      .reduce((s, a) => s + a.recovery, 0);
                    return (
                      <div key={decision}>
                        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-muted px-4 py-2.5">
                          <StatusBadge decision={decision} />
                          <span className="text-xs font-semibold text-ink">{group.length} {group.length === 1 ? 'outlet' : 'outlets'}</span>
                          <span className="font-mono text-[11px] text-faint">{groupPacks} pcs</span>
                          {!decision.startsWith('BLOCK') && (
                            <span className="ml-auto font-mono text-xs font-semibold text-emerald-700 tabular-nums">+৳{groupRecovery.toLocaleString()}</span>
                          )}
                        </div>
                        {group.map((a) => (
                          <div
                            key={a.id}
                            onClick={() => setSelectedOutletId(a.id)}
                            className={`cursor-pointer border-b border-line px-4 py-3 last:border-b-0 hover:bg-muted ${selectedOutletId === a.id ? 'bg-primary-soft' : ''}`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-ink">{a.nameEn} <span className="font-normal text-xs text-faint">{a.nameBn}</span></div>
                                <div className="mt-0.5 font-mono text-[11px] text-faint">{a.beat} · ETA {a.etaLabel} (Cutoff {a.cutoffLabel})</div>
                                <p className="mt-1 text-xs leading-relaxed text-grey">{a.rationale}</p>
                              </div>
                              <div className="shrink-0 text-right">
                                <div className="font-mono text-sm font-semibold text-ink tabular-nums">Reg {a.reg} · Clr {a.clr}</div>
                                <div className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${a.decision.startsWith('BLOCK') ? 'text-red-600' : 'text-emerald-700'}`}>
                                  {a.decision.startsWith('BLOCK') ? 'BLOCKED' : `+৳${a.recovery.toLocaleString()}`}
                                </div>
                                <div className="mt-0.5 font-mono text-[11px] text-faint">{a.offer}</div>
                              </div>
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                <div className={`h-1.5 rounded-full ${Q10_BAR[a.decision]}`} style={{ width: `${a.q10SellThroughPct}%` }} />
                              </div>
                              <span className="shrink-0 font-mono text-[11px] text-faint">q10 {a.q10SellThroughPct}% · floor 60%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                {/* Supervisor Audit Trail */}
                <div className="border-t border-line bg-muted px-6 py-3">
                  <div className="text-[11px] font-semibold text-grey mb-1">Supervisor Audit Log</div>
                  <ul className="space-y-1 font-mono text-[10px] text-faint">
                    {auditTrail.slice(0, 4).map((entry, idx) => (
                      <li key={idx} className="leading-relaxed">{entry}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
              <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
                <div className="flex items-center justify-between border-b border-line px-6 py-3 bg-muted">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{batch.depotName} → Active Beat Arcs ({city.toUpperCase()})</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-grey">
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-600" />Allocate</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" />Clearance</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-600" />Cutoff</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-600" />Blocked</span>
                  </div>
                </div>
                <RouteMap batch={batch} allocations={allocs} selectedOutletId={selectedOutletId} />
                              </div>
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="font-display text-sm font-bold text-ink">Recovered P50 &amp; q10 Downside Demand vs. Naive Censored DMS</h2>
                      <p className="text-xs text-faint">{SHOCKS[shock].note}</p>
                    </div>
                    <span className="rounded border border-line bg-muted px-2 py-0.5 font-mono text-[11px] text-grey">{SHOCKS[shock].badge}</span>
                  </div>
                  <QuantileChart allocations={allocs} />
                </div>
                <p className="mt-3 border-t border-line pt-3 text-xs text-faint">Largest single allocation: {allocs.reduce((m, a) => (a.reg + a.clr > m.reg + m.clr ? a : m), allocs[0]).nameEn} — {allocs.reduce((m, a) => (a.reg + a.clr > m.reg + m.clr ? a : m), allocs[0]).reg + allocs.reduce((m, a) => (a.reg + a.clr > m.reg + m.clr ? a : m), allocs[0]).clr} pcs assigned.</p>
              </div>
            </div>
            </div>
          </div>
        )}

        {view === 'simulator' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 max-w-4xl">
              <div>
                <h2 className="font-display text-xl font-bold text-ink">Interactive Dual-Channel MILP Economics Lab</h2>
                <p className="mt-1 text-sm text-grey">Calibrated live to <strong>{batch.skuName}</strong> (TP ৳{batch.tpBdt}, DP ৳{batch.dpBdt}, handling ৳3/pack).</p>
              </div>
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-800">
                Active Shock: {SHOCKS[shock].label} ({SHOCKS[shock].mult}x)
              </span>
            </div>
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm lg:col-span-5"><div className="space-y-5">
                {sliders.map((s) => (
                  <div key={s.id}>
                    <div className="flex justify-between text-xs font-semibold text-ink">
                      <label htmlFor={s.id}>{s.label}</label>
                      <span className="font-mono tabular-nums">{s.val}{s.unit}</span>
                    </div>
                    <input id={s.id} type="range" min={s.min} max={s.max} step={s.step} value={s.val} onChange={(e) => s.setter(Number(e.target.value))} className="mt-2 w-full" />
                  </div>
                ))}
              </div>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="text-xs font-medium text-faint">Solver Decision Output</div>
                    <div className="mt-0.5 font-mono text-3xl font-bold text-ink tabular-nums">{labOut.deltaPi >= 0 ? `+৳${labOut.deltaPi.toLocaleString()}` : `-৳${Math.abs(labOut.deltaPi).toLocaleString()}`}</div>
                  </div>
                  <StatusBadge decision={labOut.decision as DecisionType} />
                </div>
                <div className="grid grid-cols-3 gap-4 border-b border-line pb-4 font-mono tabular-nums">
                  <div><div className="font-sans text-xs text-faint">Regular (x*)</div><div className="mt-1 text-lg font-semibold">{labOut.xReg} pcs</div></div>
                  <div><div className="font-sans text-xs text-faint">Clearance (z*)</div><div className="mt-1 text-lg font-semibold text-blue-700">{labOut.zClr} pcs</div></div>
                  <div><div className="font-sans text-xs text-faint">q10 Sell-Through</div><div className="mt-1 text-lg font-semibold text-emerald-700">{labOut.downPct}%</div></div>
                </div>
                <p className="text-xs sm:text-sm text-grey leading-relaxed bg-muted border border-line rounded-lg p-4">{labOut.reason}</p>
              </div>
            </div>
          </div>
        )}

        {view === 'audit' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-3xl">
                <h2 className="font-display text-xl font-bold text-ink">Why BatchBachao Is Not an AI Wrapper</h2>
              <p className="mt-1 text-sm text-grey">Grounded in <strong>Dingdong-Inc/FreshRetailNet-50K</strong> (CC BY 4.0, 4.5M train + 350K eval = 4.85M rows, <code>arXiv:2505.16319</code>) and KUET&apos;s Oct 2026 perishable clearance framework (<em>Cleaner Engineering &amp; Technology</em> 34, 101310).</p>
              </div>
              <button type="button" onClick={() => setAuditOpen(true)} className={btnSecondary}>
                <Cpu className="h-3.5 w-3.5" /> View AI Audit
              </button>
            </div>
            <AuditCharts />
            <div className="grid gap-4 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm space-y-1.5">
                <div className="font-mono font-semibold text-emerald-700">STAGE 01 · IMPUTATION</div>
                <div className="font-display text-sm font-bold text-ink">LightGBM Censored Recovery</div>
                <p className="text-grey leading-relaxed">Trained strictly on uncensored hours (<code>hours_stock_status == 0</code>). Reconstructs OOS demand monotonically via <code>max(y_obs, f_imp(z))</code>.</p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm space-y-1.5">
                <div className="font-mono font-semibold text-blue-700">STAGE 02 · UNCERTAINTY</div>
                <div className="font-display text-sm font-bold text-ink">Non-Crossing Quantiles + Shocks</div>
                <p className="text-grey leading-relaxed">Three quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh shock multipliers <code>[0.50, 2.00]</code> over remaining DTE.</p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm space-y-1.5">
                <div className="font-mono font-semibold text-ink">STAGE 03 · OPTIMIZATION</div>
                <div className="font-display text-sm font-bold text-ink">SciPy HiGHS Dual-Channel MILP</div>
                <p className="text-grey leading-relaxed">Maximizes expected net contribution under strict stock conservation and 2-hour cutoff buffers—issuing explicit blocks on unprofitable moves.</p>
              </div>
            </div>
          </div>
        )}

        {view === 'challan' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
              <div>
                <div className="inline-flex flex-wrap items-center gap-2">
                  <span className="font-display text-xl font-bold text-ink">ডেইলি এসআর লোডশিট / চালান</span>
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">মূসক ৬.৭ Ready</span>
                  <span className="rounded border border-line bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    {currentApproval === 'pending' ? 'খসড়া / DRAFT' : currentApproval === 'approved' ? 'অনুমোদিত / APPROVED' : 'ডিসপ্যাচড / DISPATCHED'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-grey">ডিপো: {batch.depotName} ({batch.depotId}) · পণ্য: {batch.skuName} · ব্যাচ: {batch.id} · মেয়াদ: {batch.expDate}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button type="button" onClick={copyBanglaChallan} className={btnSecondary}>
                  <Copy className="h-3.5 w-3.5" /> Copy Bangla
                </button>
                <button type="button" onClick={() => window.print()} className={btnSecondary}>
                  <Printer className="h-3.5 w-3.5" /> Print Challan
                </button>
                <a href={`https://wa.me/?text=${encodeURIComponent(banglaChallanText)}`} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                  <MessageSquareShare className="h-3.5 w-3.5" /> Send to SR WhatsApp
                </a>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line font-mono text-xs text-grey">
                    <th className="py-2.5 pr-4">দোকান / Outlet</th>
                    <th className="py-2.5 pr-4">বিট ও সময় (ETA)</th>
                    <th className="py-2.5 pr-4 text-right">নিয়মিত</th>
                    <th className="py-2.5 pr-4 text-right">ক্লিয়ারেন্স</th>
                    <th className="py-2.5 pr-4">ট্রেড অফার</th>
                    <th className="py-2.5 text-right">নিট উদ্ধার</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {allocs.map((r) => (
                    <tr key={r.id} className={r.decision.startsWith('BLOCK') ? 'bg-red-50/40 text-faint' : ''}>
                      <td className="py-3 pr-4"><div className="font-semibold text-ink">{r.nameBn}</div><div className="text-xs text-faint">{r.nameEn}</div></td>
                      <td className="py-3 pr-4 text-xs">{r.beat} · <span className="font-mono">{r.etaLabel}</span></td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums">{r.reg}</td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold text-blue-700 tabular-nums">{r.clr}</td>
                      <td className="py-3 pr-4 text-xs">{r.offer}</td>
                      <td className={`py-3 text-right font-mono font-semibold tabular-nums ${r.decision.startsWith('BLOCK') ? 'text-red-600' : 'text-emerald-700'}`}>
                        {r.decision.startsWith('BLOCK') ? 'স্থগিত (BLOCKED)' : `৳${r.recovery.toLocaleString()}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-muted px-4 py-3 text-xs text-grey">
              <span>Dispatched: <strong className="font-mono text-ink">{summary.moved} / {batch.qtyOnHand} pcs</strong> ({summary.kg} kg) · Held at Depot: <strong className="font-mono">{heldAtDepot} pcs</strong></span>
              <span>Projected Net Recovery: <strong className="font-mono text-emerald-700">৳{summary.recovery.toLocaleString()}</strong></span>
            </div>

            {/* Formal Print Signature Strip */}
            <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-grey">
              <div className="border-t border-line pt-2">Depot Supervisor Signature &amp; Seal</div>
              <div className="border-t border-line pt-2 text-right">Sales Representative (SR) Receipt Signature</div>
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
