import { useMemo, useState } from 'react';
import {
  Award,
  BookmarkCheck,
  CalendarClock,
  Compass,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Badge, Button, Card, ProgressBar } from '../components/ui';
import { formatCountdown, formatRelativeDate } from '../lib/utils';
import type { NavSection, Opportunity, OpportunityCategory, XpSummary } from '../types';

const FEED_FILTERS: Array<'All' | OpportunityCategory> = [
  'All',
  'Internship',
  'Hackathon',
  'Scholarship',
  'Grant',
  'Startup Program',
];

export function DashboardView({
  opportunities,
  xp,
  onSelectOpp,
  onToggleSave,
  onNavigate,
  onRefreshLive,
  refreshing,
}: {
  opportunities: Opportunity[];
  xp: XpSummary;
  onSelectOpp: (opp: Opportunity) => void;
  onToggleSave: (opp: Opportunity) => void;
  onNavigate: (tab: NavSection) => void;
  onRefreshLive: (category: string) => void;
  refreshing: boolean;
}) {
  const [search, setSearch] = useState('');
  const [feedCategory, setFeedCategory] = useState<'All' | OpportunityCategory>('All');
  const [sortBy, setSortBy] = useState<'match' | 'deadline' | 'recent'>('match');

  const matchingOpps = useMemo(
    () => opportunities.filter((o) => o.match.overall_score >= 60),
    [opportunities]
  );
  const savedOpps = useMemo(() => opportunities.filter((o) => o.is_saved), [opportunities]);

  const upcomingDeadlines = useMemo(() => {
    return [...opportunities]
      .filter((o) => o.deadline_iso || o.deadline)
      .sort((a, b) => {
        const ta = a.deadline_iso ? Date.parse(a.deadline_iso) : Number.MAX_SAFE_INTEGER;
        const tb = b.deadline_iso ? Date.parse(b.deadline_iso) : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      })
      .slice(0, 6);
  }, [opportunities]);

  const filteredFeed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities
      .filter((o) => (feedCategory === 'All' ? true : o.category === feedCategory))
      .filter((o) =>
        q
          ? `${o.title} ${o.organization} ${o.description || ''} ${o.required_skills.join(' ')}`
              .toLowerCase()
              .includes(q)
          : true
      )
      .sort((a, b) => {
        if (sortBy === 'match') return b.match.overall_score - a.match.overall_score;
        if (sortBy === 'deadline') {
          const ta = a.deadline_iso ? Date.parse(a.deadline_iso) : Number.MAX_SAFE_INTEGER;
          const tb = b.deadline_iso ? Date.parse(b.deadline_iso) : Number.MAX_SAFE_INTEGER;
          return ta - tb;
        }
        return Date.parse(b.discovered_at) - Date.parse(a.discovered_at);
      });
  }, [opportunities, feedCategory, search, sortBy]);

  const appliedCount = savedOpps.filter((o) =>
    ['Applied', 'Shortlisted', 'Selected'].includes(o.application_status || '')
  ).length;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Opportunities Discovered</div>
              <div className="mt-1 text-3xl font-bold text-white">{opportunities.length}</div>
              <div className="mt-1 text-xs text-cyan-300">Live TinyFish extractions</div>
            </div>
            <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
              <Compass className="h-6 w-6" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Strong Profile Matches</div>
              <div className="mt-1 text-3xl font-bold text-white">{matchingOpps.length}</div>
              <div className="mt-1 text-xs text-emerald-300">Match score &ge; 60%</div>
            </div>
            <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
              <Target className="h-6 w-6" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Saved & Tracked</div>
              <div className="mt-1 text-3xl font-bold text-white">{savedOpps.length}</div>
              <div className="mt-1 text-xs text-violet-300">{appliedCount} applied or shortlisted</div>
            </div>
            <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
              <BookmarkCheck className="h-6 w-6" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Career Level {xp.level}</div>
              <div className="mt-1 text-3xl font-bold text-white">{xp.total_xp} XP</div>
              <div className="mt-2">
                <ProgressBar value={xp.level_progress} colorClass="from-violet-400 to-cyan-400" />
              </div>
            </div>
            <div className="rounded-2xl bg-amber-500/15 p-3 text-amber-300">
              <Award className="h-6 w-6" />
            </div>
          </div>
        </Card>
      </div>

      {/* Upcoming Deadlines + Daily Updates Header */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <TrendingUp className="h-5 w-5 text-cyan-400" />
                Daily Opportunity Updates & Personalized Feed
              </h2>
              <p className="text-xs text-slate-400">
                Real-time opportunities extracted via TinyFish, ranked against your profile & resume.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={refreshing}
                onClick={() => onRefreshLive(feedCategory)}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Scanning Live...' : 'Refresh via TinyFish'}
              </Button>
              <Button size="sm" onClick={() => onNavigate('discover')}>
                <Sparkles className="h-3.5 w-3.5" /> Discovery Studio
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {FEED_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFeedCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  feedCategory === cat
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                    : 'bg-slate-900/70 text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter discovered opportunities by keyword or skill..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'match' | 'deadline' | 'recent')}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="match">Sort: Highest Match</option>
              <option value="deadline">Sort: Nearest Deadline</option>
              <option value="recent">Sort: Most Recently Discovered</option>
            </select>
          </div>

          {filteredFeed.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center">
              <Compass className="mx-auto h-10 w-10 text-cyan-400/70" />
              <h3 className="mt-3 text-sm font-semibold text-white">
                {opportunities.length === 0
                  ? 'No Live Opportunities Discovered Yet'
                  : 'No opportunities match the current filter'}
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                OPPORTUNITYX never shows hardcoded or fake listings. Launch a live TinyFish scan in
                Discover Opportunities to navigate real websites and extract opportunities.
              </p>
              <Button className="mt-4" onClick={() => onNavigate('discover')}>
                Run Live TinyFish Discovery
              </Button>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {filteredFeed.slice(0, 6).map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opp={opp}
                  onSelect={onSelectOpp}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          )}
        </Card>

        {/* Right Column: Deadlines + Achievements */}
        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <CalendarClock className="h-4 w-4 text-cyan-400" />
                Deadline Tracker
              </h3>
              <span className="text-[11px] text-slate-400">Sorted nearest first</span>
            </div>
            {upcomingDeadlines.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                Deadlines extracted from live websites will appear here with countdown timers.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {upcomingDeadlines.map((opp) => {
                  const cd = formatCountdown(opp.deadline_iso, opp.deadline);
                  return (
                    <button
                      key={opp.id}
                      type="button"
                      onClick={() => onSelectOpp(opp)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-left hover:border-cyan-500/40"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-white">{opp.title}</div>
                        <div className="truncate text-[11px] text-slate-400">
                          {opp.organization} · {formatRelativeDate(opp.discovered_at)}
                        </div>
                      </div>
                      <Badge
                        variant={cd.expired ? 'rose' : cd.urgent ? 'amber' : 'cyan'}
                        className="shrink-0"
                      >
                        {cd.label}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Award className="h-4 w-4 text-amber-400" />
              Badges & Milestones
            </h3>
            {xp.badges.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Earn XP and unlock badges by completing your profile, uploading a resume, running
                live TinyFish discovery, and finishing application roadmaps.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {xp.badges.map((b) => (
                  <Badge key={b} variant="amber">
                    {b}
                  </Badge>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
