import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Circle,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ApplicationStatus, Opportunity, RoadmapStep, SkillGapPlan, XpSummary } from '../types';
import { Badge, Button, ProgressBar } from './ui';

const STATUSES: ApplicationStatus[] = [
  'Interested',
  'Preparing',
  'Applied',
  'Shortlisted',
  'Rejected',
  'Selected',
];

export function OpportunityModal({
  opp,
  onClose,
  onUpdated,
  onXpUpdated,
  onAskAssistant,
}: {
  opp: Opportunity;
  onClose: () => void;
  onUpdated: (updated: Opportunity) => void;
  onXpUpdated: (xp: XpSummary) => void;
  onAskAssistant: (opp: Opportunity) => void;
}) {
  const [steps, setSteps] = useState<RoadmapStep[]>([]);
  const [skillGap, setSkillGap] = useState<SkillGapPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState(opp.notes || '');
  const [savingStatus, setSavingStatus] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.getRoadmap(opp.id), api.getSkillGap(opp.id)])
      .then(([rm, sg]) => {
        if (!active) return;
        setSteps(rm.steps);
        setSkillGap(sg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [opp.id]);

  const handleToggleStep = async (step: RoadmapStep) => {
    const res = await api.toggleRoadmapStep(step.id, !step.completed);
    setSteps((prev) => prev.map((s) => (s.id === step.id ? res.step : s)));
    onXpUpdated(res.xp);
  };

  const handleStatusChange = async (status: ApplicationStatus) => {
    setSavingStatus(true);
    try {
      const res = await api.updateTracking(opp.id, status, notes);
      onUpdated(res.opportunity);
      onXpUpdated(res.xp);
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveToggle = async () => {
    const res = await api.saveOpportunity(opp.id, !opp.is_saved);
    onUpdated(res.opportunity);
    onXpUpdated(res.xp);
  };

  const completedCount = steps.filter((s) => s.completed).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="glass-card relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="pr-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="purple">{opp.category}</Badge>
            <Badge variant="cyan">
              <Sparkles className="h-3 w-3" /> {opp.match.overall_score}% Match
            </Badge>
            <Badge
              variant={
                opp.match.eligibility_status === 'Eligible'
                  ? 'emerald'
                  : opp.match.eligibility_status === 'Not eligible'
                    ? 'rose'
                    : 'amber'
              }
            >
              {opp.match.eligibility_status}
            </Badge>
          </div>
          <h2 className="mt-2 text-2xl font-bold text-white">{opp.title}</h2>
          <p className="text-sm text-slate-300">
            {opp.organization} · {opp.location || 'Location Unknown'} · Deadline:{' '}
            <span className="font-semibold text-cyan-300">{opp.deadline || 'Unknown'}</span>
          </p>
        </div>

        {opp.description && (
          <p className="mt-4 rounded-xl bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-200">
            {opp.description}
          </p>
        )}

        {/* Links & Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {opp.application_url && (
            <a
              href={opp.application_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500"
            >
              Apply on Official Link <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <a
            href={opp.source_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-100 hover:border-cyan-500/50"
          >
            Original Source ({opp.source_domain}) <ExternalLink className="h-4 w-4" />
          </a>
          <Button variant="secondary" onClick={handleSaveToggle}>
            {opp.is_saved ? <BookmarkCheck className="h-4 w-4 text-cyan-300" /> : <Bookmark className="h-4 w-4" />}
            {opp.is_saved ? 'Saved' : 'Save Opportunity'}
          </Button>
          <Button variant="secondary" onClick={() => onAskAssistant(opp)}>
            <Sparkles className="h-4 w-4 text-cyan-300" /> Ask AI Assistant
          </Button>
        </div>

        {/* AI Match Breakdown + Why This Matches You */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="text-sm font-semibold text-white">AI Match Breakdown</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              <div>
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Skill Compatibility</span>
                  <span className="font-semibold text-cyan-300">{opp.match.skill_score}%</span>
                </div>
                <ProgressBar value={opp.match.skill_score} />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Eligibility Compatibility</span>
                  <span className="font-semibold text-emerald-300">{opp.match.eligibility_score}%</span>
                </div>
                <ProgressBar value={opp.match.eligibility_score} colorClass="from-emerald-400 to-cyan-500" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Interest Compatibility</span>
                  <span className="font-semibold text-violet-300">{opp.match.interest_score}%</span>
                </div>
                <ProgressBar value={opp.match.interest_score} colorClass="from-violet-400 to-blue-500" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-300">
                  <span>Location Compatibility</span>
                  <span className="font-semibold text-sky-300">{opp.match.location_score}%</span>
                </div>
                <ProgressBar value={opp.match.location_score} colorClass="from-sky-400 to-indigo-500" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="text-sm font-semibold text-white">Why This Matches You & Eligibility</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
              {opp.match.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs text-slate-300">
              <span className="font-semibold text-slate-200">Extracted Eligibility: </span>
              {opp.eligibility || 'Unknown (not provided on source page)'}
            </div>
          </div>
        </div>

        {/* Trust & Source Checker */}
        <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            Trust & Source Verification
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {[
              { label: 'Application Link', ok: opp.trust_checks.has_application_link },
              { label: 'Eligibility Info', ok: opp.trust_checks.has_eligibility_info },
              { label: 'Deadline Listed', ok: opp.trust_checks.has_deadline },
              { label: 'Source Accessible', ok: opp.trust_checks.source_accessible },
            ].map((chk) => (
              <div
                key={chk.label}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 ${
                  chk.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                }`}
              >
                {chk.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                {chk.label}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">{opp.trust_checks.verification_note}</p>
        </div>

        {/* Skill Gap Snapshot */}
        {skillGap && (
          <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="text-sm font-semibold text-white">Skill Gap Snapshot</h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {skillGap.matched_skills.map((s) => (
                <Badge key={`m-${s}`} variant="emerald">
                  Have: {s}
                </Badge>
              ))}
              {skillGap.missing_skills.map((s) => (
                <Badge key={`x-${s}`} variant="rose">
                  Missing: {s}
                </Badge>
              ))}
              {skillGap.matched_skills.length === 0 && skillGap.missing_skills.length === 0 && (
                <span className="text-xs text-slate-400">
                  No explicit technical skill tags were extracted from this listing.
                </span>
              )}
            </div>
          </div>
        )}

        {/* Actionable Application Roadmap */}
        <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Actionable Application Roadmap</h3>
            <span className="text-xs text-cyan-300">
              {completedCount}/{steps.length} completed
            </span>
          </div>
          {loading ? (
            <p className="mt-3 text-xs text-slate-400">Generating roadmap...</p>
          ) : (
            <div className="mt-3 space-y-2">
              {steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleToggleStep(step)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                    step.completed
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-cyan-500/40'
                  }`}
                >
                  {step.completed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {step.step_index}. {step.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-300">{step.description}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Application Status Tracker */}
        <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <h3 className="text-sm font-semibold text-white">Application Tracker</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {STATUSES.map((st) => (
              <Button
                key={st}
                size="sm"
                disabled={savingStatus}
                variant={opp.application_status === st ? 'primary' : 'secondary'}
                onClick={() => handleStatusChange(st)}
              >
                {st}
              </Button>
            ))}
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Application notes, referral contacts, or submission confirmation ID..."
            rows={2}
            className="mt-3 w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
