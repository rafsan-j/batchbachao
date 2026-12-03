'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  FileText,
  Layers,
  MapPin,
  Package,
  TrendingUp,
} from 'lucide-react';
import {
  INITIAL_BATCHES,
  SHOCK_PROFILES,
  computeShockedAllocations,
  type CityKey,
  type ShockKey,
} from '@/data/fixtures';
import BanglaChallanModal from '@/components/BanglaChallanModal';
import AiAuditDrawer from '@/components/AiAuditDrawer';

const RouteMap = dynamic(() => import('@/components/RouteMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[340px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
      Loading Dhaka / Sylhet Route Map...
    </div>
  ),
});

export default function DepotCommandCenter() {
  const [city, setCity] = useState<CityKey>('dhaka');
  const [shock, setShock] = useState<ShockKey>('normal');
  const [selectedBatchId, setSelectedBatchId] = useState<string>(INITIAL_BATCHES[0].batchLotId);
  const [challanOpen, setChallanOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const cityBatches = useMemo(() => INITIAL_BATCHES.filter((b) => b.city === city), [city]);

  const activeBatch = useMemo(() => {
    return cityBatches.find((b) => b.batchLotId === selectedBatchId) || cityBatches[0];
  }, [cityBatches, selectedBatchId]);

  const allocations = useMemo(() => computeShockedAllocations(activeBatch, shock), [activeBatch, shock]);

  const summary = useMemo(() => {
    const moved = allocations.reduce((s, a) => s + a.assignedRegular + a.assignedClearance, 0);
    const recovery = allocations
      .filter((a) => a.decision !== 'BLOCK MOVE')
      .reduce((s, a) => s + a.netRecoveryBdt, 0);
    const blockedCount = allocations.filter((a) => a.decision === 'BLOCK MOVE').length;
    const kgSaved = Math.round(moved * 0.38);
    return { moved, recovery, blockedCount, kgSaved };
  }, [allocations]);

  function handleCityChange(nextCity: CityKey) {
    setCity(nextCity);
    const first = INITIAL_BATCHES.find((b) => b.city === nextCity);
    if (first) setSelectedBatchId(first.batchLotId);
  }

  return (
    <div className="min-h-screen bg-[#F2F5F7] text-[#0F1720]">
      {/* Top Operations Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 font-mono text-sm font-bold text-white">
              BB
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">BatchBachao</span>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                  SDG 12.3 · Round 1 Static Prototype
                </span>
              </div>
              <p className="text-xs text-slate-500">Depot-to-Outlet Pre-Expiry Allocation &amp; Return-Claim Console</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* City Switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {(['dhaka', 'sylhet'] as CityKey[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleCityChange(c)}
                  className={`press-tactile rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                    city === c ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {c} Hub
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCsvNotice('Round 1 Static Preview: Live TallyPrime / SalesLead CSV ingestion activates Dec 11 at 12:00 PM.')}
              className="press-tactile inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
              CSV Drop-In
            </button>

            <button
              type="button"
              onClick={() => setAuditOpen(true)}
              className="press-tactile inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Cpu className="h-3.5 w-3.5 text-emerald-700" />
              AI Audit
            </button>

            <button
              type="button"
              onClick={() => setChallanOpen(true)}
              className="press-tactile inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <FileText className="h-3.5 w-3.5" />
              Bangla SR Challan
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {csvNotice && (
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700">
            <span>{csvNotice}</span>
            <button type="button" onClick={() => setCsvNotice(null)} className="font-semibold text-slate-500 hover:text-slate-900">
              Dismiss
            </button>
          </div>
        )}

        {/* Shock Simulator Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Activity className="h-4 w-4 text-blue-700" />
                Live Bangladesh Demand Shock Simulator
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{SHOCK_PROFILES[shock].note}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SHOCK_PROFILES) as ShockKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setShock(key)}
                  className={`press-tactile rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    shock === key
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {SHOCK_PROFILES[key].label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* KPI Strip */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Batch Net Recovery (ΔΠ)</span>
              <TrendingUp className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              ৳{summary.recovery.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-emerald-700">vs. 40% unrecovered expiry write-off</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Regional Hub Monthly Target</span>
              <Layers className="h-4 w-4 text-blue-700" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">৳4.20 Lakh</div>
            <div className="mt-1 text-xs text-slate-500">Modeled across 14 active van beats</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Edible Food Diverted (SDG 12.3)</span>
              <Package className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.moved} packs ({summary.kgSaved} kg)
            </div>
            <div className="mt-1 text-xs text-slate-500">Active batch · {activeBatch.dteDays}d to expiry</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Unprofitable Moves Blocked</span>
              <Ban className="h-4 w-4 text-rose-700" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.blockedCount} {summary.blockedCount === 1 ? 'outlet' : 'outlets'}
            </div>
            <div className="mt-1 text-xs text-rose-700">Protected by q10 &ge; 60% floor</div>
          </div>
        </section>

        {/* Main Operations Grid */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* Left: At-Risk Batch Queue */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">At-Risk Depot Batches (&lt;96h)</h2>
                <span className="font-mono text-[11px] text-slate-500">{cityBatches.length} active</span>
              </div>
              <div className="space-y-2.5">
                {cityBatches.map((b) => {
                  const selected = b.batchLotId === activeBatch.batchLotId;
                  return (
                    <button
                      key={b.batchLotId}
                      type="button"
                      onClick={() => setSelectedBatchId(b.batchLotId)}
                      className={`press-tactile w-full rounded-xl border p-3.5 text-left ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50/70 text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{b.skuName}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            selected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {b.dteDays}d left
                        </span>
                      </div>
                      <div className={`mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                        <span>{b.batchLotId} · {b.qtyOnHand} pcs</span>
                        <span>TP ৳{b.tpBdt} · Ret {Math.round(b.returnCreditPct * 100)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outlet Decisions for Active Batch */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">MILP Outlet Allocation Decisions</h3>
              {allocations.map((a) => (
                <div key={a.outletId} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{a.nameEn} <span className="font-normal text-slate-500">({a.nameBn})</span></div>
                      <div className="text-[11px] text-slate-500">{a.beat} · P50: {a.p50Demand} · q10: {a.q10SellThroughPct}%</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold text-white ${
                        a.decision === 'ALLOCATE'
                          ? 'bg-emerald-700'
                          : a.decision === 'DUAL-CHANNEL CLEAR'
                          ? 'bg-blue-700'
                          : 'bg-rose-700'
                      }`}
                    >
                      {a.decision}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{a.rationale}</p>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/80 font-mono text-[11px] tabular-nums">
                    <span className="text-slate-700">
                      Reg: <strong>{a.assignedRegular}</strong> · Clr: <strong>{a.assignedClearance}</strong> ({a.clearanceOffer})
                    </span>
                    <span className={a.decision === 'BLOCK MOVE' ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                      {a.decision === 'BLOCK MOVE' ? 'BLOCKED' : `+৳${a.netRecoveryBdt.toLocaleString()}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live Route Map */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    {activeBatch.depotName} → Beat Allocation Map ({city.toUpperCase()})
                  </h2>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-700" /> Allocate</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-blue-700" /> Clearance</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-700" /> Blocked</span>
                </div>
              </div>
              <RouteMap batch={activeBatch} allocations={allocations} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  Click any outlet marker to inspect beat velocity &amp; dispatch quantities.
                </span>
                <span className="font-mono text-[11px]">Shock: {SHOCK_PROFILES[shock].badge}</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <BanglaChallanModal
        open={challanOpen}
        onClose={() => setChallanOpen(false)}
        batch={activeBatch}
        allocations={allocations}
        shock={shock}
      />

      <AiAuditDrawer open={auditOpen} onClose={() => setAuditOpen(false)} />
    </div>
  );
}
