import type {
  EligibilityStatus,
  EnrichedOpportunity,
  MatchAnalysis,
  OpportunityCategory,
  OpportunityRecord,
  ResumeRecord,
  RoadmapStep,
  UserProfile,
} from './types.js';

const KNOWN_SKILL_ALIASES: Record<string, string[]> = {
  javascript: ['js', 'ecmascript', 'es6'],
  typescript: ['ts'],
  python: ['py', 'python3'],
  react: ['reactjs', 'react.js'],
  'node.js': ['nodejs', 'node', 'express'],
  'machine learning': ['ml', 'scikit-learn', 'sklearn'],
  'artificial intelligence': ['ai', 'generative ai', 'genai', 'llm', 'llms'],
  'deep learning': ['dl', 'pytorch', 'tensorflow', 'keras'],
  sql: ['sqlite', 'postgresql', 'postgres', 'mysql'],
  docker: ['containers', 'kubernetes', 'k8s'],
  aws: ['amazon web services', 'cloud'],
  gcp: ['google cloud', 'cloud'],
  java: ['spring', 'spring boot'],
  'c++': ['cpp'],
  tailwind: ['tailwindcss', 'tailwind css'],
  git: ['github', 'gitlab'],
  figma: ['ui/ux', 'ui ux', 'product design'],
};

const TECH_SKILL_KEYWORDS = [
  'Python',
  'JavaScript',
  'TypeScript',
  'React',
  'Node.js',
  'Express',
  'Next.js',
  'Java',
  'C++',
  'Go',
  'Rust',
  'SQL',
  'PostgreSQL',
  'MongoDB',
  'Machine Learning',
  'Deep Learning',
  'Artificial Intelligence',
  'LLM',
  'GenAI',
  'NLP',
  'Computer Vision',
  'PyTorch',
  'TensorFlow',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'Git',
  'Tailwind CSS',
  'Figma',
  'Data Science',
  'Blockchain',
  'Web3',
  'Cybersecurity',
  'GraphQL',
  'REST API',
  'Flutter',
  'React Native',
  'Swift',
  'Kotlin',
];

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

function expandSkill(skill: string): string[] {
  const norm = normalizeToken(skill);
  const forms = new Set<string>([norm]);
  for (const [canonical, aliases] of Object.entries(KNOWN_SKILL_ALIASES)) {
    if (canonical === norm || aliases.includes(norm)) {
      forms.add(canonical);
      for (const a of aliases) forms.add(a);
    }
  }
  return Array.from(forms);
}

export function extractSkillsFromText(text: string): string[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const kw of TECH_SKILL_KEYWORDS) {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.push(kw);
    }
  }
  return found;
}

export function getCombinedUserSkills(profile: UserProfile, resume: ResumeRecord | null): string[] {
  const combined = new Map<string, string>();
  for (const s of [...profile.skills, ...(resume?.extracted.skills || [])]) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    const key = normalizeToken(trimmed);
    if (!combined.has(key)) combined.set(key, trimmed);
  }
  return Array.from(combined.values());
}

