import React from 'react';
import { Zap } from 'lucide-react';
import { ChargerStatus } from '../types/orel';
import { formatCurrentAmps, formatPowerSmart } from '../utils/telemetry';

interface RadialPowerGaugeProps {
  currentKw: number;
  maxKw: number;
  currentAmps: number;
  status: ChargerStatus;
  progressPct: number;
  isSocket?: boolean;
}

export const RadialPowerGauge: React.FC<RadialPowerGaugeProps> = ({
  currentKw,
  maxKw,
  currentAmps,
  status,
  progressPct,
  isSocket = false,
}) => {
  const size = 236;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // 270 degree open-bottom arc matching the Flutter Live Charging Dashboard
  const arcFraction = 0.75;
  const arcLength = circumference * arcFraction;
  const clampedPct = Math.max(0, Math.min(100, progressPct));
  const powerRatio = maxKw > 0 ? Math.min(1, currentKw / maxKw) : 0;
  const visualRatio = status === 'Charging' ? Math.max(0.08, powerRatio) : clampedPct / 100;
  const dashOffset = arcLength * (1 - visualRatio);

  const smartPower = formatPowerSmart(currentKw, isSocket);

  const statusPillClass =
    status === 'Charging'
      ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
      : status === 'Faulted'
      ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
      : status === 'Offline'
      ? 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]'
      : 'bg-[#FEF2F2] text-[#E4002B] border-[#FECACA]';

  return (
    <div className="relative inline-flex items-center justify-center select-none">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        <defs>
          <linearGradient id="orelGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF4D6D" />
            <stop offset="50%" stopColor="#E4002B" />
            <stop offset="100%" stopColor="#991B1B" />
          </linearGradient>
          <linearGradient id="orelFaultGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F87171" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
        </defs>

        {/* Background track (270 deg) */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          transform={`rotate(135 ${size / 2} ${size / 2})`}
        />

        {/* Active arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={status === 'Faulted' ? 'url(#orelFaultGrad)' : 'url(#orelGaugeGrad)'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(135 ${size / 2} ${size / 2})`}
          className="transition-all duration-700 ease-out"
        />
      </svg>

      {/* Center Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
        <div className="text-4xl font-bold tracking-tight text-[#111827] tabular-nums">
          {Math.round(clampedPct)}%
        </div>
        <div className="mt-1 inline-flex items-center gap-1 text-base font-bold text-[#E4002B] font-mono-tabular">
          <Zap className="w-4 h-4 fill-[#E4002B] text-[#E4002B]" />
          <span>{smartPower.full}</span>
        </div>
        {isSocket && (
          <div className="mt-0.5 text-xs font-medium text-slate-500 font-mono-tabular">
            {formatCurrentAmps(currentAmps)}
          </div>
        )}
        <div
          className={`mt-2.5 px-3 py-0.5 rounded-full border text-[11px] font-bold tracking-wide uppercase ${statusPillClass}`}
        >
          {status}
        </div>
      </div>
    </div>
  );
};
