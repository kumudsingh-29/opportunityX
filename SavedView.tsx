import { useState } from 'react';
import { BookmarkCheck, Columns3, ExternalLink } from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Badge, Button, Card } from '../components/ui';
import type { Opportunity } from '../types';

export function SavedView({
  opportunities,
  onSelectOpp,
  onToggleSave,
}: {
  opportunities: Opportunity[];
  onSelectOpp: (opp: Opportunity) => void;
  onToggleSave: (opp: Opportunity) => void;
}) {
  const saved = opportunities.filter((o) => o.is_saved);
  const [compareIds, setCompareIds] = useState<number[]>([]);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedOpps = saved.filter((o) => compareIds.includes(o.id));

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <BookmarkCheck className="h-5 w-5 text-cyan-400" />
              Saved Opportunities & Side-by-Side Comparison
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Select up to 3 saved opportunities using "Compare" to evaluate deadlines, rewards,
              eligibility, and required skills side-by-side.
            </p>
          </div>
          {compareIds.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => setCompareIds([])}>
              Clear Comparison ({compareIds.length})
            </Button>
          )}
        </div>
      </Card>

      {comparedOpps.length >= 2 && (
        <Card className="overflow-x-auto">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Columns3 className="h-4 w-4 text-cyan-400" />
            Opportunity Comparison Matrix
          </h3>
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Dimension</th>
                {comparedOpps.map((o) => (
                  <th key={o.id} className="py-2 pr-4 font-semibold text-white">
                    {o.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Match Score</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    <Badge variant="cyan">{o.match.overall_score}%</Badge>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Category</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    {o.category}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Deadline</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    {o.deadline || 'Unknown'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Rewards</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    {o.rewards || 'Not specified'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Eligibility</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    <div className="font-semibold text-white">{o.match.eligibility_status}</div>
                    <div className="text-[11px] text-slate-400">{o.eligibility || 'Unknown'}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Required Skills</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    {o.required_skills.join(', ') || 'None extracted'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-400">Source Link</td>
                {comparedOpps.map((o) => (
                  <td key={o.id} className="py-2.5 pr-4">
                    <a
                      href={o.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                    >
                      {o.source_domain} <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </Card>
      )}

      {saved.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-slate-300">
            No saved opportunities yet. Click the bookmark icon on any opportunity card to save it.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {saved.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opp={opp}
              onSelect={onSelectOpp}
              onToggleSave={onToggleSave}
              compareSelected={compareIds.includes(opp.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      )}
    </div>
  );
}
