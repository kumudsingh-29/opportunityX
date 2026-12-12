import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Button, Card } from '../components/ui';
import type { EligibilityStatus, NavSection, Opportunity, OpportunityCategory } from '../types';

export function MatchesView({
  opportunities,
  onSelectOpp,
  onToggleSave,
  onNavigate,
}: {
  opportunities: Opportunity[];
  onSelectOpp: (opp: Opportunity) => void;
  onToggleSave: (opp: Opportunity) => void;
  onNavigate: (tab: NavSection) => void;
}) {
  const [catFilter, setCatFilter] = useState<'All' | OpportunityCategory>('All');
  const [eligFilter, setEligFilter] = useState<'All' | EligibilityStatus>('All');
  const [minScore, setMinScore] = useState(0);

  const ranked = useMemo(() => {
    return opportunities
      .filter((o) => (catFilter === 'All' ? true : o.category === catFilter))
      .filter((o) => (eligFilter === 'All' ? true : o.match.eligibility_status === eligFilter))
      .filter((o) => o.match.overall_score >= minScore)
      .sort((a, b) => b.match.overall_score - a.match.overall_score);
  }, [opportunities, catFilter, eligFilter, minScore]);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <Sparkles className="h-5 w-5 text-cyan-400" />
              AI Opportunity Matches & Eligibility
            </h2>
            <p className="text-xs text-slate-400">
              Consistent 0–100% scoring weighted across Skills (40%), Eligibility (25%), Interests
              (25%), and Location (10%).
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onNavigate('profile')}>
            Update Profile Criteria
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'All' | OpportunityCategory)}
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white"
          >
            <option value="All">All Categories</option>
            <option value="Internship">Internship</option>
            <option value="Hackathon">Hackathon</option>
            <option value="Scholarship">Scholarship</option>
            <option value="Grant">Grant</option>
            <option value="Startup Program">Startup Program</option>
          </select>

          <select
            value={eligFilter}
            onChange={(e) => setEligFilter(e.target.value as 'All' | EligibilityStatus)}
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white"
          >
            <option value="All">All Eligibility States</option>
            <option value="Eligible">Eligible</option>
            <option value="Needs verification">Needs verification</option>
            <option value="Unknown">Unknown</option>
            <option value="Not eligible">Not eligible</option>
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            Min Score: <span className="font-semibold text-cyan-300">{minScore}%</span>
            <input
              type="range"
              min={0}
              max={90}
              step={10}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="accent-cyan-400"
            />
          </label>
        </div>
      </Card>

      {ranked.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-slate-300">
            {opportunities.length === 0
              ? 'Discover live opportunities first to view personalized AI rankings.'
              : 'No opportunities match these filters.'}
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ranked.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opp={opp}
              onSelect={onSelectOpp}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      )}
    </div>
  );
}
