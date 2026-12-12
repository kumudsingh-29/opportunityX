import { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, Shield, XCircle } from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { api } from '../lib/api';
import type { EnvStatus } from '../types';

export function SettingsView({
  envStatus,
  onEnvUpdated,
}: {
  envStatus: EnvStatus;
  onEnvUpdated: (next: EnvStatus) => void;
}) {
  const [tinyfishKey, setTinyfishKey] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const payload: { tinyfish_api_key?: string; gemini_api_key?: string } = {};
      if (tinyfishKey.trim()) payload.tinyfish_api_key = tinyfishKey.trim();
      if (geminiKey.trim()) payload.gemini_api_key = geminiKey.trim();
      const res = await api.saveSettingsKeys(payload);
      onEnvUpdated(res.env);
      setTinyfishKey('');
      setGeminiKey('');
      setSavedMsg('Saved securely to backend .env (not exposed in frontend code).');
    } finally {
      setSaving(false);
    }
  };

  const handleTestTinyFish = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testTinyFish();
      setTestResult({ ok: res.ok, msg: res.message || 'Connected successfully.' });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : 'TinyFish connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <h2 className="flex items-center gap-2 text-xl font-bold text-white">
          <KeyRound className="h-5 w-5 text-cyan-400" />
          Backend API Configuration & Verification
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          API keys are stored exclusively on the Node.js backend in `.env` and never bundled into
          frontend code.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-xs text-slate-400">TinyFish API (`TINYFISH_API_KEY`)</div>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge variant={envStatus.tinyfish_configured ? 'emerald' : 'rose'}>
                {envStatus.tinyfish_configured ? 'Configured' : 'Missing'}
              </Badge>
              {envStatus.tinyfish_hint && (
                <span className="font-mono text-xs text-slate-300">{envStatus.tinyfish_hint}</span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-xs text-slate-400">Gemini API (`GEMINI_API_KEY`, optional)</div>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge variant={envStatus.gemini_configured ? 'emerald' : 'slate'}>
                {envStatus.gemini_configured ? 'Configured' : 'Optional (Local Fallback)'}
              </Badge>
              {envStatus.gemini_hint && (
                <span className="font-mono text-xs text-slate-300">{envStatus.gemini_hint}</span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-3">
          <label className="block text-xs text-slate-300">
            Update `TINYFISH_API_KEY` (leave blank to keep existing)
            <input
              type="password"
              value={tinyfishKey}
              onChange={(e) => setTinyfishKey(e.target.value)}
              placeholder="Paste organizer-provided TinyFish API key..."
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white"
            />
          </label>

          <label className="block text-xs text-slate-300">
            Update `GEMINI_API_KEY` (optional, leave blank to keep existing)
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="Optional Gemini API key..."
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={saving || (!tinyfishKey.trim() && !geminiKey.trim())}>
              <Shield className="h-4 w-4" />
              {saving ? 'Saving to Backend .env...' : 'Save Keys to Backend .env'}
            </Button>

            <Button type="button" variant="secondary" disabled={testing} onClick={handleTestTinyFish}>
              {testing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Testing TinyFish...
                </>
              ) : (
                'Test Live TinyFish Connection'
              )}
            </Button>
          </div>
        </form>

        {savedMsg && (
          <div className="mt-3 flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" /> {savedMsg}
          </div>
        )}

        {testResult && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-xl border p-3 text-xs ${
              testResult.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{testResult.msg}</span>
          </div>
        )}
      </Card>
    </div>
  );
}
