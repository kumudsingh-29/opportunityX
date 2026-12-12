import { useState } from 'react';
import { Rocket, X } from 'lucide-react';
import type { OpportunityCategory, UserProfile } from '../types';
import { Button } from './ui';

const CATEGORIES: OpportunityCategory[] = [
  'Internship',
  'Hackathon',
  'Scholarship',
  'Grant',
  'Startup Program',
];

export function OnboardingModal({
  profile,
  onSave,
  onClose,
}: {
  profile: UserProfile;
  onSave: (patch: Partial<UserProfile>) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [college, setCollege] = useState(profile.college);
  const [degree, setDegree] = useState(profile.degree || 'B.Tech');
  const [branch, setBranch] = useState(profile.branch || 'Computer Science');
  const [currentYear, setCurrentYear] = useState(profile.current_year || '2nd Year');
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [interestsText, setInterestsText] = useState(profile.interests.join(', '));
  const [categories, setCategories] = useState<OpportunityCategory[]>(profile.preferred_categories);
  const [preferredLocation, setPreferredLocation] = useState(
    profile.preferred_location || 'Remote / Global'
  );
  const [careerGoals, setCareerGoals] = useState(profile.career_goals);
  const [saving, setSaving] = useState(false);

  const toggleCat = (cat: OpportunityCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        college: college.trim(),
        degree: degree.trim(),
        branch: branch.trim(),
        current_year: currentYear.trim(),
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        interests: interestsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferred_categories: categories.length > 0 ? categories : ['Internship', 'Hackathon'],
        preferred_location: preferredLocation.trim(),
        career_goals: careerGoals.trim(),
        onboarding_completed: true,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="glass-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-violet-600">
            <Rocket className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Personalize OPPORTUNITYX</h2>
            <p className="text-xs text-slate-400">
              Your profile powers real-time AI matching, eligibility checks, and skill gap analysis.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-slate-300">
            Full Name
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="text-xs text-slate-300">
            College / University
            <input
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="e.g. IIT Delhi"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="text-xs text-slate-300">
            Degree
            <input
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              placeholder="e.g. B.Tech"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="text-xs text-slate-300">
            Branch / Major
            <input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="e.g. Computer Science"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="text-xs text-slate-300">
            Current Year
            <input
              value={currentYear}
              onChange={(e) => setCurrentYear(e.target.value)}
              placeholder="e.g. 2nd Year"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="text-xs text-slate-300">
            Preferred Location
            <input
              value={preferredLocation}
              onChange={(e) => setPreferredLocation(e.target.value)}
              placeholder="e.g. Remote / Global / Bengaluru"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
        </div>

        <label className="mt-3 block text-xs text-slate-300">
          Skills (comma-separated)
          <input
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Python, TypeScript, React, Machine Learning, SQL"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <label className="mt-3 block text-xs text-slate-300">
          Interests (comma-separated)
          <input
            value={interestsText}
            onChange={(e) => setInterestsText(e.target.value)}
            placeholder="AI Agents, FinTech, Open Source, Startups"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <div className="mt-3">
          <div className="text-xs text-slate-300">Preferred Opportunity Categories</div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCat(cat)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  categories.includes(cat)
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <label className="mt-3 block text-xs text-slate-300">
          Career Goals
          <textarea
            value={careerGoals}
            onChange={(e) => setCareerGoals(e.target.value)}
            rows={2}
            placeholder="Secure a summer AI/ML engineering internship and win global hackathons"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Skip for now
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile & Unlock +50 XP'}
          </Button>
        </div>
      </form>
    </div>
  );
}
