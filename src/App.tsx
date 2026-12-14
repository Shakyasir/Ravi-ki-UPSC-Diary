import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth } from './firebase';
import { store } from './lib/storage';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { LoginView } from './views/LoginView';
import { RaviAvatar } from './components/RaviAvatar';

// Views
import { DashboardView } from './views/DashboardView';
import { TodayMissionView } from './views/TodayMissionView';
import { DailyScheduleView } from './views/DailyScheduleView';
import { StudyRegisterView } from './views/StudyRegisterView';
import { CalendarView } from './views/CalendarView';
import { RoadmapView } from './views/RoadmapView';
import { SubjectsView } from './views/SubjectsView';
import { BooksView } from './views/BooksView';
import { PYQTrackerView } from './views/PYQTrackerView';
import { MCQTrackerView } from './views/MCQTrackerView';
import { TestsTrackerView } from './views/TestsTrackerView';
import { AnswerWritingView } from './views/AnswerWritingView';
import { GoalsView } from './views/GoalsView';
import { BacklogView } from './views/BacklogView';
import { DailyDiaryView } from './views/DailyDiaryView';
import { AnalyticsView } from './views/AnalyticsView';
import { SettingsView } from './views/SettingsView';

// Mobile Bottom Nav & Sheet Icons
import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  BookMarked,
  Grid2x2,
  X,
  RefreshCw,
  Clock,
  Calendar,
  Map,
  Layers,
  Library,
  FileCheck2,
  HelpCircle,
  Award,
  FileText,
  Target,
  AlertOctagon,
  BarChart3,
  Settings,
  Cloud,
  LogOut,
} from 'lucide-react';

