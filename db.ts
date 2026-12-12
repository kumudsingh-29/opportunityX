import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  ApplicationHistoryEntry,
  ApplicationStatus,
  DiscoveryProgressEntry,
  DiscoveryRun,
  OpportunityCategory,
  OpportunityRecord,
  ResumeExtracted,
  ResumeRecord,
  RoadmapStep,
  TrustChecks,
  UserProfile,
  XpEvent,
} from './types.js';

const DB_PATH = path.resolve(process.cwd(), 'opportunityx.sqlite');

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS user_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT '',
    college TEXT NOT NULL DEFAULT '',
    degree TEXT NOT NULL DEFAULT '',
    branch TEXT NOT NULL DEFAULT '',
    current_year TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '[]',
    interests TEXT NOT NULL DEFAULT '[]',
    preferred_categories TEXT NOT NULL DEFAULT '["Internship","Hackathon","Scholarship","Grant","Startup Program"]',
    preferred_location TEXT NOT NULL DEFAULT 'Remote / Global',
    career_goals TEXT NOT NULL DEFAULT '',
    onboarding_completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS discovery_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query TEXT NOT NULL,
    category TEXT NOT NULL,
    target_urls TEXT NOT NULL DEFAULT '[]',
    tinyfish_run_id TEXT,
    streaming_url TEXT,
    status TEXT NOT NULL DEFAULT 'running',
    progress_logs TEXT NOT NULL DEFAULT '[]',
    error_message TEXT,
    items_found INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    finished_at TEXT
  );

  CREATE TABLE IF NOT EXISTS opportunities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    organization TEXT NOT NULL,
    category TEXT NOT NULL,
    deadline TEXT,
    deadline_iso TEXT,
    eligibility TEXT,
    rewards TEXT,
    location TEXT,
    description TEXT,
    required_skills TEXT NOT NULL DEFAULT '[]',
    application_url TEXT,
    source_url TEXT NOT NULL,
    source_domain TEXT NOT NULL,
    trust_checks TEXT NOT NULL,
    discovery_query TEXT,
    discovery_run_id INTEGER,
    discovered_at TEXT NOT NULL,
    is_saved INTEGER NOT NULL DEFAULT 0,
    application_status TEXT,
    notes TEXT NOT NULL DEFAULT '',
    UNIQUE(title, source_url)
  );

  CREATE TABLE IF NOT EXISTS resumes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    extracted TEXT NOT NULL,
    uploaded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS roadmap_steps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    step_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    UNIQUE(opportunity_id, step_index)
  );

  CREATE TABLE IF NOT EXISTS application_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    from_status TEXT,
    to_status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    changed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS xp_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    xp INTEGER NOT NULL,
    description TEXT NOT NULL,
    badge_unlocked TEXT,
    created_at TEXT NOT NULL
  );
`);

function safeJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getOrCreateProfile(): UserProfile {
  const row = db.prepare('SELECT * FROM user_profile WHERE id = 1').get() as Record<string, unknown> | undefined;
  if (!row) {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO user_profile (id, updated_at) VALUES (1, ?)`
    ).run(now);
    return getOrCreateProfile();
  }
  return {
    id: 1,
    name: String(row.name || ''),
    college: String(row.college || ''),
    degree: String(row.degree || ''),
    branch: String(row.branch || ''),
    current_year: String(row.current_year || ''),
    skills: safeJson<string[]>(row.skills, []),
    interests: safeJson<string[]>(row.interests, []),
    preferred_categories: safeJson<OpportunityCategory[]>(row.preferred_categories, [
      'Internship',
      'Hackathon',
      'Scholarship',
      'Grant',
      'Startup Program',
    ]),
    preferred_location: String(row.preferred_location || 'Remote / Global'),
    career_goals: String(row.career_goals || ''),
    onboarding_completed: Boolean(row.onboarding_completed),
    updated_at: String(row.updated_at),
  };
}

