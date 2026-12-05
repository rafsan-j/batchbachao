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
            <button type="button" onClick={onClose} aria-label="Close drawer" className="tactile rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