function evaluateEligibility(
  profile: UserProfile,
  resume: ResumeRecord | null,
  opp: OpportunityRecord
): { status: EligibilityStatus; score: number; reason: string } {
  const rawElig = (opp.eligibility || '').trim();
  if (!rawElig || /^unknown$/i.test(rawElig) || /^not specified$/i.test(rawElig)) {
    return {
      status: 'Unknown',
      score: 40,
      reason: 'Eligibility criteria were not found on the source page; marked as Unknown rather than assumed.',
    };
  }

  const text = rawElig.toLowerCase();
  const userYear = profile.current_year.toLowerCase();
  const userDegree = profile.degree.toLowerCase();
  const userBranch = profile.branch.toLowerCase();
  const hasResumeExp = Boolean(resume && resume.extracted.experience.length > 0);

  // Check explicit exclusion or mismatch signals
  if (
    (text.includes('phd only') || text.includes('doctoral students only')) &&
    !userDegree.includes('phd')
  ) {
    return {
      status: 'Not eligible',
      score: 10,
      reason: `Opportunity specifies "${rawElig}", which requires PhD enrollment (your degree: ${profile.degree || 'unspecified'}).`,
    };
  }

  if (
    (text.includes('final year only') || text.includes('graduating seniors only')) &&
    (userYear.includes('1st') || userYear.includes('first') || userYear.includes('2nd') || userYear.includes('second'))
  ) {
    return {
      status: 'Not eligible',
      score: 20,
      reason: `Eligibility states "${rawElig}", whereas your current year is "${profile.current_year}".`,
    };
  }

  if (
    (text.includes('3+ years') || text.includes('5+ years') || text.includes('senior engineer')) &&
    !hasResumeExp &&
    userDegree &&
    (userDegree.includes('b.tech') || userDegree.includes('b.sc') || userDegree.includes('bachelor') || userDegree.includes('undergrad'))
  ) {
    return {
      status: 'Not eligible',
      score: 15,
      reason: `Requires experienced/senior background ("${rawElig}") while your profile reflects an undergraduate student.`,
    };
  }

  // Positive signals
  const positiveMatches: string[] = [];
  if (
    text.includes('all students') ||
    text.includes('anyone') ||
    text.includes('open to all') ||
    text.includes('developers') ||
    text.includes('builders') ||
    text.includes('students worldwide')
  ) {
    positiveMatches.push('open participation criteria');
  }
  if (
    (text.includes('undergraduate') || text.includes('bachelor') || text.includes('college') || text.includes('university') || text.includes('student')) &&
    (userDegree || profile.college || userYear)
  ) {
    positiveMatches.push('student / university enrollment matches');
  }
  if (
    userBranch &&
    (text.includes(userBranch) ||
      ((userBranch.includes('cs') || userBranch.includes('computer') || userBranch.includes('it')) &&
        (text.includes('computer science') || text.includes('stem') || text.includes('engineering') || text.includes('tech'))))
  ) {
    positiveMatches.push(`branch alignment (${profile.branch})`);
  }
  if (userYear && text.includes(userYear)) {
    positiveMatches.push(`year match (${profile.current_year})`);
  }

  if (positiveMatches.length > 0) {
    return {
      status: 'Eligible',
      score: 95,
      reason: `Criteria ("${rawElig}") align with your profile: ${positiveMatches.join(', ')}.`,
    };
  }

  return {
    status: 'Needs verification',
    score: 60,
    reason: `Criteria state "${rawElig}". Verify specific institutional, geographic, or graduation-date requirements on the source page.`,
  };
}

function evaluateLocation(preferred: string, oppLocation: string | null): { score: number; reason: string } {
  const pref = preferred.trim().toLowerCase();
  const loc = (oppLocation || '').trim().toLowerCase();

  if (!loc || loc === 'unknown') {
    return { score: 55, reason: 'Location was not explicitly specified on the source page.' };
  }
  if (
    loc.includes('remote') ||
    loc.includes('global') ||
    loc.includes('worldwide') ||
    loc.includes('online') ||
    loc.includes('virtual')
  ) {
    return { score: 100, reason: `Accessible format (${oppLocation}) fits your preference (${preferred || 'Flexible'}).` };
  }
  if (!pref || pref.includes('remote') || pref.includes('global') || pref.includes('any')) {
    return { score: 70, reason: `Opportunity location is ${oppLocation}; verify travel or relocation options.` };
  }
  const prefTokens = pref.split(/[,/\s]+/).filter((t) => t.length > 2);
  if (prefTokens.some((t) => loc.includes(t))) {
    return { score: 100, reason: `Location (${oppLocation}) directly matches your preference (${preferred}).` };
  }
  return { score: 35, reason: `Location (${oppLocation}) differs from your preferred location (${preferred}).` };
}