export function updateProfile(input: Partial<Omit<UserProfile, 'id' | 'updated_at'>>): UserProfile {
  const current = getOrCreateProfile();
  const next: UserProfile = {
    ...current,
    ...input,
    id: 1,
    skills: Array.isArray(input.skills) ? input.skills : current.skills,
    interests: Array.isArray(input.interests) ? input.interests : current.interests,
    preferred_categories: Array.isArray(input.preferred_categories)
      ? input.preferred_categories
      : current.preferred_categories,
    onboarding_completed:
      typeof input.onboarding_completed === 'boolean'
        ? input.onboarding_completed
        : Boolean(
            (input.name ?? current.name).trim() &&
              ((input.skills ?? current.skills).length > 0 ||
                (input.interests ?? current.interests).length > 0)
          ),
    updated_at: new Date().toISOString(),
  };

  db.prepare(`
    UPDATE user_profile
    SET name = ?, college = ?, degree = ?, branch = ?, current_year = ?,
        skills = ?, interests = ?, preferred_categories = ?, preferred_location = ?,
        career_goals = ?, onboarding_completed = ?, updated_at = ?
    WHERE id = 1
  `).run(
    next.name,
    next.college,
    next.degree,
    next.branch,
    next.current_year,
    JSON.stringify(next.skills),
    JSON.stringify(next.interests),
    JSON.stringify(next.preferred_categories),
    next.preferred_location,
    next.career_goals,
    next.onboarding_completed ? 1 : 0,
    next.updated_at
  );

  return next;
}

function rowToOpportunity(row: Record<string, unknown>): OpportunityRecord {
  return {
    id: Number(row.id),
    title: String(row.title),
    organization: String(row.organization),
    category: row.category as OpportunityCategory,
    deadline: row.deadline ? String(row.deadline) : null,
    deadline_iso: row.deadline_iso ? String(row.deadline_iso) : null,
    eligibility: row.eligibility ? String(row.eligibility) : null,
    rewards: row.rewards ? String(row.rewards) : null,
    location: row.location ? String(row.location) : null,
    description: row.description ? String(row.description) : null,
    required_skills: safeJson<string[]>(row.required_skills, []),
    application_url: row.application_url ? String(row.application_url) : null,
    source_url: String(row.source_url),
    source_domain: String(row.source_domain),
    trust_checks: safeJson<TrustChecks>(row.trust_checks, {
      has_application_link: false,
      has_eligibility_info: false,
      has_deadline: false,
      source_accessible: false,
      verification_note: 'Not checked',
      checked_at: new Date().toISOString(),
    }),
    discovery_query: row.discovery_query ? String(row.discovery_query) : null,
    discovery_run_id: row.discovery_run_id != null ? Number(row.discovery_run_id) : null,
    discovered_at: String(row.discovered_at),
    is_saved: Boolean(row.is_saved),
    application_status: row.application_status ? (String(row.application_status) as ApplicationStatus) : null,
    notes: String(row.notes || ''),
  };
}

