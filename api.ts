import type {
  ApplicationHistoryEntry,
  ApplicationStatus,
  DiscoveryRun,
  EnvStatus,
  Opportunity,
  ResumeRecord,
  RoadmapStep,
  SkillGapPlan,
  UserProfile,
  XpSummary,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export const api = {
  getSettingsStatus: () => requestJson<EnvStatus>('/api/settings/status'),
  saveSettingsKeys: (payload: { tinyfish_api_key?: string; gemini_api_key?: string }) =>
    requestJson<{ ok: boolean; env: EnvStatus }>('/api/settings/keys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  testTinyFish: () =>
    requestJson<{ ok: boolean; message?: string; error?: string }>('/api/settings/test-tinyfish', {
      method: 'POST',
    }),

  getProfile: () => requestJson<UserProfile>('/api/profile'),
  updateProfile: (patch: Partial<UserProfile>) =>
    requestJson<{ profile: UserProfile; xp: XpSummary }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getOpportunities: () => requestJson<{ opportunities: Opportunity[] }>('/api/opportunities'),
  saveOpportunity: (id: number, saved: boolean) =>
    requestJson<{ opportunity: Opportunity; xp: XpSummary }>(`/api/opportunities/${id}/save`, {
      method: 'POST',
      body: JSON.stringify({ saved }),
    }),
  updateTracking: (id: number, status: ApplicationStatus, notes?: string) =>
    requestJson<{ opportunity: Opportunity; history: ApplicationHistoryEntry[]; xp: XpSummary }>(
      `/api/opportunities/${id}/tracking`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, notes }),
      }
    ),
  deleteOpportunity: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/opportunities/${id}`, { method: 'DELETE' }),

  getSkillGap: (id: number) => requestJson<SkillGapPlan>(`/api/opportunities/${id}/skill-gap`),
  getRoadmap: (id: number) => requestJson<{ steps: RoadmapStep[] }>(`/api/opportunities/${id}/roadmap`),
  toggleRoadmapStep: (stepId: number, completed: boolean) =>
    requestJson<{ step: RoadmapStep; xp: XpSummary }>(`/api/roadmap/${stepId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),

  getDiscoveryRuns: () => requestJson<{ runs: DiscoveryRun[] }>('/api/discover/runs'),

  async streamDiscovery(
    payload: { query: string; category: string; customUrl?: string; maxItems?: number },
    handlers: {
      onRun?: (run: DiscoveryRun) => void;
      onProgress?: (evt: { type: string; message: string; streaming_url?: string; tinyfish_run_id?: string }) => void;
      onDone?: (data: { run: DiscoveryRun; opportunities: Opportunity[]; xp: XpSummary }) => void;
      onFailure?: (data: { error: string; code: string; run: DiscoveryRun | null }) => void;
    }
  ) {
    const resp = await fetch('/api/discover/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok || !resp.body) {
      throw new Error(`Discovery stream failed (${resp.status})`);
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let currentEvent = 'message';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          const raw = line.slice(5).trim();
          if (!raw) continue;
          try {
            const parsed = JSON.parse(raw);
            if (currentEvent === 'run') handlers.onRun?.(parsed);
            else if (currentEvent === 'progress') handlers.onProgress?.(parsed);
            else if (currentEvent === 'done') handlers.onDone?.(parsed);
            else if (currentEvent === 'failure') handlers.onFailure?.(parsed);
          } catch {
            // ignore malformed event chunk
          }
        }
      }
    }
  },

  getResume: () => requestJson<{ resume: ResumeRecord | null }>('/api/resume'),
  async uploadResume(file: File) {
    const formData = new FormData();
    formData.append('resume', file);
    const resp = await fetch('/api/resume/upload', { method: 'POST', body: formData });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error((data as { error?: string }).error || 'Upload failed');
    }
    return data as { resume: ResumeRecord; used_gemini: boolean; xp: XpSummary };
  },

  chatAssistant: (question: string, focusOpportunityId?: number) =>
    requestJson<{
      reply: string;
      engine: 'gemini' | 'grounded-local';
      cited_opportunities: Array<{
        id: number;
        title: string;
        organization: string;
        category: string;
        match_score: number;
        source_url: string;
        application_url: string | null;
        deadline: string | null;
      }>;
    }>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ question, focusOpportunityId }),
    }),

  getXp: () => requestJson<XpSummary>('/api/xp'),
  getHistory: () => requestJson<{ history: ApplicationHistoryEntry[] }>('/api/history'),
};
