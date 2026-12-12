import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Layers, XCircle } from 'lucide-react';
import { Badge, Card } from '../components/ui';
import { api } from '../lib/api';
import type { Opportunity, SkillGapPlan } from '../types';

export function SkillGapView({ opportunities }: { opportunities: Opportunity[] }) {
  const [selectedId, setSelectedId] = useState<number | ''>(opportunities[0]?.id ?? '');
  const [plan, setPlan] = useState<SkillGapPlan | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedId && opportunities.length > 0) {
      setSelectedId(opportunities[0].id);
    }
  }, [opportunities, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api
      .getSkillGap(Number(selectedId))
      .then(setPlan)
      .finally(() => setLoading(false));
  }, [selectedId]);

  if (opportunities.length === 0) {
    return (
      <Card className="py-10 text-center">
        <p className="text-sm text-slate-300">
          Discover at least one live opportunity first to analyze your skill gap.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <Layers className="h-5 w-5 text-cyan-400" />
              Skill Gap Analyzer & Learning Roadmap
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Compare your profile & resume skills against any live-extracted opportunity.
            </p>
          </div>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="max-w-md rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white"
          >
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title} ({o.match.overall_score}% match)
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading && <Card className="text-xs text-slate-400">Calculating skill gap...</Card>}

      {plan && !loading && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Skills You Already Have
            </h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {plan.matched_skills.length > 0 ? (
                plan.matched_skills.map((s) => (
                  <Badge key={s} variant="emerald">
                    {s}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-slate-400">No direct overlaps found yet.</span>
              )}
            </div>

            <h3 className="mt-5 flex items-center gap-2 text-sm font-semibold text-rose-300">
              <XCircle className="h-4 w-4" /> Missing / Recommended Skills
            </h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {plan.recommended_skills.length > 0 ? (
                plan.recommended_skills.map((s) => (
                  <Badge key={s} variant="rose">
                    {s}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-slate-400">
                  No missing technical skills identified from listing tags.
                </span>
              )}
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-cyan-400" /> Suggested Learning Roadmap for{' '}
              {plan.opportunity_title}
            </h3>
            <div className="mt-4 space-y-3">
              {plan.learning_roadmap.map((step, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-cyan-300">{step.phase}</div>
                    <Badge variant="purple">{step.focus}</Badge>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{step.action}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
