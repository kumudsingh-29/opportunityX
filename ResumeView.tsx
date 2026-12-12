import { useState } from 'react';
import { CheckCircle2, FileText, Loader2, Upload } from 'lucide-react';
import { Badge, Card } from '../components/ui';
import { api } from '../lib/api';
import type { ResumeRecord, XpSummary } from '../types';

export function ResumeView({
  resume,
  onUploaded,
}: {
  resume: ResumeRecord | null;
  onUploaded: (resume: ResumeRecord, xp: XpSummary) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedGemini, setUsedGemini] = useState<boolean | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await api.uploadResume(file);
      setUsedGemini(res.used_gemini);
      onUploaded(res.resume, res.xp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze PDF resume.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <FileText className="h-5 w-5 text-cyan-400" />
              Resume Analyzer (PDF)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Extracts education, skills, projects, experience, and certifications strictly from your
              uploaded PDF without inventing qualifications.
            </p>
          </div>
          <label className="cursor-pointer">
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={handleFileChange}
              disabled={uploading}
            />
            <span className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500">
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Parsing PDF...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" /> Upload PDF Resume (+45 XP)
                </>
              )}
            </span>
          </label>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {usedGemini !== null && (
          <div className="mt-4 flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Parsed successfully ({usedGemini ? 'Gemini + PDF text' : 'Structured PDF parser'}).
            Opportunity match scores have been automatically recalculated.
          </div>
        )}
      </Card>

      {resume ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Extracted Skills</h3>
              <Badge variant="cyan">{resume.filename}</Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {resume.extracted.skills.length > 0 ? (
                resume.extracted.skills.map((s) => (
                  <Badge key={s} variant="emerald">
                    {s}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-slate-400">No explicit skills extracted.</p>
              )}
            </div>

            <h3 className="mt-5 text-sm font-semibold text-white">Education</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {resume.extracted.education.length > 0 ? (
                resume.extracted.education.map((ed, i) => <li key={i}>• {ed}</li>)
              ) : (
                <li className="text-slate-500">Not detected in PDF sections.</li>
              )}
            </ul>

            <h3 className="mt-5 text-sm font-semibold text-white">Certifications</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {resume.extracted.certifications.length > 0 ? (
                resume.extracted.certifications.map((c, i) => <li key={i}>• {c}</li>)
              ) : (
                <li className="text-slate-500">Not detected in PDF sections.</li>
              )}
            </ul>
          </Card>

          <Card>
            <h3 className="text-sm font-semibold text-white">Experience</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {resume.extracted.experience.length > 0 ? (
                resume.extracted.experience.map((ex, i) => <li key={i}>• {ex}</li>)
              ) : (
                <li className="text-slate-500">Not detected in PDF sections.</li>
              )}
            </ul>

            <h3 className="mt-5 text-sm font-semibold text-white">Projects</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {resume.extracted.projects.length > 0 ? (
                resume.extracted.projects.map((p, i) => <li key={i}>• {p}</li>)
              ) : (
                <li className="text-slate-500">Not detected in PDF sections.</li>
              )}
            </ul>

            <h3 className="mt-5 text-sm font-semibold text-white">Raw Extracted Text Preview</h3>
            <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-950/80 p-3 font-mono text-[11px] text-slate-400">
              {resume.raw_text.slice(0, 2000)}
            </pre>
          </Card>
        </div>
      ) : (
        <Card className="py-10 text-center">
          <p className="text-sm text-slate-300">
            Upload a text-based PDF resume above to automatically enhance opportunity matching.
          </p>
        </Card>
      )}
    </div>
  );
}
