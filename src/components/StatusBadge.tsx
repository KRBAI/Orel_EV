import React from 'react';
import { CheckCircle2, AlertTriangle, WifiOff, Zap, Clock } from 'lucide-react';
import { ChargerStatus } from '../types/orel';

interface StatusBadgeProps {
  status: ChargerStatus;
  compact?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, compact = false }) => {
  const styles: Record<
    string,
    { bg: string; text: string; border: string; icon: React.ReactNode; label: string }
  > = {
    Available: {
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#059669]',
      border: 'border-[#A7F3D0]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
      label: 'Available',
    },
    Charging: {
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#059669]',
      border: 'border-[#6EE7B7]',
      icon: <Zap className="w-3.5 h-3.5 shrink-0" />,
      label: 'Charging',
    },
    Offline: {
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#D97706]',
      border: 'border-[#FDE68A]',
      icon: <WifiOff className="w-3.5 h-3.5 shrink-0" />,
      label: 'Offline',
    },
    Unavailable: {
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#D97706]',
      border: 'border-[#FDE68A]',
      icon: <WifiOff className="w-3.5 h-3.5 shrink-0" />,
      label: 'Offline',
    },
    Preparing: {
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#D97706]',
      border: 'border-[#FDE68A]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
      label: 'Preparing',
    },
    Faulted: {
      bg: 'bg-[#FEF2F2]',
      text: 'text-[#DC2626]',
      border: 'border-[#FECACA]',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
      label: 'Faulted',
    },
  };

  const s = styles[status] || styles.Offline;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap shrink-0 ${s.bg} ${s.text} ${s.border} ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
    >
      {s.icon}
      <span>{s.label}</span>
    </span>
  );
};

export const PowerTierTag: React.FC<{ kw: number; isSocket?: boolean }> = ({ kw, isSocket }) => {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E4002B] whitespace-nowrap">
      <Zap className="w-3.5 h-3.5 text-[#E4002B]" />
      <span>{isSocket ? '13A Smart Socket · 3.0 kW' : `${kw.toFixed(1)} kW AC`}</span>
    </span>
  );
};
