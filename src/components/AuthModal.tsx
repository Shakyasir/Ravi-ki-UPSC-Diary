import React, { useEffect, useState } from 'react';
import {
  X,
  Cloud,
  CheckCircle2,
  RefreshCw,
  UploadCloud,
  LogOut,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { auth } from '../firebase';
import { store } from '../lib/storage';
import { subscribeToSyncStatus, SyncStatus } from '../lib/firebaseSync';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLogout }) => {
  const [copiedId, setCopiedId] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isSyncing: false,
    isMigrating: false,
    lastSyncTime: null,
    error: null,
    migrationSuccessMessage: null,
    migrationErrorMessage: null,
  });

  useEffect(() => {
    return subscribeToSyncStatus((status) => setSyncStatus(status));
  }, []);

  if (!isOpen) return null;

  const user = auth.currentUser;

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in slide-in-from-bottom sm:fade-in duration-200 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Sheet Handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Firebase Account & Sync</h3>
              <p className="text-xs text-slate-500">Private Cloud Database & Mobile App</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {/* Active ID Card */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Signed in with Firebase ID
              </span>
              {syncStatus.lastSyncTime && (
                <span className="text-[11px] font-medium text-slate-500">
                  Synced {syncStatus.lastSyncTime}
                </span>
              )}
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                Account Email ID
              </p>
              <p className="text-sm font-bold text-slate-900 truncate">
                {user?.email || 'Authenticated User'}
              </p>
            </div>

            {user?.uid && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                    Firebase User ID
                  </p>
                  <p className="text-xs font-mono text-slate-600 truncate">{user.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {copiedId ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy ID</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Feedback Messages */}
          {syncStatus.migrationSuccessMessage && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncStatus.migrationSuccessMessage}</span>
            </div>
          )}

          {(syncStatus.error || syncStatus.migrationErrorMessage) && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{syncStatus.migrationErrorMessage || syncStatus.error}</span>
            </div>
          )}

          {/* Sync Actions */}
          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              disabled={syncStatus.isSyncing || syncStatus.isMigrating}
              onClick={() => store.syncWithCloud()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncStatus.isSyncing ? 'animate-spin' : ''}`} />
              <span>{syncStatus.isSyncing ? 'Syncing with Firebase...' : 'Sync Now from Firebase'}</span>
            </button>

            <button
              type="button"
              disabled={syncStatus.isSyncing || syncStatus.isMigrating}
              onClick={() => store.backupAllToFirebase()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
            >
              <UploadCloud className={`w-4 h-4 text-indigo-600 ${syncStatus.isMigrating ? 'animate-bounce' : ''}`} />
              <span>
                {syncStatus.isMigrating ? 'Uploading Backup to Firebase...' : 'Backup All Local Data to Firebase'}
              </span>
            </button>

            <PWAInstallButton variant="full" className="w-full bg-slate-900 hover:bg-slate-800" />
          </div>

          {onLogout && (
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