export function computeMatch(
  opp: OpportunityRecord,
  profile: UserProfile,
  resume: ResumeRecord | null
): MatchAnalysis {
  const userSkills = getCombinedUserSkills(profile, resume);
  const oppText = `${opp.title} ${opp.description || ''} ${opp.eligibility || ''}`.toLowerCase();

  // Derive target skills from extracted required_skills, or fallback to technical skills found in description
  const targetSkills =
    opp.required_skills.length > 0
      ? opp.required_skills
      : extractSkillsFromText(`${opp.title} ${opp.description || ''}`);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of targetSkills) {
    const reqForms = expandSkill(req);
    const hasSkill = userSkills.some((us) => {
      const usForms = expandSkill(us);
      return reqForms.some((rf) => usForms.includes(rf) || usForms.some((uf) => uf.includes(rf) || rf.includes(uf)));
    });
    if (hasSkill) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  }

  let skillScore = 50;
  if (targetSkills.length > 0) {
    skillScore = Math.round((matchedSkills.length / targetSkills.length) * 100);
  } else if (userSkills.length > 0) {
    const textHits = userSkills.filter((s) => oppText.includes(s.toLowerCase()));
    matchedSkills.push(...textHits);
    skillScore = textHits.length > 0 ? Math.min(95, 55 + textHits.length * 15) : 45;
  }

  // Interest & Category compatibility
  const categoryPreferred = profile.preferred_categories.includes(opp.category);
  const interestTokens = [
    ...profile.interests,
    ...profile.career_goals.split(/[,;\n]+/).map((s) => s.trim()),
  ]
    .map((s) => s.toLowerCase())
    .filter((s) => s.length > 2);

  const matchedInterests = interestTokens.filter((tok) => oppText.includes(tok));
  let interestScore = categoryPreferred ? 65 : 30;
  if (interestTokens.length > 0 && matchedInterests.length > 0) {
    interestScore = Math.min(100, interestScore + matchedInterests.length * 18);
  } else if (categoryPreferred) {
    interestScore = 78;
  }

  // Eligibility
  const elig = evaluateEligibility(profile, resume, opp);

  // Location
  const loc = evaluateLocation(profile.preferred_location, opp.location);

  const overall = Math.round(
    skillScore * 0.4 + elig.score * 0.25 + interestScore * 0.25 + loc.score * 0.1
  );

  const reasons: string[] = [];
  if (matchedSkills.length > 0) {
    reasons.push(`Matches ${matchedSkills.length} of your skills: ${matchedSkills.slice(0, 5).join(', ')}.`);
  } else if (targetSkills.length > 0) {
    reasons.push(`Opportunity highlights ${targetSkills.slice(0, 4).join(', ')}, which are growth areas for your skill set.`);
  } else {
    reasons.push('No strict technical skill tags were listed on the source page; scored conservatively.');
  }

  if (categoryPreferred) {
    reasons.push(`Matches your preferred category (${opp.category}).`);
  } else {
    reasons.push(`Category is ${opp.category}, outside your currently selected preferred categories.`);
  }

  if (matchedInterests.length > 0) {
    reasons.push(`Aligns with your interests/goals: ${Array.from(new Set(matchedInterests)).slice(0, 3).join(', ')}.`);
  }

  reasons.push(elig.reason);
  reasons.push(loc.reason);

  return {
    overall_score: Math.max(0, Math.min(100, overall)),
    skill_score: skillScore,
    eligibility_score: elig.score,
    interest_score: interestScore,
    location_score: loc.score,
    eligibility_status: elig.status,
    eligibility_reason: elig.reason,
    matched_skills: Array.from(new Set(matchedSkills)),
    missing_skills: Array.from(new Set(missingSkills)),
    reasons,
  };
}

export function enrichOpportunities(
  opps: OpportunityRecord[],
  profile: UserProfile,
  resume: ResumeRecord | null
): EnrichedOpportunity[] {
  return opps.map((opp) => ({
    ...opp,
    match: computeMatch(opp, profile, resume),
  }));
}

