import { getGeminiApiKey } from './envConfig.js';
import { getCombinedUserSkills } from './matching.js';
import type { EnrichedOpportunity, ResumeRecord, UserProfile } from './types.js';

export interface AssistantResponse {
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
}

function selectRelevantOpportunities(
  question: string,
  opportunities: EnrichedOpportunity[],
  focusOpportunityId?: number
): EnrichedOpportunity[] {
  if (focusOpportunityId) {
    const focused = opportunities.find((o) => o.id === focusOpportunityId);
    if (focused) {
      const rest = opportunities
        .filter((o) => o.id !== focusOpportunityId)
        .sort((a, b) => b.match.overall_score - a.match.overall_score)
        .slice(0, 5);
      return [focused, ...rest];
    }
  }

  const q = question.toLowerCase();
  const scored = opportunities.map((o) => {
    let relevance = o.match.overall_score;
    const text = `${o.title} ${o.organization} ${o.category} ${o.description || ''} ${o.eligibility || ''} ${o.required_skills.join(' ')}`.toLowerCase();

    if (q.includes('intern') && o.category === 'Internship') relevance += 35;
    if (q.includes('hack') && o.category === 'Hackathon') relevance += 35;
    if (q.includes('scholar') && o.category === 'Scholarship') relevance += 35;
    if (q.includes('grant') && o.category === 'Grant') relevance += 35;
    if (q.includes('startup') && o.category === 'Startup Program') relevance += 35;

    if ((q.includes('deadline') || q.includes('this month') || q.includes('soon') || q.includes('upcoming')) && o.deadline_iso) {
      const diffDays = (Date.parse(o.deadline_iso) - Date.now()) / (1000 * 60 * 60 * 24);
      if (diffDays >= 0 && diffDays <= 31) relevance += 45;
    }

    const words = q.split(/\s+/).filter((w) => w.length > 2);
    for (const w of words) {
      if (text.includes(w)) relevance += 8;
    }

    return { opp: o, relevance };
  });

  return scored
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 8)
    .map((s) => s.opp);
}

function buildLocalGroundedReply(
  question: string,
  relevant: EnrichedOpportunity[],
  profile: UserProfile,
  resume: ResumeRecord | null
): string {
  if (relevant.length === 0) {
    return [
      'No live opportunities have been discovered in your workspace yet.',
      '',
      'Go to **Discover Opportunities** and run a live TinyFish scan first (for example, searching Internships, Hackathons, or Scholarships). Once real opportunities are extracted into SQLite, I can rank them against your profile, check deadlines, and build skill plans with exact source links.',
    ].join('\n');
  }

  const q = question.toLowerCase();
  const userSkills = getCombinedUserSkills(profile, resume);
  const top = relevant.slice(0, 4);

  if (q.includes('skill') && (q.includes('learn') || q.includes('gap') || q.includes('before'))) {
    const primary = top[0];
    const missing = primary.match.missing_skills;
    const matched = primary.match.matched_skills;
    return [
      `Based on your profile (${profile.degree || 'Student'} ${profile.branch || ''}) and your top relevant opportunity **${primary.title}** (${primary.match.overall_score}% match):`,
      '',
      `- **Skills you already have:** ${matched.length > 0 ? matched.join(', ') : userSkills.slice(0, 6).join(', ') || 'None matched directly yet'}`,
      `- **Skills to learn before applying:** ${missing.length > 0 ? missing.join(', ') : 'No missing required skills detected from extracted tags'}`,
      `- **Recommended focus:** Build 1 concise portfolio artifact demonstrating ${missing.slice(0, 2).join(' + ') || primary.category} and link it on your resume.`,
      `- **Source:** ${primary.source_url}`,
    ].join('\n');
  }

  if (q.includes('deadline') || q.includes('this month') || q.includes('upcoming')) {
    const withDeadlines = relevant.filter((o) => o.deadline);
    if (withDeadlines.length === 0) {
      return 'None of the currently extracted opportunities included an explicit deadline on their source pages. Check the source links directly or run a fresh TinyFish discovery on a listings page that publishes closing dates.';
    }
    const lines = withDeadlines.slice(0, 5).map(
      (o) =>
        `- **${o.title}** (${o.category}) — Deadline: **${o.deadline}** | Match: ${o.match.overall_score}% | Source: ${o.source_url}`
    );
    return ['Here are the discovered opportunities with extracted deadlines:', '', ...lines].join('\n');
  }

  const lines = top.map((o) => {
    const reasons = o.match.reasons.slice(0, 2).join(' ');
    return [
      `- **${o.title}** by *${o.organization}* (${o.category}) — **${o.match.overall_score}% Match** (${o.match.eligibility_status})`,
      `  Deadline: ${o.deadline || 'Unknown'} | Rewards: ${o.rewards || 'Not specified'}`,
      `  Why it fits: ${reasons}`,
      `  Source: ${o.source_url}${o.application_url ? ` | Apply: ${o.application_url}` : ''}`,
    ].join('\n');
  });

  return [
    `Grounded in ${relevant.length} live-discovered opportunities and your profile (${profile.name || 'Candidate'}, ${profile.current_year || ''} ${profile.branch || ''}):`,
    '',
    ...lines,
  ].join('\n');
}

