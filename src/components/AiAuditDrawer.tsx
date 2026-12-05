'use client';

import { X, Cpu, ShieldCheck } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * AiAuditDrawer v2 — paper docket, ruled sections, no blur, no shadow.
 * Text unchanged from v1. The Rule 5.3 note sits on a sunk well instead of
 * a green tint: semantics stay words, not colour washes.
 */
export default function AiAuditDrawer({ open, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" role="dialog" aria-modal="true">
      <div className="modal-enter flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l-2 border-ink bg-paper-raised p-6">
        <div className="space-y-5">
          <div className="flex items-start justify-between border-b-2 border-ink pb-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-ink" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-bold text-ink">AI &amp; MILP Audit Drawer</h2>
                <p className="font-mono text-[11px] text-ink-muted">
                  Round 1 Static Preview · Live Engine Launches Dec 11
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="tactile rounded-[2px] border border-rule p-1.5 text-ink-muted hover:bg-paper-sunk"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2 border-b border-rule pb-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
              Stage 1 — Censored Demand Recovery
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Trained on <strong className="text-ink">Dingdong-Inc/FreshRetailNet-50K</strong> (CC BY 4.0,
              4.85M rows). Stockouts reach 26% by 20:00, creating a{' '}
              <strong className="text-ink">-7.37% WPE</strong> underestimation bias in naive DMS averages.
              Two-stage latent recovery cuts bias toward zero (
              <strong className="text-ink">0.57%–2.58% WPE</strong>) and lifts accuracy by{' '}
              <strong className="text-ink">+2.73%</strong>.
            </p>
          </div>

          <div className="space-y-2 border-b border-rule pb-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
              Stage 2 — Non-Crossing Quantiles + Shocks
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Three LightGBM quantile models (<code>q10 / q50 / q90</code>) adjusted by bounded Bangladesh
              shock multipliers <code>[0.50, 2.00]</code> calibrated to precipitation, holidays, and clearance
              discounts.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
              Stage 3 — Dual-Channel SciPy MILP
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Aligned with KUET&apos;s Oct 2026 perishable clearance framework (
              <em>Cleaner Engineering &amp; Technology</em> 34, 101310). Solves exact integer allocations over
              regular and discounted channels, issuing <strong className="text-ink">BLOCK MOVE</strong>{' '}
              whenever net recovery &lt; ৳150 or downside <code>q10</code> sell-through &lt; 60%.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-2 bg-paper-sunk p-3.5 text-xs leading-relaxed text-ink">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.5} aria-hidden="true" />
          <span>
            Rule 5.3 Compliant: All numbers displayed in this Round 1 preview are deterministic static
            fixtures. Live LightGBM + SciPy HiGHS endpoints begin Dec 11 at 12:00 PM.
          </span>
        </div>
      </div>
    </div>
  );
}
