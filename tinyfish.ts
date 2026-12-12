import { getTinyFishApiKey } from './envConfig.js';
import {
  createDiscoveryRun,
  updateDiscoveryRun,
  upsertOpportunity,
} from './db.js';
import {
  extractSkillsFromText,
  normalizeCategory,
  parseDeadlineIso,
} from './matching.js';
import type {
  DiscoveryProgressEntry,
  DiscoveryRun,
  OpportunityCategory,
  OpportunityRecord,
  TrustChecks,
} from './types.js';

const TINYFISH_SSE_ENDPOINT = 'https://agent.tinyfish.ai/v1/automation/run-sse';

export interface DiscoveryTarget {
  url: string;
  category: OpportunityCategory;
  label: string;
}

const DEFAULT_TARGETS_BY_CATEGORY: Record<string, DiscoveryTarget[]> = {
  Hackathon: [
    { url: 'https://devpost.com/hackathons', category: 'Hackathon', label: 'Devpost Hackathons' },
    { url: 'https://mlh.io/seasons/2026/events', category: 'Hackathon', label: 'MLH 2026 Season' },
  ],
  Internship: [
    { url: 'https://www.ycombinator.com/jobs/role/software-engineer', category: 'Internship', label: 'Y Combinator Jobs' },
    { url: 'https://internshala.com/internships/', category: 'Internship', label: 'Internshala' },
  ],
  Scholarship: [
    { url: 'https://www.scholarships.com/financial-aid/college-scholarships/', category: 'Scholarship', label: 'Scholarships.com' },
    { url: 'https://bold.org/scholarships/', category: 'Scholarship', label: 'Bold.org Scholarships' },
  ],
  Grant: [
    { url: 'https://www.nsf.gov/funding/', category: 'Grant', label: 'NSF Funding' },
    { url: 'https://www.f6s.com/programs', category: 'Grant', label: 'F6S Grants & Programs' },
  ],
  'Startup Program': [
    { url: 'https://www.ycombinator.com/apply', category: 'Startup Program', label: 'Y Combinator' },
    { url: 'https://www.f6s.com/programs', category: 'Startup Program', label: 'F6S Accelerators' },
  ],
};

export function selectTargets(category: string, customUrl?: string): DiscoveryTarget[] {
  if (customUrl && customUrl.trim()) {
    const trimmed = customUrl.trim();
    const cat = normalizeCategory(category, 'Internship');
    return [{ url: trimmed, category: cat, label: trimmed }];
  }
  if (category && category !== 'All' && DEFAULT_TARGETS_BY_CATEGORY[category]) {
    return [DEFAULT_TARGETS_BY_CATEGORY[category][0]];
  }
  // When "All" is selected, pick the highest-signal live source based on category rotation or Hackathon + Internship
  return [DEFAULT_TARGETS_BY_CATEGORY.Hackathon[0]];
}

const OPPORTUNITY_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    opportunities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          organization: { type: 'string' },
          category: { type: 'string' },
          deadline: { type: 'string' },
          eligibility: { type: 'string' },
          rewards: { type: 'string' },
          location: { type: 'string' },
          description: { type: 'string' },
          required_skills: {
            type: 'array',
            items: { type: 'string' },
          },
          application_url: { type: 'string' },
          source_url: { type: 'string' },
        },
        required: ['title'],
      },
    },
  },
  required: ['opportunities'],
};

interface RawTinyFishOpportunity {
  title?: string;
  organization?: string;
  category?: string;
  deadline?: string;
  eligibility?: string;
  rewards?: string;
  location?: string;
  description?: string;
  required_skills?: string[];
  application_url?: string;
  source_url?: string;
}

async function checkUrlReachable(url: string | null): Promise<boolean> {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    }).catch(() => null);
    clearTimeout(timer);
    if (resp && resp.status < 500) return true;
    return false;
  } catch {
    return false;
  }
}

