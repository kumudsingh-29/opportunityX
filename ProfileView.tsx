import { useEffect, useState } from 'react';
import { Award, CheckCircle2, User } from 'lucide-react';
import { Badge, Button, Card, ProgressBar } from '../components/ui';
import type { OpportunityCategory, UserProfile, XpSummary } from '../types';

const CATEGORIES: OpportunityCategory[] = [
  'Internship',
  'Hackathon',
  'Scholarship',
  'Grant',
  'Startup Program',
];

export function ProfileView({
  profile,
  xp,
  onSave,
}: {
  profile: UserProfile;
  xp: XpSummary;
  onSave: (patch: Partial<UserProfile>) => Promise<void>;
}) {
  const [name, setName] = useState(profile.name);
  const [college, setCollege] = useState(profile.college);
  const [degree, setDegree] = useState(profile.degree);
  const [branch, setBranch] = useState(profile.branch);
  const [currentYear, setCurrentYear] = useState(profile.current_year);
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [interestsText, setInterestsText] = useState(profile.interests.join(', '));
  const [categories, setCategories] = useState<OpportunityCategory[]>(profile.preferred_categories);
  const [preferredLocation, setPreferredLocation] = useState(profile.preferred_location);
  const [careerGoals, setCareerGoals] = useState(profile.career_goals);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setCollege(profile.college);
    setDegree(profile.degree);
    setBranch(profile.branch);
    setCurrentYear(profile.current_year);
    setSkillsText(profile.skills.join(', '));
    setInterestsText(profile.interests.join(', '));
    setCategories(profile.preferred_categories);
    setPreferredLocation(profile.preferred_location);
    setCareerGoals(profile.career_goals);
  }, [profile]);

  const toggleCat = (cat: OpportunityCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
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
        preferred_categories: categories,
        preferred_location: preferredLocation.trim(),
        career_goals: careerGoals.trim(),
        onboarding_completed: true,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <h2 className="flex items-center gap-2 text-xl font-bold text-white">
          <User className="h-5 w-5 text-cyan-400" />
          Student / Builder Profile
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Edit your academic details, technical skills, and preferences to recalculate opportunity
          rankings.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-300">
              Full Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="text-xs text-slate-300">
              College / University
              <input
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="text-xs text-slate-300">
              Degree
              <input
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="text-xs text-slate-300">
              Branch / Major
              <input
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="text-xs text-slate-300">
              Current Year
              <input
                value={currentYear}
                onChange={(e) => setCurrentYear(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="text-xs text-slate-300">
              Preferred Location
              <input
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
          </div>

          <label className="block text-xs text-slate-300">
            Skills (comma-separated)
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
            />
          </label>

          <label className="block text-xs text-slate-300">
            Interests (comma-separated)
            <input
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
            />
          </label>

          <div>
            <div className="text-xs text-slate-300">Preferred Categories</div>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCat(cat)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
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

          <label className="block text-xs text-slate-300">
            Career Goals
            <textarea
              value={careerGoals}
              onChange={(e) => setCareerGoals(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
            />
          </label>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </Button>
            {savedNotice && (
              <span className="flex items-center gap-1 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> Profile saved & matches updated.
              </span>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Award className="h-4 w-4 text-amber-400" />
          Career XP & Achievements
        </h3>
        <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">Level {xp.level}</span>
            <span className="text-sm font-semibold text-cyan-300">{xp.total_xp} XP</span>
          </div>
          <div className="mt-2">
            <ProgressBar value={xp.level_progress} colorClass="from-amber-400 to-cyan-400" />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400">
            {100 - xp.level_progress} XP to Level {xp.level + 1}
          </div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-300">Unlocked Badges</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {xp.badges.length > 0 ? (
              xp.badges.map((b) => (
                <Badge key={b} variant="amber">
                  {b}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-slate-500">No badges unlocked yet.</span>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-300">Recent XP Log</div>
          <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
            {xp.recent_events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs"
              >
                <span className="truncate text-slate-300">{ev.description}</span>
                <span className="shrink-0 font-semibold text-cyan-300">+{ev.xp} XP</span>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
