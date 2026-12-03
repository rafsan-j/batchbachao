'use client';

import { X, Cpu, ShieldCheck } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function AiAuditDrawer({ open, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 shadow-2xl border-l border-slate-200 overflow-y-auto">
        <div className="space-y-5">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-emerald-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">AI &amp; MILP Audit Drawer</h2>
                <p className="text-xs text-slate-500">Round 1 Static Preview · Live Engine Launches Dec 11</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close drawer" className="press-tactile rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-900">1. Stage 1 — Censored Demand Recovery</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Trained on <strong>Dingdong-Inc/FreshRetailNet-50K</strong> (CC BY 4.0, 4.85M rows). Stockouts reach 26% by 20:00, creating a <strong>-7.37% WPE</strong> underestimation bias in naive DMS averages. Two-stage latent recovery cuts bias toward zero (<strong>0.57%–2.58% WPE</strong>) and lifts accuracy by <strong>+2.73%</strong>.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-900">2. Stage 2 — Non-Crossing Quantiles + Shocks</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Three LightGBM quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh shock multipliers <code>[0.50, 2.00]</code> calibrated to precipitation, holidays, and clearance discounts.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-900">3. Stage 3 — Dual-Channel SciPy MILP</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Aligned with KUET&apos;s Oct 2026 perishable clearance framework (<em>Cleaner Engineering &amp; Technology</em> 34, 101310). Solves exact integer allocations over regular and discounted channels, issuing <strong>BLOCK MOVE</strong> whenever net recovery &lt; ৳150 or downside <code>q10</code> sell-through &lt; 60%.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
          <span>Rule 5.3 Compliant: All numbers displayed in this Round 1 preview are deterministic static fixtures. Live LightGBM + SciPy HiGHS endpoints begin Dec 11 at 12:00 PM.</span>
        </div>
      </div>
    </div>
  );
}