async function buildTrustChecks(
  opp: RawTinyFishOpportunity,
  sourceUrl: string,
  sourceVerifiedByTinyFish: boolean
): Promise<TrustChecks> {
  const appUrl = opp.application_url?.trim() || null;
  const hasAppLink = Boolean(appUrl && /^https?:\/\//i.test(appUrl));
  const elig = (opp.eligibility || '').trim();
  const hasElig = Boolean(elig && !/^unknown$/i.test(elig) && !/^n\/a$/i.test(elig));
  const deadline = (opp.deadline || '').trim();
  const hasDeadline = Boolean(deadline && !/^unknown$/i.test(deadline) && !/^n\/a$/i.test(deadline));

  const reachable = sourceVerifiedByTinyFish || (await checkUrlReachable(sourceUrl));
  const missing: string[] = [];
  if (!hasAppLink) missing.push('application link');
  if (!hasElig) missing.push('eligibility criteria');
  if (!hasDeadline) missing.push('deadline');

  const note =
    missing.length === 0 && reachable
      ? 'Extracted live via TinyFish; key fields and links present (not an official endorsement).'
      : `Live-extracted via TinyFish; missing or unverified: ${missing.join(', ') || 'none'}.`;

  return {
    has_application_link: hasAppLink,
    has_eligibility_info: hasElig,
    has_deadline: hasDeadline,
    source_accessible: reachable,
    verification_note: note,
    checked_at: new Date().toISOString(),
  };
}

function safeDomain(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
}

export interface LiveStreamCallbacks {
  onRunCreated?: (run: DiscoveryRun) => void;
  onEvent?: (event: { type: string; message: string; streaming_url?: string; tinyfish_run_id?: string }) => void;
}

export async function runTinyFishDiscovery(
  params: {
    query: string;
    category: string;
    customUrl?: string;
    maxItems?: number;
  },
  callbacks?: LiveStreamCallbacks
): Promise<{
  run: DiscoveryRun;
  opportunities: OpportunityRecord[];
}> {
  const apiKey = getTinyFishApiKey();
  const targets = selectTargets(params.category, params.customUrl);
  const run = createDiscoveryRun(
    params.query || `${params.category} opportunities`,
    params.category || 'All',
    targets.map((t) => t.url)
  );
  callbacks?.onRunCreated?.(run);

  const logs: DiscoveryProgressEntry[] = [];
  const pushLog = (type: string, message: string) => {
    logs.push({ timestamp: new Date().toISOString(), type, message });
  };

  if (!apiKey) {
    const errMsg =
      'TINYFISH_API_KEY is not configured in backend .env. Add the organizer-provided TinyFish API key in .env or Settings to execute live website navigation.';
    pushLog('ERROR', errMsg);
    const failedRun = updateDiscoveryRun(run.id, {
      status: 'failed',
      error_message: errMsg,
      progress_logs: logs,
      finished_at: new Date().toISOString(),
    })!;
    callbacks?.onEvent?.({ type: 'ERROR', message: errMsg });
    throw Object.assign(new Error(errMsg), { code: 'MISSING_API_KEY', run: failedRun });
  }

  const target = targets[0];
  const limit = Math.min(Math.max(params.maxItems || 8, 3), 15);
  const focusClause = params.query.trim()
    ? `matching "${params.query.trim()}"`
    : `in the "${target.category}" category`;

  const goal = [
    `Navigate this page and extract up to ${limit} real, currently listed opportunities ${focusClause}.`,
    `For each opportunity found on the page (or by clicking into listings if needed), extract:`,
    `- title (exact opportunity name)`,
    `- organization (host, company, or institution)`,
    `- category (Internship, Hackathon, Scholarship, Grant, or Startup Program)`,
    `- deadline (exact deadline date/text if shown; omit or leave empty if not shown — do not invent)`,
    `- eligibility (who can apply, student year/degree/region if shown; leave empty if not shown)`,
    `- rewards (prize pool, stipend, funding, or grant amount if shown)`,
    `- location (Remote, Online, or city/country)`,
    `- description (concise 1-2 sentence summary from the listing)`,
    `- required_skills (array of relevant technical skills mentioned)`,
    `- application_url (direct apply link or listing detail URL)`,
    `- source_url (exact URL of the listing or page)`,
    `Only return real items visibly present on the website. Do not fabricate missing fields.`,
  ].join('\n');

  pushLog('INIT', `Connecting to TinyFish Web Agent (${TINYFISH_SSE_ENDPOINT}) for ${target.url}`);
  updateDiscoveryRun(run.id, { progress_logs: logs });
  callbacks?.onEvent?.({ type: 'INIT', message: `Targeting ${target.url}` });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 180_000);

  try {
    const response = await fetch(TINYFISH_SSE_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({
        url: target.url,
        goal,
        browser_profile: 'lite',
        output_schema: OPPORTUNITY_OUTPUT_SCHEMA,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      const errMsg = `TinyFish API returned HTTP ${response.status}: ${errorText || response.statusText}`;
      pushLog('ERROR', errMsg);
      const failedRun = updateDiscoveryRun(run.id, {
        status: 'failed',
        error_message: errMsg,
        progress_logs: logs,
        finished_at: new Date().toISOString(),
      })!;
      callbacks?.onEvent?.({ type: 'ERROR', message: errMsg });
      throw Object.assign(new Error(errMsg), { code: 'TINYFISH_API_ERROR', run: failedRun });
    }

    if (!response.body) {
      throw new Error('TinyFish SSE response had no readable stream body.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let tinyfishRunId: string | null = null;
    let streamingUrl: string | null = null;
    let completePayload: Record<string, unknown> | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const jsonPart = trimmed.slice(5).trim();
        if (!jsonPart || jsonPart === '[DONE]') continue;

        let evt: Record<string, unknown>;
        try {
          evt = JSON.parse(jsonPart) as Record<string, unknown>;
        } catch {
          continue;
        }

        const evtType = String(evt.type || 'EVENT').toUpperCase();
        if (evt.run_id && !tinyfishRunId) {
          tinyfishRunId = String(evt.run_id);
        }

        if (evtType === 'STARTED') {
          const msg = `TinyFish automation started (run_id: ${tinyfishRunId || 'pending'})`;
          pushLog('STARTED', msg);
          updateDiscoveryRun(run.id, { tinyfish_run_id: tinyfishRunId, progress_logs: logs });
          callbacks?.onEvent?.({ type: 'STARTED', message: msg, tinyfish_run_id: tinyfishRunId || undefined });
        } else if (evtType === 'STREAMING_URL' && evt.streaming_url) {
          streamingUrl = String(evt.streaming_url);
          const msg = `Live browser stream ready`;
          pushLog('STREAMING_URL', streamingUrl);
          updateDiscoveryRun(run.id, { streaming_url: streamingUrl, progress_logs: logs });
          callbacks?.onEvent?.({ type: 'STREAMING_URL', message: msg, streaming_url: streamingUrl });
        } else if (evtType === 'PROGRESS') {
          const purpose = String(evt.purpose || evt.message || 'Navigating page...');
          pushLog('PROGRESS', purpose);
          updateDiscoveryRun(run.id, { progress_logs: logs });
          callbacks?.onEvent?.({ type: 'PROGRESS', message: purpose });
        } else if (evtType === 'HEARTBEAT') {
          callbacks?.onEvent?.({ type: 'HEARTBEAT', message: 'Waiting for browser agent step...' });
        } else if (evtType === 'COMPLETE') {
          completePayload = evt;
          pushLog('COMPLETE', `TinyFish finished with status ${String(evt.status || 'COMPLETED')}`);
          callbacks?.onEvent?.({
            type: 'COMPLETE',
            message: `Extraction completed (${String(evt.status || 'COMPLETED')})`,
          });
        } else if (evtType === 'ERROR' || evtType === 'FAILED') {
          const errDetail = String(evt.error || evt.message || 'TinyFish run failed');
          throw new Error(errDetail);
        }
      }
    }

    if (!completePayload) {
      throw new Error('TinyFish stream ended without a COMPLETE event.');
    }

    const terminalStatus = String(completePayload.status || 'COMPLETED').toUpperCase();
    if (terminalStatus === 'FAILED' || terminalStatus === 'CANCELLED') {
      const reason = String(completePayload.error || `TinyFish run ended with status ${terminalStatus}`);
      throw new Error(reason);
    }

    const rawResult = (completePayload.result || completePayload.resultJson || {}) as Record<string, unknown>;
    const rawItems: RawTinyFishOpportunity[] = Array.isArray(rawResult.opportunities)
      ? (rawResult.opportunities as RawTinyFishOpportunity[])
      : Array.isArray(rawResult)
        ? (rawResult as unknown as RawTinyFishOpportunity[])
        : [];

    const savedOpportunities: OpportunityRecord[] = [];
    for (const item of rawItems) {
      const title = (item.title || '').trim();
      if (!title) continue;

      const sourceUrl =
        (item.source_url && /^https?:\/\//i.test(item.source_url.trim())
          ? item.source_url.trim()
          : null) ||
        (item.application_url && /^https?:\/\//i.test(item.application_url.trim())
          ? item.application_url.trim()
          : null) ||
        target.url;

      const appUrl =
        item.application_url && /^https?:\/\//i.test(item.application_url.trim())
          ? item.application_url.trim()
          : null;

      const deadlineStr = item.deadline?.trim() || null;
      const skills =
        Array.isArray(item.required_skills) && item.required_skills.length > 0
          ? item.required_skills.map((s) => String(s).trim()).filter(Boolean)
          : extractSkillsFromText(`${title} ${item.description || ''}`);

      const trust = await buildTrustChecks(item, sourceUrl, true);
      const record = upsertOpportunity({
        title,
        organization: (item.organization || '').trim() || safeDomain(sourceUrl),
        category: normalizeCategory(item.category, target.category),
        deadline: deadlineStr,
        deadline_iso: parseDeadlineIso(deadlineStr),
        eligibility: item.eligibility?.trim() || null,
        rewards: item.rewards?.trim() || null,
        location: item.location?.trim() || null,
        description: item.description?.trim() || null,
        required_skills: skills,
        application_url: appUrl,
        source_url: sourceUrl,
        source_domain: safeDomain(sourceUrl),
        trust_checks: trust,
        discovery_query: params.query || params.category,
        discovery_run_id: run.id,
        discovered_at: new Date().toISOString(),
      });
      savedOpportunities.push(record);
    }

    const finishedRun = updateDiscoveryRun(run.id, {
      tinyfish_run_id: tinyfishRunId,
      streaming_url: streamingUrl,
      status: 'completed',
      progress_logs: logs,
      items_found: savedOpportunities.length,
      finished_at: new Date().toISOString(),
    })!;

    return { run: finishedRun, opportunities: savedOpportunities };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const message = isAbort
      ? 'TinyFish navigation timed out after 180 seconds. Try a more specific URL or retry.'
      : err instanceof Error
        ? err.message
        : 'Unknown TinyFish error';

    pushLog('ERROR', message);
    const failedRun = updateDiscoveryRun(run.id, {
      status: 'failed',
      error_message: message,
      progress_logs: logs,
      finished_at: new Date().toISOString(),
    })!;
    callbacks?.onEvent?.({ type: 'ERROR', message });
    throw Object.assign(new Error(message), { code: isAbort ? 'TIMEOUT' : 'DISCOVERY_FAILED', run: failedRun });
  } finally {
    clearTimeout(timeout);
  }
}
