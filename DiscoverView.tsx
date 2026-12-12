import { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Badge, Button, Card } from '../components/ui';
import { api } from '../lib/api';
import { formatRelativeDate } from '../lib/utils';
import type { DiscoveryRun, EnvStatus, NavSection, Opportunity, XpSummary } from '../types';

const CATEGORIES = ['All', 'Internship', 'Hackathon', 'Scholarship', 'Grant', 'Startup Program'];

export function DiscoverView({
  envStatus,
  runs,
  discoveredOpps,
  onDiscoveryComplete,
  onSelectOpp,
  onToggleSave,
  onNavigate,
}: {
  envStatus: EnvStatus;
  runs: DiscoveryRun[];
  discoveredOpps: Opportunity[];
  onDiscoveryComplete: (payload: {
    run: DiscoveryRun;
    opportunities: Opportunity[];
    xp: XpSummary;
  }) => void;
  onSelectOpp: (opp: Opportunity) => void;
  onToggleSave: (opp: Opportunity) => void;
  onNavigate: (tab: NavSection) => void;
}) {
  const [query, setQuery] = useState('AI ML student hackathons and internships');
  const [category, setCategory] = useState('Hackathon');
  const [customUrl, setCustomUrl] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [liveLogs, setLiveLogs] = useState<Array<{ type: string; message: string }>>([]);
  const [streamingUrl, setStreamingUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastExtracted, setLastExtracted] = useState<Opportunity[]>([]);

  const handleDiscover = async () => {
    setIsRunning(true);
    setErrorMsg(null);
    setStreamingUrl(null);
    setLiveLogs([{ type: 'INIT', message: 'Launching TinyFish autonomous web navigation...' }]);

    try {
      await api.streamDiscovery(
        { query, category, customUrl: customUrl.trim() || undefined, maxItems: 8 },
        {
          onProgress: (evt) => {
            if (evt.streaming_url) setStreamingUrl(evt.streaming_url);
            if (evt.type !== 'HEARTBEAT') {
              setLiveLogs((prev) => [...prev, { type: evt.type, message: evt.message }]);
            }
          },
          onDone: (data) => {
            setLastExtracted(data.opportunities);
            setLiveLogs((prev) => [
              ...prev,
              {
                type: 'DONE',
                message: `Extracted ${data.opportunities.length} live opportunities from source.`,
              },
            ]);
            onDiscoveryComplete(data);
          },
          onFailure: (fail) => {
            setErrorMsg(fail.error || 'TinyFish live discovery failed.');
            setLiveLogs((prev) => [...prev, { type: 'ERROR', message: fail.error }]);
          },
        }
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Discovery stream failed.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="cyan">
                <Radio className="h-3 w-3" /> Live TinyFish Web Agent
              </Badge>
              <Badge variant={envStatus.tinyfish_configured ? 'emerald' : 'amber'}>
                {envStatus.tinyfish_configured
                  ? `API Key Ready (${envStatus.tinyfish_hint})`
                  : 'API Key Not Configured'}
              </Badge>
            </div>
            <h2 className="mt-2 text-xl font-bold text-white">
              Autonomous Opportunity Discovery Studio
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Navigates live opportunity websites using TinyFish `/v1/automation/run-sse`, extracts
              structured fields, verifies source links, and ranks matches against your profile.
            </p>
          </div>
          {!envStatus.tinyfish_configured && (
            <Button variant="secondary" size="sm" onClick={() => onNavigate('settings')}>
              Configure TinyFish Key in Settings
            </Button>
          )}
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="text-xs text-slate-400">Opportunity Search Focus</label>
            <div className="relative mt-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Summer SWE internships, AI hackathons, STEM scholarships"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="text-xs text-slate-400">Category Target</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="text-xs text-slate-400">Custom Target URL (optional)</label>
            <div className="relative mt-1">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://devpost.com/hackathons"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="lg" disabled={isRunning} onClick={handleDiscover}>
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Navigating Live Website...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Launch Live TinyFish Discovery
              </>
            )}
          </Button>
          {streamingUrl && (
            <a
              href={streamingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              Watch Live TinyFish Browser Session <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Live Telemetry & Errors */}
        {(liveLogs.length > 0 || errorMsg) && (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Terminal className="h-4 w-4" /> Real-Time TinyFish SSE Log
              </div>
              <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto font-mono text-xs">
                {liveLogs.map((log, idx) => (
                  <div key={idx} className="flex gap-2">
                    <span
                      className={`shrink-0 font-semibold ${
                        log.type === 'ERROR'
                          ? 'text-rose-400'
                          : log.type === 'DONE'
                            ? 'text-emerald-400'
                            : 'text-cyan-400'
                      }`}
                    >
                      [{log.type}]
                    </span>
                    <span className="text-slate-300 break-words">{log.message}</span>
                  </div>
                ))}
              </div>
            </div>

            {errorMsg ? (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                  <AlertCircle className="h-4 w-4 text-rose-400" />
                  Live Discovery Failed
                </div>
                <p className="mt-2 text-xs leading-relaxed text-rose-100">{errorMsg}</p>
                <p className="mt-2 text-[11px] text-rose-200/80">
                  OPPORTUNITYX does not substitute fake or mocked opportunities when TinyFish fails.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={handleDiscover}>
                    <RotateCcw className="h-3.5 w-3.5" /> Retry Discovery
                  </Button>
                  <Button size="sm" onClick={() => onNavigate('settings')}>
                    Open API Settings
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="text-xs font-semibold text-slate-300">Recent Discovery Runs</div>
                <div className="mt-2 max-h-44 space-y-2 overflow-y-auto">
                  {runs.slice(0, 6).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{r.query}</div>
                        <div className="truncate text-[11px] text-slate-400">
                          {r.target_urls[0]} · {formatRelativeDate(r.created_at)}
                        </div>
                      </div>
                      <Badge
                        variant={
                          r.status === 'completed'
                            ? 'emerald'
                            : r.status === 'failed'
                              ? 'rose'
                              : 'cyan'
                        }
                      >
                        {r.status === 'completed' ? `${r.items_found} found` : r.status}
                      </Badge>
                    </div>
                  ))}
                  {runs.length === 0 && (
                    <p className="text-xs text-slate-500">No discovery runs recorded yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Extracted Opportunities */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">
            {lastExtracted.length > 0
              ? `Latest Extracted Results (${lastExtracted.length})`
              : `All Live-Discovered Opportunities (${discoveredOpps.length})`}
          </h3>
        </div>
        {(lastExtracted.length > 0 ? lastExtracted : discoveredOpps).length === 0 ? (
          <Card className="text-center py-10">
            <p className="text-sm text-slate-300">
              Launch a live TinyFish scan above to discover and extract real opportunities.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {(lastExtracted.length > 0 ? lastExtracted : discoveredOpps).map((opp) => (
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
    </div>
  );
}