export async function runAssistantChat(params: {
  question: string;
  opportunities: EnrichedOpportunity[];
  profile: UserProfile;
  resume: ResumeRecord | null;
  focusOpportunityId?: number;
}): Promise<AssistantResponse> {
  const { question, opportunities, profile, resume, focusOpportunityId } = params;
  const relevant = selectRelevantOpportunities(question, opportunities, focusOpportunityId);
  const cited = relevant.slice(0, 5).map((o) => ({
    id: o.id,
    title: o.title,
    organization: o.organization,
    category: o.category,
    match_score: o.match.overall_score,
    source_url: o.source_url,
    application_url: o.application_url,
    deadline: o.deadline,
  }));

  const geminiKey = getGeminiApiKey();
  if (!geminiKey || relevant.length === 0) {
    return {
      reply: buildLocalGroundedReply(question, relevant, profile, resume),
      engine: 'grounded-local',
      cited_opportunities: cited,
    };
  }

  const contextPayload = {
    user_profile: {
      name: profile.name,
      college: profile.college,
      degree: profile.degree,
      branch: profile.branch,
      current_year: profile.current_year,
      skills: getCombinedUserSkills(profile, resume),
      interests: profile.interests,
      preferred_categories: profile.preferred_categories,
      preferred_location: profile.preferred_location,
      career_goals: profile.career_goals,
    },
    discovered_opportunities: relevant.map((o) => ({
      id: o.id,
      title: o.title,
      organization: o.organization,
      category: o.category,
      deadline: o.deadline || 'Unknown',
      eligibility: o.eligibility || 'Unknown',
      rewards: o.rewards || 'Not specified',
      location: o.location || 'Unknown',
      match_score: o.match.overall_score,
      eligibility_status: o.match.eligibility_status,
      matched_skills: o.match.matched_skills,
      missing_skills: o.match.missing_skills,
      source_url: o.source_url,
      application_url: o.application_url,
    })),
  };

  const prompt = [
    'You are the OPPORTUNITYX AI Assistant.',
    'Answer the user question strictly using the provided discovered_opportunities and user_profile JSON.',
    'Never invent opportunities, deadlines, rewards, or URLs that are not present in the context.',
    'Always include source_url links when referencing opportunities.',
    '',
    `CONTEXT:\n${JSON.stringify(contextPayload, null, 2)}`,
    '',
    `USER QUESTION:\n${question}`,
  ].join('\n');

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3 },
        }),
      }
    );

    if (resp.ok) {
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) {
        return { reply: text, engine: 'gemini', cited_opportunities: cited };
      }
    }
  } catch {
    // Fall back gracefully to grounded local synthesis
  }

  return {
    reply: buildLocalGroundedReply(question, relevant, profile, resume),
    engine: 'grounded-local',
    cited_opportunities: cited,
  };
}