const MOBILE_SHEET_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-indigo-600 bg-indigo-50' },
  { id: 'mission', label: "Today's Mission", icon: CheckSquare, color: 'text-emerald-600 bg-emerald-50' },
  { id: 'schedule', label: 'Daily Schedule', icon: Clock, color: 'text-sky-600 bg-sky-50' },
  { id: 'register', label: 'Study Register', icon: BookOpen, color: 'text-violet-600 bg-violet-50' },
  { id: 'calendar', label: 'Calendar', icon: Calendar, color: 'text-blue-600 bg-blue-50' },
  { id: 'roadmap', label: '2029 Roadmap', icon: Map, color: 'text-amber-600 bg-amber-50' },
  { id: 'subjects', label: 'Subjects', icon: Layers, color: 'text-teal-600 bg-teal-50' },
  { id: 'books', label: 'Books', icon: Library, color: 'text-orange-600 bg-orange-50' },
  { id: 'pyqs', label: 'PYQ Tracker', icon: FileCheck2, color: 'text-cyan-600 bg-cyan-50' },
  { id: 'mcqs', label: 'MCQ Practice', icon: HelpCircle, color: 'text-fuchsia-600 bg-fuchsia-50' },
  { id: 'tests', label: 'Tests & Mocks', icon: Award, color: 'text-yellow-600 bg-yellow-50' },
  { id: 'answers', label: 'Answer Writing', icon: FileText, color: 'text-indigo-600 bg-indigo-50' },
  { id: 'goals', label: 'My Goals', icon: Target, color: 'text-emerald-600 bg-emerald-50' },
  { id: 'backlog', label: 'Backlog', icon: AlertOctagon, color: 'text-rose-600 bg-rose-50' },
  { id: 'diary', label: 'Daily Diary', icon: BookMarked, color: 'text-purple-600 bg-purple-50' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, color: 'text-blue-600 bg-blue-50' },
  { id: 'settings', label: 'Settings', icon: Settings, color: 'text-slate-700 bg-slate-100' },
];

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);

  // Subscribe to storage changes for instant re-render across views
  const [, setTick] = useState(0);
  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      setTick((t) => t + 1);
    });
    return () => unsubscribe();
  }, []);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
        store.setCurrentUser(user.uid);
      } else {
        setCurrentUser(null);
        store.setCurrentUser(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Global keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (tab: string) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentUser(null);
    store.setCurrentUser(null);
  };

  // Auth Loading Screen
  if (authLoading) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-slate-950 flex flex-col items-center justify-center p-4 font-['Plus_Jakarta_Sans'] text-white">
        <div className="flex flex-col items-center gap-4 animate-in fade-in duration-300">
          <div className="p-1 rounded-full ring-4 ring-indigo-500/30 bg-slate-900 shadow-2xl">
            <RaviAvatar size="lg" showBadge />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-black tracking-tight text-white">Ravi Ki UPSC Diary</h2>
            <p className="text-xs font-semibold text-indigo-400 mt-0.5">IAS RAVI • LBSNAA Mission 2029</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mt-2 bg-slate-900/80 border border-slate-800 px-3.5 py-1.5 rounded-full">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
            <span>Verifying Firebase session...</span>
          </div>
        </div>
      </div>
    );
  }

  // Not Logged In: Show Firebase Login View
  if (!currentUser) {
    return (
      <>
        <OfflineIndicator />
        <LoginView
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            store.setCurrentUser(user.uid);
          }}
        />
      </>
    );
  }

  const metrics = store.getMetrics();
  const isSecondaryTab = !['dashboard', 'mission', 'register', 'diary'].includes(activeTab);

  // Authenticated: Render Main Mobile & Desktop App
  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F8FAFC] text-slate-900 flex font-['Plus_Jakarta_Sans'] antialiased selection:bg-indigo-500 selection:text-white">
      <OfflineIndicator />

      {/* Desktop & Tablet Sidebar */}
      <div className="hidden md:flex">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleNavigate}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>

      {/* Mobile Native-Style Bottom Sheet ("All Tools" Drawer) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 max-h-[85dvh] bg-white rounded-t-3xl flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-200 pb-safe">
            {/* Sheet Drag Handle */}
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <RaviAvatar size="xs" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 truncate">All UPSC Tools</p>
                  <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {/* Install App CTA */}
              <PWAInstallButton variant="drawer" />

              {/* 3-Column App Launcher Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                {MOBILE_SHEET_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const badge =
                    item.id === 'backlog' && metrics.pendingBacklog > 0
                      ? metrics.pendingBacklog
                      : null;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`relative flex flex-col items-center justify-center gap-1.5 p-3 min-h-[76px] rounded-2xl border text-center transition-all active:scale-95 cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-600/20'
                          : 'bg-slate-50/90 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-xl ${
                          isActive ? 'bg-white/20 text-white' : item.color
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold leading-tight line-clamp-1">
                        {item.label}
                      </span>
                      {badge && (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[9px] font-extrabold rounded-full bg-rose-500 text-white">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Account & Firebase Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-emerald-600" />
                  <span>Firebase Sync</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Header */}
        <Header
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenSearch={() => setSearchModalOpen(true)}
          onOpenAuth={() => setAuthModalOpen(true)}
          onNavigate={handleNavigate}
        />

        {/* View Switcher Container */}
        <main className="flex-1 px-3 sm:px-6 lg:px-8 py-4 sm:py-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && <DashboardView onNavigate={handleNavigate} />}
          {activeTab === 'mission' && <TodayMissionView onNavigate={handleNavigate} />}
          {activeTab === 'schedule' && <DailyScheduleView />}
          {activeTab === 'register' && <StudyRegisterView />}
          {activeTab === 'calendar' && <CalendarView onNavigate={handleNavigate} />}
          {activeTab === 'roadmap' && <RoadmapView />}
          {activeTab === 'subjects' && <SubjectsView />}
          {activeTab === 'books' && <BooksView />}
          {activeTab === 'pyqs' && <PYQTrackerView />}
          {activeTab === 'mcqs' && <MCQTrackerView />}
          {activeTab === 'tests' && <TestsTrackerView />}
          {activeTab === 'answers' && <AnswerWritingView />}
          {activeTab === 'goals' && <GoalsView />}
          {activeTab === 'backlog' && <BacklogView />}
          {activeTab === 'diary' && <DailyDiaryView />}
          {activeTab === 'analytics' && <AnalyticsView />}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb-zone 5-tab bar with 44px+ touch targets & safe-area inset) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-1.5 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[56px] px-2 rounded-xl text-[10px] font-bold transition-colors active:scale-95 cursor-pointer ${
            activeTab === 'dashboard'
              ? 'text-indigo-600 bg-indigo-50/70'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('mission')}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[56px] px-2 rounded-xl text-[10px] font-bold transition-colors active:scale-95 cursor-pointer ${
            activeTab === 'mission'
              ? 'text-indigo-600 bg-indigo-50/70'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <CheckSquare className="w-5 h-5" />
          <span>Mission</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('register')}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[56px] px-2 rounded-xl text-[10px] font-bold transition-colors active:scale-95 cursor-pointer ${
            activeTab === 'register'
              ? 'text-indigo-600 bg-indigo-50/70'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Register</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('diary')}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[56px] px-2 rounded-xl text-[10px] font-bold transition-colors active:scale-95 cursor-pointer ${
            activeTab === 'diary'
              ? 'text-indigo-600 bg-indigo-50/70'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <BookMarked className="w-5 h-5" />
          <span>Diary</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[56px] px-2 rounded-xl text-[10px] font-bold transition-colors active:scale-95 cursor-pointer ${
            isSecondaryTab || mobileMenuOpen
              ? 'text-indigo-600 bg-indigo-50/70'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Grid2x2 className="w-5 h-5" />
          <span>More</span>
          {metrics.pendingBacklog > 0 && (
            <span className="absolute top-1.5 right-2.5 w-2 h-2 rounded-full bg-rose-500" />
          )}
        </button>
      </nav>

      {/* Global Modals */}
      <GlobalSearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onNavigate={handleNavigate}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLogout={handleLogout}
      />
    </div>
  );
}
