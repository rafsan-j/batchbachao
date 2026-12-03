'use client';

import { X, Printer, MessageSquareShare } from 'lucide-react';
import type { BatchItem, OutletAllocation, ShockKey } from '@/data/fixtures';

interface Props {
  open: boolean;
  onClose: () => void;
  batch: BatchItem;
  allocations: OutletAllocation[];
  shock: ShockKey;
}

export default function BanglaChallanModal({ open, onClose, batch, allocations, shock }: Props) {
  if (!open) return null;

  const activeRows = allocations.filter((a) => a.decision !== 'BLOCK MOVE');
  const totalQty = activeRows.reduce((s, r) => s + r.assignedRegular + r.assignedClearance, 0);
  const totalRecovery = activeRows.reduce((s, r) => s + r.netRecoveryBdt, 0);

  const waText = encodeURIComponent(
    `BatchBachao ডেইলি চালান (${batch.depotId})\n` +
      `পণ্য: ${batch.skuName} | ব্যাচ: ${batch.batchLotId} | মেয়াদ: ${batch.expDate}\n` +
      activeRows
        .map((r) => `- ${r.nameBn} (${r.beat}): ${r.assignedRegular + r.assignedClearance} প্যাক [${r.clearanceOffer}]`)
        .join('\n') +
      `\nমোট বরাদ্দ: ${totalQty} প্যাক | প্রত্যাশিত নিট উদ্ধার: ৳${totalRecovery}`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <span className="inline-flex rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 border border-emerald-200">
              VAT 6.7 (মূসক ৬.৭) Ready · {shock.toUpperCase()}
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">ডেইলি এসআর লোডশিট / চালান (SR Loadsheet)</h2>
            <p className="text-xs text-slate-500">
              ডিপো: {batch.depotName} ({batch.depotId}) · ব্যাচ: <span className="font-mono">{batch.batchLotId}</span> · মেয়াদ শেষ: {batch.expDate}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="press-tactile rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-mono text-[11px] text-slate-500">
                <th className="py-2 pr-3">দোকান / Outlet</th>
                <th className="py-2 pr-3">বিট / Beat</th>
                <th className="py-2 pr-3 text-right">পরিমাণ (Qty)</th>
                <th className="py-2 pr-3">ক্লিয়ারেন্স অফার</th>
                <th className="py-2 text-right">নিট উদ্ধার (BDT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {allocations.map((row) => (
                <tr key={row.outletId} className={row.decision === 'BLOCK MOVE' ? 'bg-rose-50/50 text-slate-400' : ''}>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-900">{row.nameBn}</div>
                    <div className="text-[11px] text-slate-500">{row.nameEn}</div>
                  </td>
                  <td className="py-2.5 pr-3">{row.beat}</td>
                  <td className="py-2.5 pr-3 text-right font-mono font-semibold tabular-nums">
                    {row.assignedRegular + row.assignedClearance}
                  </td>
                  <td className="py-2.5 pr-3">{row.clearanceOffer}</td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                    {row.decision === 'BLOCK MOVE' ? 'BLOCKED' : `৳${row.netRecoveryBdt.toLocaleString()}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div className="text-xs text-slate-600 tabular-nums">
            Total Dispatched: <strong className="text-slate-900">{totalQty} packs</strong> · Net Recovery: <strong className="text-emerald-700">৳{totalRecovery.toLocaleString()}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="press-tactile inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Printer className="h-3.5 w-3.5" /> Print Challan
            </button>
            <a href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer" className="press-tactile inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
              <MessageSquareShare className="h-3.5 w-3.5" /> Send to SR WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
