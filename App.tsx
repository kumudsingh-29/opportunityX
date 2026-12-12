import { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Bot,
  CheckSquare,
  Compass,
  FileText,
  Layers,
  LayoutDashboard,
  Menu,
  Radar,
  Settings,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { OnboardingModal } from './components/OnboardingModal';
import { OpportunityModal } from './components/OpportunityModal';
import { Badge, Button } from './components/ui';
import { api } from './lib/api';
import type {
  DiscoveryRun,
  EnvStatus,
  NavSection,
  Opportunity,
  ResumeRecord,
  UserProfile,
  XpSummary,
} from './types';
import { AssistantView } from './views/AssistantView';
import { DashboardView } from './views/DashboardView';
import { DiscoverView } from './views/DiscoverView';
import { MatchesView } from './views/MatchesView';
import { ProfileView } from './views/ProfileView';
import { ResumeView } from './views/ResumeView';
import { SavedView } from './views/SavedView';
import { SettingsView } from './views/SettingsView';
import { SkillGapView } from './views/SkillGapView';
import { TrackerView } from './views/TrackerView';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'discover', label: 'Discover Opportunities', icon: Radar },
  { id: 'matches', label: 'My Matches', icon: Sparkles },
  { id: 'resume', label: 'Resume Analyzer', icon: FileText },
  { id: 'skill-gap', label: 'Skill Gap', icon: Layers },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'tracker', label: 'Application Tracker', icon: CheckSquare },
  { id: 'saved', label: 'Saved Opportunities', icon: Bookmark },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [runs, setRuns] = useState<DiscoveryRun[]>([]);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [xp, setXp] = useState<XpSummary>({
    total_xp: 0,
    level: 1,
    level_progress: 0,
    next_level_xp: 100,
    badges: [],
    recent_events: [],
  });
  const [envStatus, setEnvStatus] = useState<EnvStatus>({
    tinyfish_configured: false,
    tinyfish_hint: null,
    gemini_configured: false,
    gemini_hint: null,
  });

  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [assistantFocusOpp, setAssistantFocusOpp] = useState<Opportunity | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [refreshingLive, setRefreshingLive] = useState(false);
  const [toast, setToast] = useState<{ type: 'info' | 'error'; msg: string } | null>(null);

  const loadAll = useCallback(async () => {
    const [prof, oppsRes, runsRes, resRes, xpRes, envRes] = await Promise.all([
      api.getProfile(),
      api.getOpportunities(),
      api.getDiscoveryRuns(),
      api.getResume(),
      api.getXp(),
      api.getSettingsStatus(),
    ]);
    setProfile(prof);
    setOpportunities(oppsRes.opportunities);
    setRuns(runsRes.runs);
    setResume(resRes.resume);
    setXp(xpRes);
    setEnvStatus(envRes);
    if (!prof.onboarding_completed) {
      setShowOnboarding(true);
    }
  }, []);

  useEffect(() => {
    loadAll().catch((err) => {
      setToast({ type: 'error', msg: err instanceof Error ? err.message : 'Failed to connect backend' });
    });
  }, [loadAll]);

  const showToast = (type: 'info' | 'error', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const handleSaveProfile = async (patch: Partial<UserProfile>) => {
    const res = await api.updateProfile(patch);
    setProfile(res.profile);
    setXp(res.xp);
    const oppsRes = await api.getOpportunities();
    setOpportunities(oppsRes.opportunities);
  };

  const handleToggleSave = async (opp: Opportunity) => {
    const res = await api.saveOpportunity(opp.id, !opp.is_saved);
    setOpportunities((prev) => prev.map((o) => (o.id === opp.id ? res.opportunity : o)));
    if (selectedOpp?.id === opp.id) setSelectedOpp(res.opportunity);
    setXp(res.xp);
  };

  const handleOppUpdated = (updated: Opportunity) => {
    setOpportunities((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (selectedOpp?.id === updated.id) setSelectedOpp(updated);
  };

  const handleRefreshLiveFromDashboard = async (category: string) => {
    setRefreshingLive(true);
    try {
      await api.streamDiscovery(
        { query: `${category} opportunities`, category, maxItems: 6 },
        {
          onDone: async (data) => {
            setXp(data.xp);
            const [oppsRes, runsRes] = await Promise.all([
              api.getOpportunities(),
              api.getDiscoveryRuns(),
            ]);
            setOpportunities(oppsRes.opportunities);
            setRuns(runsRes.runs);
            showToast('info', `Live TinyFish refresh extracted ${data.opportunities.length} opportunities.`);
          },
          onFailure: (fail) => {
            showToast('error', fail.error);
          },
        }
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Live refresh failed.');
    } finally {
      setRefreshingLive(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 shrink-0 border-r border-slate-800/80 bg-[#060a1d]/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between px-2 py-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 shadow-lg shadow-cyan-500/25">
                  <Compass className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="text-sm font-extrabold tracking-wide text-white">OPPORTUNITYX</div>
                  <div className="text-[10px] font-medium text-cyan-300">
                    Discover. Match. Apply. Achieve.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-5 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all ${
                      active
                        ? 'bg-gradient-to-r from-cyan-500/20 to-violet-600/20 text-white border border-cyan-500/35 shadow-sm'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 space-y-2 rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">TinyFish Agent</span>
              <Badge variant={envStatus.tinyfish_configured ? 'emerald' : 'amber'}>
                {envStatus.tinyfish_configured ? 'Ready' : 'Key Needed'}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Career Level</span>
              <span className="font-semibold text-cyan-300">
                Lv.{xp.level} ({xp.total_xp} XP)
              </span>
            </div>
            {profile && (
              <button
                type="button"
                onClick={() => setShowOnboarding(true)}
                className="w-full rounded-xl bg-slate-900 px-3 py-1.5 text-left text-[11px] text-slate-300 hover:bg-slate-800"
              >
                {profile.name ? `${profile.name} · ${profile.current_year || 'Student'}` : 'Complete Onboarding Profile →'}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#050816]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-800 p-2 text-slate-300 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white sm:text-lg">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!envStatus.tinyfish_configured && (
              <Button size="sm" variant="secondary" onClick={() => setActiveTab('settings')}>
                Add TinyFish Key
              </Button>
            )}
            <Button size="sm" onClick={() => setActiveTab('discover')}>
              <Radar className="h-3.5 w-3.5" /> Live Scan
            </Button>
          </div>
        </header>

        {toast && (
          <div className="px-4 pt-4 sm:px-6">
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs ${
                toast.type === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
              }`}
            >
              {toast.msg}
            </div>
          </div>
        )}

        <main className="p-4 sm:p-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              opportunities={opportunities}
              xp={xp}
              onSelectOpp={setSelectedOpp}
              onToggleSave={handleToggleSave}
              onNavigate={setActiveTab}
              onRefreshLive={handleRefreshLiveFromDashboard}
              refreshing={refreshingLive}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverView
              envStatus={envStatus}
              runs={runs}
              discoveredOpps={opportunities}
              onDiscoveryComplete={async (data) => {
                setXp(data.xp);
                const [oppsRes, runsRes] = await Promise.all([
                  api.getOpportunities(),
                  api.getDiscoveryRuns(),
                ]);
                setOpportunities(oppsRes.opportunities);
                setRuns(runsRes.runs);
              }}
              onSelectOpp={setSelectedOpp}
              onToggleSave={handleToggleSave}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'matches' && (
            <MatchesView
              opportunities={opportunities}
              onSelectOpp={setSelectedOpp}
              onToggleSave={handleToggleSave}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'resume' && (
            <ResumeView
              resume={resume}
              onUploaded={async (nextResume, nextXp) => {
                setResume(nextResume);
                setXp(nextXp);
                const oppsRes = await api.getOpportunities();
                setOpportunities(oppsRes.opportunities);
              }}
            />
          )}

          {activeTab === 'skill-gap' && <SkillGapView opportunities={opportunities} />}

          {activeTab === 'assistant' && (
            <AssistantView
              focusOpp={assistantFocusOpp}
              onClearFocus={() => setAssistantFocusOpp(null)}
            />
          )}

          {activeTab === 'tracker' && (
            <TrackerView
              opportunities={opportunities}
              onSelectOpp={setSelectedOpp}
              onUpdated={handleOppUpdated}
              onXpUpdated={setXp}
            />
          )}

          {activeTab === 'saved' && (
            <SavedView
              opportunities={opportunities}
              onSelectOpp={setSelectedOpp}
              onToggleSave={handleToggleSave}
            />
          )}

          {activeTab === 'profile' && profile && (
            <ProfileView profile={profile} xp={xp} onSave={handleSaveProfile} />
          )}

          {activeTab === 'settings' && (
            <SettingsView envStatus={envStatus} onEnvUpdated={setEnvStatus} />
          )}
        </main>
      </div>

      {selectedOpp && (
        <OpportunityModal
          opp={selectedOpp}
          onClose={() => setSelectedOpp(null)}
          onUpdated={handleOppUpdated}
          onXpUpdated={setXp}
          onAskAssistant={(opp) => {
            setSelectedOpp(null);
            setAssistantFocusOpp(opp);
            setActiveTab('assistant');
          }}
        />
      )}

      {showOnboarding && profile && (
        <OnboardingModal
          profile={profile}
          onSave={handleSaveProfile}
          onClose={() => setShowOnboarding(false)}
        />
      )}
    </div>
  );
}
