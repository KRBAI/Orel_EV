import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, CheckCircle2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'navbar' | 'banner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'hero' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonMarkup =
    variant === 'navbar' ? (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[#1F2937] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-[#E4002B]" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    ) : variant === 'banner' ? (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs sm:text-sm font-semibold shadow-md transition-colors cursor-pointer whitespace-nowrap"
      >
        <Smartphone className="w-4 h-4" />
        <span>Add OREL EV to Home Screen</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white font-semibold text-xs sm:text-sm shadow-lg shadow-red-950/25 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4" />
        <span>Install App</span>
      </button>
    );

  return (
    <>
      {buttonMarkup}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4 text-left">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-4 text-[#111827]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="OREL EV App Icon"
                  className="w-12 h-12 rounded-2xl border border-slate-200 p-1 bg-white"
                />
                <div>
                  <h3 className="text-lg font-semibold">Install OREL EV App</h3>
                  <p className="text-xs text-slate-500">
                    One-tap access from your phone or desktop Home Screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            {isIOS ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="font-bold text-[#E4002B]">iPhone / iPad Safari Steps:</div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Share className="w-4 h-4 text-[#E4002B] shrink-0" />
                  <span>
                    1. Tap the <strong>Share</strong> icon in your Safari browser bar.
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <PlusSquare className="w-4 h-4 text-[#E4002B] shrink-0" />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs text-slate-700">
                <div className="font-bold text-[#E4002B]">Add to Home Screen (Chrome / Edge / Android):</div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>
                    Open the browser menu (<strong>⋮</strong>) or click the{' '}
                    <strong>Install</strong> icon in the address bar and select{' '}
                    <strong>Install OREL EV</strong> / <strong>Add to Home Screen</strong>.
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 pt-1">
                  Tip: If viewing inside an embedded preview frame, open the standalone app URL in a
                  direct browser tab to trigger the native one-tap install prompt.
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
