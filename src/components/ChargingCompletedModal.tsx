import React from 'react';
import { Check, Download } from 'lucide-react';
import { CompletedSessionSummary } from '../context/DataProvider';
import { formatDurationHms, formatLkr } from '../utils/telemetry';

interface ChargingCompletedModalProps {
  summary: CompletedSessionSummary | null;
  onClose: () => void;
}

export const ChargingCompletedModal: React.FC<ChargingCompletedModalProps> = ({
  summary,
  onClose,
}) => {
  if (!summary) return null;

  const handleDownloadReceipt = () => {
    const receipt = [
      'OREL EV — OFFICIAL CHARGING RECEIPT',
      '-----------------------------------',
      `Station: ${summary.charger.location_name}`,
      `Charger ID: ${summary.charger.charger_id}`,
      `Model: ${summary.charger.model}`,
      `Energy Delivered: ${summary.energyKwh.toFixed(2)} kWh`,
      `Duration: ${formatDurationHms(summary.durationSecs)}`,
      `Tariff: LKR ${summary.charger.tariff_lkr} / kWh`,
      `Total Cost: ${formatLkr(summary.costLkr)}`,
      `Timestamp: ${new Date().toLocaleString()}`,
    ].join('\n');

    const blob = new Blob([receipt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OREL-EV-Receipt-${summary.charger.charger_id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-7 text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-[#10B981] flex items-center justify-center shadow-lg shadow-emerald-500/25">
          <Check className="w-8 h-8 text-white stroke-[3]" />
        </div>

        <h2 className="mt-5 text-2xl font-bold text-[#111827]">Charging Completed!</h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Your EV is ready for your next journey.
        </p>

        <div className="mt-6 rounded-2xl bg-slate-50 p-4 grid grid-cols-3 gap-2 border border-slate-200">
          <div>
            <div className="text-xs font-medium text-slate-500">Energy</div>
            <div className="mt-1 text-base font-bold text-[#E4002B] tabular-nums">
              {summary.energyKwh.toFixed(2)} kWh
            </div>
          </div>
          <div className="border-x border-slate-200 px-2">
            <div className="text-xs font-medium text-slate-500">Duration</div>
            <div className="mt-1 text-base font-bold text-[#111827] font-mono-tabular">
              {formatDurationHms(summary.durationSecs)}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Cost</div>
            <div className="mt-1 text-base font-bold text-[#E4002B] tabular-nums">
              {formatLkr(summary.costLkr)}
            </div>
          </div>
        </div>

        <div className="mt-4 text-xs text-slate-500">
          {summary.charger.location_name} · ID: {summary.charger.charger_id}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadReceipt}
            className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full border border-slate-200 text-sm font-semibold text-[#111827] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Receipt</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-[2] py-3 px-4 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-sm font-semibold text-white shadow-md shadow-red-600/20 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
