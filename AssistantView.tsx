import { useEffect, useState } from 'react';
import { Bot, ExternalLink, Loader2, Send, Sparkles } from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { api } from '../lib/api';
import type { Opportunity } from '../types';

interface ChatItem {
  role: 'user' | 'assistant';
  text: string;
  engine?: 'gemini' | 'grounded-local';
  cited?: Array<{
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

const SAMPLE_PROMPTS = [
  'Find internships for a second-year CSE student.',
  'Find upcoming AI/ML hackathons.',
  'Which scholarships match my profile?',
  'Which opportunities have deadlines this month?',
  'Why is the top opportunity suitable for me?',
  'What skills should I learn before applying?',
];

export function AssistantView({
  focusOpp,
  onClearFocus,
}: {
  focusOpp: Opportunity | null;
  onClearFocus: () => void;
}) {
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      role: 'assistant',
      text: 'Hello! I am the OPPORTUNITYX AI Assistant. Ask me about live-discovered internships, hackathons, scholarships, upcoming deadlines, eligibility, or skill gaps — every answer is grounded in real opportunities extracted via TinyFish.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (focusOpp) {
      setInput(`Why is "${focusOpp.title}" suitable for me, and what skills should I prepare before applying?`);
    }
  }, [focusOpp]);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setSending(true);
    try {
      const res = await api.chatAssistant(q, focusOpp?.id);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          engine: res.engine,
          cited: res.cited_opportunities,
        },
      ]);
      if (focusOpp) onClearFocus();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Assistant request failed.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <Bot className="h-5 w-5 text-cyan-400" />
              OPPORTUNITYX AI Assistant
            </h2>
            <p className="text-xs text-slate-400">
              Answers strictly using your live-discovered SQLite opportunities, profile, and resume.
            </p>
          </div>
          {focusOpp && (
            <Badge variant="cyan">
              Focused: {focusOpp.title}
              <button type="button" onClick={onClearFocus} className="ml-1 text-white">
                ×
              </button>
            </Badge>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {SAMPLE_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendQuestion(p)}
              className="rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-white"
            >
              {p}
            </button>
          ))}
        </div>
      </Card>

      <Card className="flex h-[520px] flex-col justify-between">
        <div className="space-y-4 overflow-y-auto pr-2">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-gradient-to-r from-cyan-500/25 to-blue-600/25 border border-cyan-500/30 text-white'
                    : 'bg-slate-950/80 border border-slate-800 text-slate-200'
                }`}
              >
                {m.engine && (
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <Badge variant={m.engine === 'gemini' ? 'purple' : 'cyan'}>
                      <Sparkles className="h-3 w-3" />
                      {m.engine === 'gemini' ? 'Gemini + Live DB' : 'Grounded Local Engine'}
                    </Badge>
                  </div>
                )}
                <div className="whitespace-pre-wrap">{m.text}</div>

                {m.cited && m.cited.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-2">
                    <div className="text-[11px] font-semibold text-cyan-300">
                      Referenced Sources:
                    </div>
                    {m.cited.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-medium text-slate-200">
                          {c.title} ({c.match_score}% match)
                        </span>
                        <a
                          href={c.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                        >
                          Source <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing discovered opportunities...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="mt-4 flex gap-2 border-t border-slate-800 pt-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about internships, hackathons, deadlines, eligibility, or skill plans..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            <Send className="h-4 w-4" /> Send
          </Button>
        </form>
      </Card>
    </div>
  );
}
