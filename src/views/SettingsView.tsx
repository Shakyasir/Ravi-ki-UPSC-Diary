import React, { useEffect, useState } from 'react';
import {
  User,
  Clock,
  Database,
  Download,
  Upload,
  RotateCcw,
  Check,
  Cloud,
  ShieldCheck,
  RefreshCw,
  UploadCloud,
  Smartphone,
  Copy,
  AlertTriangle,
} from 'lucide-react';
import { auth } from '../firebase';
import { store } from '../lib/storage';
import { subscribeToSyncStatus, SyncStatus } from '../lib/firebaseSync';
import { RaviAvatar } from '../components/RaviAvatar';
import { PWAInstallButton } from '../components/PWAInstallButton';

export const SettingsView: React.FC = () => {
  const profile = store.getProfile();
  const user = auth.currentUser;

  // Form states
  const [displayName, setDisplayName] = useState(profile.displayName || 'IAS Ravi Ji');
  const [fullName, setFullName] = useState(profile.fullName || 'Ravi Kumar');
  const [mission, setMission] = useState(profile.mission || 'UPSC CSE 2029');
  const [tagline, setTagline] = useState(profile.tagline || '');
  const [targetYear] = useState(profile.targetYear || 2029);
  const [optionalSubject, setOptionalSubject] = useState(profile.optionalSubject || '');
  const [jobEndDate, setJobEndDate] = useState(profile.jobEndDate || '2026-12-31');
  const [fullTimeStartDate, setFullTimeStartDate] = useState(profile.fullTimeStartDate || '2027-01-01');
  const [jobModeTargetHours, setJobModeTargetHours] = useState(profile.jobModeTargetHours ?? 5.5);
  const [fullTimeTargetHours, setFullTimeTargetHours] = useState(profile.fullTimeTargetHours ?? 12);
  const [currentModeSelection, setCurrentModeSelection] = useState(profile.currentMode || 'JOB + UPSC');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [statusToast, setStatusToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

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

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusToast({ type, text });
    setTimeout(() => setStatusToast(null), 3500);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    store.updateProfile({
      displayName: displayName.trim(),
      fullName: fullName.trim(),
      mission: mission.trim(),
      tagline: tagline.trim(),
      targetYear: parseInt(String(targetYear)) || 2029,
      optionalSubject: optionalSubject.trim(),
      jobEndDate,
      fullTimeStartDate,
      jobModeTargetHours: parseFloat(String(jobModeTargetHours)) || 5.5,
      fullTimeTargetHours: parseFloat(String(fullTimeTargetHours)) || 12,
      currentMode: currentModeSelection,
    });

    // Also sync optional subject name in subjects list if present
    const optSubject = store.getSubjects().find((s) => s.category === 'Optional' || s.id === 'sub-optional');
    if (optSubject && optionalSubject.trim()) {
      store.updateSubject(optSubject.id, {
        name: `${optionalSubject.trim()} Optional (Paper 1 & 2)`,
        description: `UPSC Optional Subject: ${optionalSubject.trim()} (Paper 1 & Paper 2)`,
      });
    }

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportJSON = () => {
    const data = store.exportDataJSON();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ravi_Ki_UPSC_Diary_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Diary backup JSON downloaded.');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          const ok = store.importDataJSON(content);
          if (ok) {
            showToast('success', 'Data restored successfully! Refreshing...');
            setTimeout(() => window.location.reload(), 900);
          } else {
            showToast('error', 'Invalid backup JSON file.');
          }
        } catch {
          showToast('error', 'Error importing data backup.');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleResetAll = () => {
    if (window.confirm('WARNING: Reset all local cached progress, timetable, and study entries back to default?')) {
      store.resetAll();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
          <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">System Configuration</span>
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 font-['Plus_Jakarta_Sans']">
          SETTINGS & PREFERENCES
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Manage your personal identity, study modes, Firebase cloud sync, mobile app installation, and JSON backups
        </p>
      </div>

      {statusToast && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold border ${
            statusToast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusToast.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{statusToast.text}</span>
        </div>
      )}

      {/* Firebase Cloud & Mobile App Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Firebase Cloud & Mobile App</h3>
              <p className="text-xs text-slate-500">ID-linked Firestore database & installable mobile app</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 shrink-0">
            Firebase Connected
          </span>
        </div>

        {/* Account ID details */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Signed-in Account ID
            </p>
            <p className="text-sm font-bold text-slate-900 mt-1 truncate">
              {user?.email || 'Authenticated via Firebase'}
            </p>
            {syncStatus.lastSyncTime && (
              <p className="text-[11px] text-slate-500 mt-0.5">Last synced at {syncStatus.lastSyncTime}</p>
            )}
          </div>

          <div className="flex flex-col justify-between">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Firebase User ID</p>
            <div className="flex items-center gap-2 mt-1">
              <code className="text-xs font-mono text-slate-700 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 truncate flex-1">
                {user?.uid || '—'}
              </code>
              {user?.uid && (
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {syncStatus.migrationSuccessMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncStatus.migrationSuccessMessage}</span>
          </div>
        )}

        {(syncStatus.error || syncStatus.migrationErrorMessage) && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{syncStatus.migrationErrorMessage || syncStatus.error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={syncStatus.isSyncing || syncStatus.isMigrating}
            onClick={() => store.syncWithCloud()}
            className="min-h-[44px] px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncStatus.isSyncing ? 'animate-spin' : ''}`} />
            <span>{syncStatus.isSyncing ? 'Syncing...' : 'Sync from Firebase'}</span>
          </button>

          <button
            type="button"
            disabled={syncStatus.isSyncing || syncStatus.isMigrating}
            onClick={() => store.backupAllToFirebase()}
            className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4 text-indigo-600" />
            <span>{syncStatus.isMigrating ? 'Backing Up...' : 'Backup All Local Data to Firebase'}</span>
          </button>

          <div className="flex items-center gap-2">
            <PWAInstallButton variant="full" className="bg-slate-900 hover:bg-slate-800" />
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-900">
          <Smartphone className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Installable Mobile App:</strong> Add Ravi Ki UPSC Diary to your Android or iPhone Home Screen for full-screen mobile study tracking, offline support, and automatic Firebase sync with your Google ID.
          </p>
        </div>
      </div>

      {/* Profile Section */}
      <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <User className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Ravi's Aspirant Profile</h3>
            <p className="text-xs text-slate-500">Core personal identity and mission parameters</p>
          </div>
        </div>

        {/* Avatar and Portrait Upload */}
        <div className="flex items-center gap-6 p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <RaviAvatar size="lg" allowUpload showBadge />
          <div>
            <h4 className="text-xs font-bold text-slate-900">Official Aspirant Portrait</h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap the photo to upload a custom picture from your phone or computer.
            </p>
            {profile.profilePhoto && (
              <button
                type="button"
                onClick={() => store.updateProfile({ profilePhoto: undefined })}
                className="mt-2 text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
              >
                Reset to Default Portrait
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Display Callout Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mission Statement</label>
            <input
              type="text"
              required
              value={mission}
              onChange={(e) => setMission(e.target.value)}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Subject</label>
            <input
              type="text"
              value={optionalSubject}
              onChange={(e) => setOptionalSubject(e.target.value)}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Personal Guiding Hindi Tagline</label>
          <input
            type="text"
            required
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none focus:border-indigo-500 font-hindi"
          />
        </div>

        {/* Preparation Modes & Milestone Dates */}
        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
              Preparation Mode & Timetable Targets
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Active Mode</label>
              <select
                value={currentModeSelection}
                onChange={(e) => setCurrentModeSelection(e.target.value as 'JOB + UPSC' | 'FULL-TIME UPSC')}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none bg-white font-bold"
              >
                <option value="JOB + UPSC">💼 JOB + UPSC</option>
                <option value="FULL-TIME UPSC">🚀 FULL-TIME UPSC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Mode Daily Target (Hrs)</label>
              <input
                type="number"
                step="0.5"
                value={jobModeTargetHours ?? ''}
                onChange={(e) => {
                  const val = e.target.value === '' ? ('' as unknown as number) : parseFloat(e.target.value);
                  setJobModeTargetHours(val);
                }}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full-Time Target (Hrs)</label>
              <input
                type="number"
                step="0.5"
                value={fullTimeTargetHours ?? ''}
                onChange={(e) => {
                  const val = e.target.value === '' ? ('' as unknown as number) : parseFloat(e.target.value);
                  setFullTimeTargetHours(val);
                }}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Phase End Date</label>
              <input
                type="date"
                value={jobEndDate}
                onChange={(e) => setJobEndDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full-Time Preparation Start Date</label>
              <input
                type="date"
                value={fullTimeStartDate}
                onChange={(e) => setFullTimeStartDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {savedSuccess && (
              <span className="text-emerald-600 font-bold flex items-center gap-1">
                <Check className="w-4 h-4" /> Preferences Saved & Synced!
              </span>
            )}
          </span>
          <button
            type="submit"
            className="min-h-[44px] px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
          >
            Save Profile Settings
          </button>
        </div>
      </form>

      {/* Data Backup & Restore */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <Database className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Offline File Backup & Restore</h3>
            <p className="text-xs text-slate-500">Export your journal to JSON, restore from file, or reset local cache</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-600" />
            Export Full Diary (JSON)
          </button>

          <label className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-2 transition-colors cursor-pointer">
            <Upload className="w-4 h-4 text-slate-600" />
            Import / Restore JSON
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>

          <button
            type="button"
            onClick={handleResetAll}
            className="min-h-[44px] px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl flex items-center gap-2 transition-colors sm:ml-auto cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-rose-600" />
            Reset Local Cache
          </button>
        </div>
      </div>
    </div>
  );
};