export function listOpportunities(): OpportunityRecord[] {
  const rows = db.prepare('SELECT * FROM opportunities ORDER BY discovered_at DESC, id DESC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(rowToOpportunity);
}

export function getOpportunityById(id: number): OpportunityRecord | null {
  const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToOpportunity(row) : null;
}

export function upsertOpportunity(
  item: Omit<OpportunityRecord, 'id' | 'is_saved' | 'application_status' | 'notes'>
): OpportunityRecord {
  const existing = db
    .prepare('SELECT id FROM opportunities WHERE title = ? AND source_url = ?')
    .get(item.title, item.source_url) as { id: number } | undefined;

  if (existing) {
    db.prepare(`
      UPDATE opportunities
      SET organization = ?, category = ?, deadline = ?, deadline_iso = ?,
          eligibility = ?, rewards = ?, location = ?, description = ?,
          required_skills = ?, application_url = ?, source_domain = ?,
          trust_checks = ?, discovery_query = ?, discovery_run_id = ?, discovered_at = ?
      WHERE id = ?
    `).run(
      item.organization,
      item.category,
      item.deadline,
      item.deadline_iso,
      item.eligibility,
      item.rewards,
      item.location,
      item.description,
      JSON.stringify(item.required_skills),
      item.application_url,
      item.source_domain,
      JSON.stringify(item.trust_checks),
      item.discovery_query,
      item.discovery_run_id,
      item.discovered_at,
      existing.id
    );
    return getOpportunityById(existing.id)!;
  }

  const info = db
    .prepare(`
      INSERT INTO opportunities (
        title, organization, category, deadline, deadline_iso, eligibility,
        rewards, location, description, required_skills, application_url,
        source_url, source_domain, trust_checks, discovery_query, discovery_run_id,
        discovered_at, is_saved, application_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, '')
    `)
    .run(
      item.title,
      item.organization,
      item.category,
      item.deadline,
      item.deadline_iso,
      item.eligibility,
      item.rewards,
      item.location,
      item.description,
      JSON.stringify(item.required_skills),
      item.application_url,
      item.source_url,
      item.source_domain,
      JSON.stringify(item.trust_checks),
      item.discovery_query,
      item.discovery_run_id,
      item.discovered_at
    );

  return getOpportunityById(Number(info.lastInsertRowid))!;
}

export function setOpportunitySaved(id: number, saved: boolean): OpportunityRecord | null {
  const opp = getOpportunityById(id);
  if (!opp) return null;
  const nextStatus = saved ? opp.application_status || 'Interested' : opp.application_status;
  db.prepare('UPDATE opportunities SET is_saved = ?, application_status = ? WHERE id = ?').run(
    saved ? 1 : 0,
    nextStatus,
    id
  );
  if (saved && !opp.application_status) {
    db.prepare(
      'INSERT INTO application_history (opportunity_id, from_status, to_status, note, changed_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, null, 'Interested', 'Saved opportunity to tracker', new Date().toISOString());
  }
  return getOpportunityById(id);
}

export function updateOpportunityTracking(
  id: number,
  status: ApplicationStatus,
  notes?: string
): OpportunityRecord | null {
  const opp = getOpportunityById(id);
  if (!opp) return null;
  const nextNotes = typeof notes === 'string' ? notes : opp.notes;
  db.prepare(
    'UPDATE opportunities SET is_saved = 1, application_status = ?, notes = ? WHERE id = ?'
  ).run(status, nextNotes, id);

  if (opp.application_status !== status) {
    db.prepare(
      'INSERT INTO application_history (opportunity_id, from_status, to_status, note, changed_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, opp.application_status, status, nextNotes || `Updated status to ${status}`, new Date().toISOString());
  }
  return getOpportunityById(id);
}

export function deleteOpportunity(id: number): boolean {
  const res = db.prepare('DELETE FROM opportunities WHERE id = ?').run(id);
  return res.changes > 0;
}

export function getApplicationHistory(opportunityId?: number): ApplicationHistoryEntry[] {
  const rows = (
    opportunityId
      ? db
          .prepare('SELECT * FROM application_history WHERE opportunity_id = ? ORDER BY changed_at DESC, id DESC')
          .all(opportunityId)
      : db.prepare('SELECT * FROM application_history ORDER BY changed_at DESC, id DESC LIMIT 100').all()
  ) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    opportunity_id: Number(r.opportunity_id),
    from_status: r.from_status ? String(r.from_status) : null,
    to_status: String(r.to_status) as ApplicationStatus,
    note: String(r.note || ''),
    changed_at: String(r.changed_at),
  }));
}

export function createDiscoveryRun(
  query: string,
  category: string,
  targetUrls: string[]
): DiscoveryRun {
  const now = new Date().toISOString();
  const info = db
    .prepare(`
      INSERT INTO discovery_runs (query, category, target_urls, status, progress_logs, created_at)
      VALUES (?, ?, ?, 'running', '[]', ?)
    `)
    .run(query, category, JSON.stringify(targetUrls), now);

  return getDiscoveryRun(Number(info.lastInsertRowid))!;
}

