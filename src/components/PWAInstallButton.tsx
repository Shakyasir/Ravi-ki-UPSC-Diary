import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full' | 'drawer';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { canInstall, isInstalled, isIOS, installApp } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleInstall = async () => {
    const result = await installApp();
    if (result === 'ios-guide' || result === 'unavailable') {
      setShowGuideModal(true);
    }
  };

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold ${className}`}
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>Mobile App Installed</span>
      </div>
    );
  }

  return (
    <>
      {variant === 'compact' && canInstall && (
        <button
          type="button"
          onClick={handleInstall}
          className={`flex items-center gap-1.5 px-2.5 py-2 min-h-[36px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold shadow-xs transition-all cursor-pointer ${className}`}
          title="Install Ravi Ki UPSC Diary as Mobile App"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {variant === 'drawer' && (
        <button
          type="button"
          onClick={handleInstall}
          className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-bold shadow-sm transition-all cursor-pointer ${className}`}
        >
          <span className="flex items-center gap-3">
            <Smartphone className="w-5 h-5" />
            <span>Install Mobile App</span>
          </span>
          <Download className="w-4 h-4 opacity-90" />
        </button>
      )}

      {variant === 'full' && (
        <button
          type="button"
          onClick={handleInstall}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-bold shadow-sm transition-all cursor-pointer ${className}`}
        >
          <Smartphone className="w-4 h-4" />
          <span>{canInstall ? 'Install on Phone / Home Screen' : 'How to Install App'}</span>
        </button>
      )}

      {/* Install Instructions Modal (iOS Safari or Desktop/In-App Browser) */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Install UPSC Diary App</h3>
                  <p className="text-[11px] text-slate-500">Full-screen mobile app experience</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-xs text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="pt-0.5">
                    Tap the <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Share</strong> button at the bottom of Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="pt-0.5">
                    Scroll down and tap <strong className="inline-flex items-center gap-1"><PlusSquare className="w-3.5 h-3.5 inline" /> Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="pt-0.5">
                    Tap <strong>Add</strong> in the top right to launch Ravi Ki UPSC Diary like a native app.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-xs text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="pt-0.5">
                    Open this app directly in <strong>Chrome</strong> or <strong>Edge</strong> on your phone.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="pt-0.5">
                    Tap the browser menu (<strong>⋮</strong>) and select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="pt-0.5">
                    Your data stays synced to your Firebase ID automatically across phone and desktop.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 w-full py-2.5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
