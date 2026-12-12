export type OpportunityCategory =
  | 'Internship'
  | 'Hackathon'
  | 'Scholarship'
  | 'Grant'
  | 'Startup Program';

export type ApplicationStatus =
  | 'Interested'
  | 'Preparing'
  | 'Applied'
  | 'Shortlisted'
  | 'Rejected'
  | 'Selected';

export type EligibilityStatus =
  | 'Eligible'
  | 'Not eligible'
  | 'Needs verification'
  | 'Unknown';

export type NavSection =
  | 'dashboard'
  | 'discover'
  | 'matches'
  | 'resume'
  | 'skill-gap'
  | 'assistant'
  | 'tracker'
  | 'saved'
  | 'profile'
  | 'settings';

export interface UserProfile {
  id: number;
  name: string;
  college: string;
  degree: string;
  branch: string;
  current_year: string;
  skills: string[];
  interests: string[];
  preferred_categories: OpportunityCategory[];
  preferred_location: string;
  career_goals: string;
  onboarding_completed: boolean;
  updated_at: string;
}

export interface TrustChecks {
  has_application_link: boolean;
  has_eligibility_info: boolean;
  has_deadline: boolean;
  source_accessible: boolean;
  verification_note: string;
  checked_at: string;
}

export interface MatchAnalysis {
  overall_score: number;
  skill_score: number;
  eligibility_score: number;
  interest_score: number;
  location_score: number;
  eligibility_status: EligibilityStatus;
  eligibility_reason: string;
  matched_skills: string[];
  missing_skills: string[];
  reasons: string[];
}

export interface Opportunity {
  id: number;
  title: string;
  organization: string;
  category: OpportunityCategory;
  deadline: string | null;
  deadline_iso: string | null;
  eligibility: string | null;
  rewards: string | null;
  location: string | null;
  description: string | null;
  required_skills: string[];
  application_url: string | null;
  source_url: string;
  source_domain: string;
  trust_checks: TrustChecks;
  discovery_query: string | null;
  discovery_run_id: number | null;
  discovered_at: string;
  is_saved: boolean;
  application_status: ApplicationStatus | null;
  notes: string;
  match: MatchAnalysis;
}

export interface DiscoveryRun {
  id: number;
  query: string;
  category: string;
  target_urls: string[];
  tinyfish_run_id: string | null;
  streaming_url: string | null;
  status: 'running' | 'completed' | 'failed';
  progress_logs: Array<{ timestamp: string; type: string; message: string }>;
  error_message: string | null;
  items_found: number;
  created_at: string;
  finished_at: string | null;
}

export interface ResumeRecord {
  id: number;
  filename: string;
  raw_text: string;
  extracted: {
    education: string[];
    skills: string[];
    projects: string[];
    experience: string[];
    certifications: string[];
  };
  uploaded_at: string;
}

export interface RoadmapStep {
  id: number;
  opportunity_id: number;
  step_index: number;
  title: string;
  description: string;
  category: string;
  completed: boolean;
  updated_at: string;
}

export interface SkillGapPlan {
  opportunity_id: number;
  opportunity_title: string;
  user_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
  recommended_skills: string[];
  learning_roadmap: Array<{ phase: string; focus: string; action: string }>;
}

export interface XpSummary {
  total_xp: number;
  level: number;
  level_progress: number;
  next_level_xp: number;
  badges: string[];
  recent_events: Array<{
    id: number;
    event_type: string;
    xp: number;
    description: string;
    badge_unlocked: string | null;
    created_at: string;
  }>;
}

export interface ApplicationHistoryEntry {
  id: number;
  opportunity_id: number;
  from_status: string | null;
  to_status: ApplicationStatus;
  note: string;
  changed_at: string;
}

export interface EnvStatus {
  tinyfish_configured: boolean;
  tinyfish_hint: string | null;
  gemini_configured: boolean;
  gemini_hint: string | null;
}