export function buildSkillGapPlan(
  opp: EnrichedOpportunity,
  profile: UserProfile,
  resume: ResumeRecord | null
) {
  const userSkills = getCombinedUserSkills(profile, resume);
  const missing = opp.match.missing_skills;
  const matched = opp.match.matched_skills;

  const recommended = missing.length > 0
    ? missing
    : extractSkillsFromText(`${opp.title} ${opp.description || ''}`).filter(
        (s) => !userSkills.some((u) => u.toLowerCase() === s.toLowerCase())
      );

  const roadmap: { phase: string; focus: string; action: string }[] = [];
  if (recommended.length > 0) {
    roadmap.push({
      phase: 'Phase 1 — Core Foundations (Days 1–3)',
      focus: recommended.slice(0, 2).join(', '),
      action: `Review official documentation and build one small focused prototype using ${recommended.slice(0, 2).join(' and ')}.`,
    });
    if (recommended.length > 2) {
      roadmap.push({
        phase: 'Phase 2 — Applied Integration (Days 4–7)',
        focus: recommended.slice(2, 4).join(', '),
        action: `Combine ${recommended.slice(2, 4).join(' + ')} with your existing ${matched.slice(0, 2).join(', ') || 'stack'} in a portfolio mini-project.`,
      });
    }
    roadmap.push({
      phase: 'Phase 3 — Proof & Application Readiness (Days 8–10)',
      focus: `${opp.category} Submission`,
      action: `Publish code/demo links on GitHub, update your resume bullets, and tailor your ${opp.title} application.`,
    });
  } else {
    roadmap.push({
      phase: 'Phase 1 — Portfolio Polish',
      focus: matched.slice(0, 3).join(', ') || opp.category,
      action: `You already cover the extracted skills for ${opp.title}. Highlight measurable project outcomes directly on your resume.`,
    });
  }

  return {
    opportunity_id: opp.id,
    opportunity_title: opp.title,
    user_skills: userSkills,
    matched_skills: matched,
    missing_skills: missing,
    recommended_skills: recommended,
    learning_roadmap: roadmap,
  };
}

export function generateDefaultRoadmapSteps(
  opp: OpportunityRecord,
  match: MatchAnalysis
): Omit<RoadmapStep, 'id' | 'opportunity_id' | 'updated_at'>[] {
  const missingText =
    match.missing_skills.length > 0
      ? `Focus on bridging: ${match.missing_skills.join(', ')}.`
      : 'Review listed expectations and confirm your project examples cover them.';

  return [
    {
      step_index: 1,
      title: 'Understand eligibility',
      description: `Status: ${match.eligibility_status}. ${match.eligibility_reason}`,
      category: 'Eligibility',
      completed: false,
    },
    {
      step_index: 2,
      title: 'Prepare resume',
      description: `Tailor your resume to highlight ${match.matched_skills.slice(0, 4).join(', ') || 'relevant projects and coursework'} for ${opp.organization}.`,
      category: 'Preparation',
      completed: false,
    },
    {
      step_index: 3,
      title: 'Identify missing skills',
      description: missingText,
      category: 'Skills',
      completed: false,
    },
    {
      step_index: 4,
      title: 'Prepare required documents',
      description: `Gather transcripts, GitHub/portfolio links, essays, or pitch deck required by ${opp.title}.`,
      category: 'Documents',
      completed: false,
    },
    {
      step_index: 5,
      title: 'Complete application',
      description: opp.application_url
        ? `Submit via ${opp.application_url}${opp.deadline ? ` before ${opp.deadline}` : ''}.`
        : `Verify the application portal from source page (${opp.source_url}) and submit.`,
      category: 'Submission',
      completed: false,
    },
    {
      step_index: 6,
      title: 'Track submission status',
      description: `Update Application Tracker status after applying and log follow-ups or interview dates.`,
      category: 'Tracking',
      completed: false,
    },
  ];
}

export function parseDeadlineIso(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || /unknown|ongoing|rolling|tbd|n\/a/i.test(cleaned)) return null;
  const parsed = Date.parse(cleaned);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

export function normalizeCategory(raw: string | undefined, fallback: OpportunityCategory): OpportunityCategory {
  const text = (raw || '').toLowerCase();
  if (text.includes('hack')) return 'Hackathon';
  if (text.includes('scholar')) return 'Scholarship';
  if (text.includes('grant') || text.includes('fellow')) return 'Grant';
  if (text.includes('startup') || text.includes('accel') || text.includes('incubat')) return 'Startup Program';
  if (text.includes('intern')) return 'Internship';
  return fallback;
}
