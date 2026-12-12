import {
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { formatCountdown } from '../lib/utils';
import type { Opportunity } from '../types';
import { Badge, Button } from './ui';

export function OpportunityCard({
  opp,
  onSelect,
  onToggleSave,
  compareSelected,
  onToggleCompare,
}: {
  opp: Opportunity;
  onSelect: (opp: Opportunity) => void;
  onToggleSave: (opp: Opportunity) => void;
  compareSelected?: boolean;
  onToggleCompare?: (id: number) => void;
}) {
  const countdown = formatCountdown(opp.deadline_iso, opp.deadline);
  const eligBadge = (() => {
    switch (opp.match.eligibility_status) {
      case 'Eligible':
        return { variant: 'emerald' as const, icon: <CheckCircle2 className="h-3 w-3" /> };
      case 'Not eligible':
        return { variant: 'rose' as const, icon: <XCircle className="h-3 w-3" /> };
      case 'Needs verification':
        return { variant: 'amber' as const, icon: <HelpCircle className="h-3 w-3" /> };
      default:
        return { variant: 'slate' as const, icon: <HelpCircle className="h-3 w-3" /> };
    }
  })();

  const trustOk =
    opp.trust_checks.has_application_link &&
    opp.trust_checks.has_eligibility_info &&
    opp.trust_checks.has_deadline;

  return (
    <div className="glass-card glass-card-hover flex flex-col justify-between rounded-2xl p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="purple">{opp.category}</Badge>
            <Badge variant={eligBadge.variant}>
              {eligBadge.icon}
              {opp.match.eligibility_status}
            </Badge>
            {trustOk ? (
              <Badge variant="cyan">
                <ShieldCheck className="h-3 w-3" /> Source Checked
              </Badge>
            ) : (
              <Badge variant="amber">
                <ShieldAlert className="h-3 w-3" /> Partial Info
              </Badge>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span className="text-sm font-bold text-cyan-200">{opp.match.overall_score}%</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelect(opp)}
          className="mt-3 text-left group"
        >
          <h3 className="text-base font-semibold text-white group-hover:text-cyan-300 transition-colors line-clamp-2">
            {opp.title}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-400">{opp.organization}</p>
        </button>

        {opp.description && (
          <p className="mt-2.5 text-xs leading-relaxed text-slate-300 line-clamp-2">
            {opp.description}
          </p>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-300">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
            <CalendarClock
              className={`h-3.5 w-3.5 shrink-0 ${
                countdown.expired
                  ? 'text-rose-400'
                  : countdown.urgent
                    ? 'text-amber-400'
                    : 'text-cyan-400'
              }`}
            />
            <span className="truncate">{countdown.label}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-violet-400" />
            <span className="truncate">{opp.location || 'Location Unknown'}</span>
          </div>
        </div>

        {opp.rewards && (
          <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 text-xs text-emerald-200">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">{opp.rewards}</span>
          </div>
        )}

        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/50 p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
            Why This Matches You
          </div>
          <p className="mt-1 text-xs text-slate-300 line-clamp-2">
            {opp.match.reasons[0] || 'Evaluated against your profile skills and preferences.'}
          </p>
        </div>

        {opp.required_skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {opp.required_skills.slice(0, 5).map((skill) => {
              const matched = opp.match.matched_skills.includes(skill);
              return (
                <span
                  key={skill}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    matched
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                      : 'bg-slate-800/80 text-slate-300 border border-slate-700/60'
                  }`}
                >
                  {skill}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => onSelect(opp)}>
            Inspect & Plan
          </Button>
          {onToggleCompare && (
            <Button
              size="sm"
              variant={compareSelected ? 'primary' : 'ghost'}
              onClick={() => onToggleCompare(opp.id)}
            >
              {compareSelected ? 'Comparing' : 'Compare'}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <a
            href={opp.source_url}
            target="_blank"
            rel="noreferrer"
            title={`Source: ${opp.source_url}`}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-cyan-300 hover:bg-slate-800/80"
          >
            Source <ExternalLink className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={() => onToggleSave(opp)}
            title={opp.is_saved ? 'Remove from Saved' : 'Save Opportunity'}
            className={`rounded-lg p-1.5 transition-colors ${
              opp.is_saved
                ? 'bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {opp.is_saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