export function updateDiscoveryRun(
  id: number,
  patch: Partial<{
    tinyfish_run_id: string | null;
    streaming_url: string | null;
    status: 'running' | 'completed' | 'failed';
    progress_logs: DiscoveryProgressEntry[];
    error_message: string | null;
    items_found: number;
    finished_at: string | null;
  }>
): DiscoveryRun | null {
  const existing = getDiscoveryRun(id);
  if (!existing) return null;

  db.prepare(`
    UPDATE discovery_runs
    SET tinyfish_run_id = ?, streaming_url = ?, status = ?,
        progress_logs = ?, error_message = ?, items_found = ?, finished_at = ?
    WHERE id = ?
  `).run(
    patch.tinyfish_run_id !== undefined ? patch.tinyfish_run_id : existing.tinyfish_run_id,
    patch.streaming_url !== undefined ? patch.streaming_url : existing.streaming_url,
    patch.status !== undefined ? patch.status : existing.status,
    JSON.stringify(patch.progress_logs !== undefined ? patch.progress_logs : existing.progress_logs),
    patch.error_message !== undefined ? patch.error_message : existing.error_message,
    patch.items_found !== undefined ? patch.items_found : existing.items_found,
    patch.finished_at !== undefined ? patch.finished_at : existing.finished_at,
    id
  );
  return getDiscoveryRun(id);
}

export function getDiscoveryRun(id: number): DiscoveryRun | null {
  const row = db.prepare('SELECT * FROM discovery_runs WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    query: String(row.query),
    category: String(row.category),
    target_urls: safeJson<string[]>(row.target_urls, []),
    tinyfish_run_id: row.tinyfish_run_id ? String(row.tinyfish_run_id) : null,
    streaming_url: row.streaming_url ? String(row.streaming_url) : null,
    status: String(row.status) as DiscoveryRun['status'],
    progress_logs: safeJson<DiscoveryProgressEntry[]>(row.progress_logs, []),
    error_message: row.error_message ? String(row.error_message) : null,
    items_found: Number(row.items_found || 0),
    created_at: String(row.created_at),
    finished_at: row.finished_at ? String(row.finished_at) : null,
  };
}

export function listDiscoveryRuns(limit = 20): DiscoveryRun[] {
  const rows = db
    .prepare('SELECT id FROM discovery_runs ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(limit) as { id: number }[];
  return rows.map((r) => getDiscoveryRun(r.id)!).filter(Boolean);
}

export function saveResume(
  filename: string,
  rawText: string,
  extracted: ResumeExtracted
): ResumeRecord {
  const now = new Date().toISOString();
  const info = db
    .prepare('INSERT INTO resumes (filename, raw_text, extracted, uploaded_at) VALUES (?, ?, ?, ?)')
    .run(filename, rawText, JSON.stringify(extracted), now);

  return {
    id: Number(info.lastInsertRowid),
    filename,
    raw_text: rawText,
    extracted,
    uploaded_at: now,
  };
}

export function getLatestResume(): ResumeRecord | null {
  const row = db.prepare('SELECT * FROM resumes ORDER BY uploaded_at DESC, id DESC LIMIT 1').get() as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    filename: String(row.filename),
    raw_text: String(row.raw_text),
    extracted: safeJson<ResumeExtracted>(row.extracted, {
      education: [],
      skills: [],
      projects: [],
      experience: [],
      certifications: [],
    }),
    uploaded_at: String(row.uploaded_at),
  };
}

export function getRoadmapSteps(opportunityId: number): RoadmapStep[] {
  const rows = db
    .prepare('SELECT * FROM roadmap_steps WHERE opportunity_id = ? ORDER BY step_index ASC')
    .all(opportunityId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    opportunity_id: Number(r.opportunity_id),
    step_index: Number(r.step_index),
    title: String(r.title),
    description: String(r.description),
    category: String(r.category),
    completed: Boolean(r.completed),
    updated_at: String(r.updated_at),
  }));
}

