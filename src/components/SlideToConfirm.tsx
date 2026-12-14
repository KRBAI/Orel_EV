import React, { useRef, useState } from 'react';
import { ChevronsRight, Loader2 } from 'lucide-react';

interface SlideToConfirmProps {
  label?: string;
  disabled?: boolean;
  loading?: boolean;
  onConfirm: () => void;
}

export const SlideToConfirm: React.FC<SlideToConfirmProps> = ({
  label = 'Slide to Confirm & Start',
  disabled = false,
  loading = false,
  onConfirm,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragPct, setDragPct] = useState(0);
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || loading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !trackRef.current || disabled || loading) return;
    const rect = trackRef.current.getBoundingClientRect();
    const handleSize = 48;
    const maxTravel = Math.max(1, rect.width - handleSize - 8);
    const offsetX = Math.max(0, Math.min(maxTravel, e.clientX - rect.left - handleSize / 2 - 4));
    const pct = (offsetX / maxTravel) * 100;
    setDragPct(pct);
    if (pct >= 88) {
      setDragging(false);
      setDragPct(100);
      onConfirm();
      setTimeout(() => setDragPct(0), 600);
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (dragPct < 88) {
      setDragPct(0);
    }
  };

  return (
    <div className="space-y-2">
      <div
        ref={trackRef}
        className={`relative h-14 w-full rounded-full p-1 select-none overflow-hidden transition-opacity ${
          disabled
            ? 'bg-slate-300 cursor-not-allowed opacity-70'
            : 'bg-gradient-to-r from-[#E4002B] to-[#B91C1C] shadow-md shadow-red-600/20'
        }`}
      >
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-sm font-bold text-white tracking-wide pl-8">
            {loading ? 'Dispatching Command...' : label}
          </span>
        </div>

        <div
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(dragPct)}
          tabIndex={disabled ? -1 : 0}
          onKeyDown={(e) => {
            if (!disabled && !loading && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onConfirm();
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform: `translateX(${dragPct * 2.4}px)`,
            left: '4px',
          }}
          className={`relative z-10 h-12 w-12 rounded-full bg-white flex items-center justify-center shadow-md cursor-grab active:cursor-grabbing ${
            dragging ? '' : 'transition-transform duration-200 ease-out'
          }`}
        >
          {loading ? (
            <Loader2 className="w-5 h-5 text-[#E4002B] animate-spin" />
          ) : (
            <ChevronsRight className="w-5 h-5 text-[#E4002B]" />
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>Drag slider right to authorize OCPP session</span>
        <button
          type="button"
          disabled={disabled || loading}
          onClick={onConfirm}
          className="font-semibold text-[#E4002B] hover:underline disabled:opacity-40 cursor-pointer"
        >
          Quick Start
        </button>
      </div>
    </div>
  );
};
