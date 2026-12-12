import { useEffect, useState } from 'react';
import { CheckSquare, Clock, ExternalLink } from 'lucide-react';
import { Badge, Card } from '../components/ui';
import { api } from '../lib/api';
import { formatRelativeDate } from '../lib/utils';
import type { ApplicationHistoryEntry, ApplicationStatus, Opportunity, XpSummary } from '../types';

const STATUSES: ApplicationStatus[] = [
  'Interested',
  'Preparing',
  'Applied',
  'Shortlisted',
  'Rejected',
  'Selected',
];

export function TrackerView({
  opportunities,
  onSelectOpp,
  onUpdated,
  onXpUpdated,
}: {
  opportunities: Opportunity[];
  onSelectOpp: (opp: Opportunity) => void;
  onUpdated: (opp: Opportunity) => void;
  onXpUpdated: (xp: XpSummary) => void;
}) {
  const [history, setHistory] = useState<ApplicationHistoryEntry[]>([]);
  const tracked = opportunities.filter((o) => o.is_saved || o.application_status);

  const loadHistory = () => {
    api.getHistory().then((res) => setHistory(res.history)).catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, [opportunities.length]);

  const handleStatusChange = async (opp: Opportunity, status: ApplicationStatus) => {
    const res = await api.updateTracking(opp.id, status, opp.notes);
    onUpdated(res.opportunity);
    onXpUpdated(res.xp);
    loadHistory();
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="flex items-center gap-2 text-xl font-bold text-white">
          <CheckSquare className="h-5 w-5 text-cyan-400" />
          Application Tracker
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Track saved opportunities across Interested, Preparing, Applied, Shortlisted, Rejected, and
          Selected stages.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {STATUSES.map((st) => {
            const count = tracked.filter((o) => (o.application_status || 'Interested') === st).length;
            return (
              <div
                key={st}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center"
              >
                <div className="text-lg font-bold text-white">{count}</div>
                <div className="text-[11px] text-slate-400">{st}</div>
              </div>
            );
          })}
        </div>
      </Card>

      {tracked.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-slate-300">
            Save an opportunity from Dashboard or Discover to start tracking your application.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {tracked.map((opp) => (
              <Card key={opp.id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectOpp(opp)}
                    className="text-left text-sm font-semibold text-white hover:text-cyan-300"
                  >
                    {opp.title}
                  </button>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{opp.organization}</span>
                    <span>·</span>
                    <span>Deadline: {opp.deadline || 'Unknown'}</span>
                    <a
                      href={opp.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="cyan">{opp.match.overall_score}% match</Badge>
                  <select
                    value={opp.application_status || 'Interested'}
                    onChange={(e) => handleStatusChange(opp, e.target.value as ApplicationStatus)}
                    className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </Card>
            ))}
          </div>

          <Card>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Clock className="h-4 w-4 text-violet-400" />
              Recent Application History
            </h3>
            <div className="mt-3 max-h-96 space-y-2.5 overflow-y-auto">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No status changes recorded yet.</p>
              ) : (
                history.slice(0, 15).map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="purple">{h.to_status}</Badge>
                      <span className="text-[11px] text-slate-500">
                        {formatRelativeDate(h.changed_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-300">{h.note}</p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