export function upsertRoadmapSteps(
  opportunityId: number,
  steps: Omit<RoadmapStep, 'id' | 'opportunity_id' | 'updated_at'>[]
): RoadmapStep[] {
  const existing = getRoadmapSteps(opportunityId);
  if (existing.length > 0) {
    return existing;
  }
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO roadmap_steps (opportunity_id, step_index, title, description, category, completed, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of steps) {
    stmt.run(opportunityId, s.step_index, s.title, s.description, s.category, s.completed ? 1 : 0, now);
  }
  return getRoadmapSteps(opportunityId);
}

export function toggleRoadmapStep(stepId: number, completed: boolean): RoadmapStep | null {
  const now = new Date().toISOString();
  const res = db
    .prepare('UPDATE roadmap_steps SET completed = ?, updated_at = ? WHERE id = ?')
    .run(completed ? 1 : 0, now, stepId);
  if (res.changes === 0) return null;
  const row = db.prepare('SELECT * FROM roadmap_steps WHERE id = ?').get(stepId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    opportunity_id: Number(row.opportunity_id),
    step_index: Number(row.step_index),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    completed: Boolean(row.completed),
    updated_at: String(row.updated_at),
  };
}

export function awardXp(
  eventType: string,
  xp: number,
  description: string,
  dedupeKey?: string
): XpEvent | null {
  if (dedupeKey) {
    const existing = db
      .prepare('SELECT id FROM xp_events WHERE event_type = ? AND description = ?')
      .get(eventType, dedupeKey) as { id: number } | undefined;
    if (existing) return null;
  }

  const totalBefore = getXpSummary().total_xp;
  const totalAfter = totalBefore + xp;

  let badge: string | null = null;
  if (eventType === 'profile_completed' && !hasBadge('Profile Pioneer')) {
    badge = 'Profile Pioneer';
  } else if (eventType === 'resume_uploaded' && !hasBadge('Resume Ready')) {
    badge = 'Resume Ready';
  } else if (eventType === 'live_discovery' && !hasBadge('Live Scout')) {
    badge = 'Live Scout';
  } else if (eventType === 'opportunity_saved' && !hasBadge('Opportunity Collector')) {
    badge = 'Opportunity Collector';
  } else if (eventType === 'roadmap_completed' && !hasBadge('Roadmap Finisher')) {
    badge = 'Roadmap Finisher';
  } else if (totalBefore < 200 && totalAfter >= 200 && !hasBadge('Rising Achiever')) {
    badge = 'Rising Achiever';
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      'INSERT INTO xp_events (event_type, xp, description, badge_unlocked, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(eventType, xp, dedupeKey || description, badge, now);

  return {
    id: Number(info.lastInsertRowid),
    event_type: eventType,
    xp,
    description: dedupeKey || description,
    badge_unlocked: badge,
    created_at: now,
  };
}

function hasBadge(name: string): boolean {
  const row = db.prepare('SELECT id FROM xp_events WHERE badge_unlocked = ?').get(name);
  return Boolean(row);
}

export function getXpSummary() {
  const rows = db.prepare('SELECT * FROM xp_events ORDER BY created_at DESC, id DESC').all() as Record<
    string,
    unknown
  >[];
  const events: XpEvent[] = rows.map((r) => ({
    id: Number(r.id),
    event_type: String(r.event_type),
    xp: Number(r.xp),
    description: String(r.description),
    badge_unlocked: r.badge_unlocked ? String(r.badge_unlocked) : null,
    created_at: String(r.created_at),
  }));

  const total_xp = events.reduce((sum, e) => sum + e.xp, 0);
  const level = Math.floor(total_xp / 100) + 1;
  const level_progress = total_xp % 100;
  const badges = Array.from(new Set(events.map((e) => e.badge_unlocked).filter(Boolean))) as string[];

  return {
    total_xp,
    level,
    level_progress,
    next_level_xp: level * 100,
    badges,
    recent_events: events.slice(0, 15),
  };
}
