import { createRequire } from 'node:module';
import { getGeminiApiKey } from './envConfig.js';
import { extractSkillsFromText } from './matching.js';
import type { ResumeExtracted } from './types.js';

const require = createRequire(import.meta.url);
// Import internal implementation directly to avoid pdf-parse's debug test-file lookup in index.js
const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
  dataBuffer: Buffer
) => Promise<{ text: string; numpages: number }>;

function extractSectionLines(text: string, headings: string[]): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const stopHeadings = [
    'education',
    'skills',
    'technical skills',
    'projects',
    'experience',
    'work experience',
    'internships',
    'certifications',
    'certificates',
    'achievements',
    'awards',
    'publications',
    'summary',
    'objective',
  ];

  const collected: string[] = [];
  let capturing = false;

  for (const line of lines) {
    const lower = line.toLowerCase().replace(/[:\-–—]/g, '').trim();
    const isTarget = headings.some((h) => lower === h || lower.startsWith(`${h} `));
    const isOtherHeading =
      !isTarget &&
      line.length < 40 &&
      stopHeadings.some((h) => lower === h || lower.startsWith(`${h} `));

    if (isTarget) {
      capturing = true;
      continue;
    }
    if (isOtherHeading) {
      capturing = false;
      continue;
    }
    if (capturing) {
      collected.push(line.replace(/^[•\-*▪◦]+\s*/, ''));
    }
  }

  return collected.slice(0, 12);
}

function deterministicExtract(text: string): ResumeExtracted {
  const skills = extractSkillsFromText(text);
  const skillLines = extractSectionLines(text, ['skills', 'technical skills', 'core competencies']);
  for (const line of skillLines) {
    const parts = line
      .split(/[,|•·/]/)
      .map((p) => p.replace(/^[^:]+:\s*/, '').trim())
      .filter((p) => p.length >= 2 && p.length <= 32);
    for (const p of parts) {
      if (!skills.some((s) => s.toLowerCase() === p.toLowerCase())) {
        skills.push(p);
      }
    }
  }

  return {
    education: extractSectionLines(text, ['education', 'academic background']),
    skills: skills.slice(0, 30),
    projects: extractSectionLines(text, ['projects', 'academic projects', 'personal projects']),
    experience: extractSectionLines(text, ['experience', 'work experience', 'internships']),
    certifications: extractSectionLines(text, ['certifications', 'certificates', 'licenses']),
  };
}

async function geminiExtract(text: string): Promise<ResumeExtracted | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const prompt = [
    'Extract structured facts from the following resume text.',
    'STRICT RULE: Only include items explicitly present in the resume text. Never invent qualifications, dates, or experience.',
    'Return valid JSON with exact keys: education (string[]), skills (string[]), projects (string[]), experience (string[]), certifications (string[]).',
    '',
    'RESUME TEXT:',
    text.slice(0, 12000),
  ].join('\n');

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResumeExtracted>;
    return {
      education: Array.isArray(parsed.education) ? parsed.education.map(String) : [],
      skills: Array.isArray(parsed.skills) ? parsed.skills.map(String) : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects.map(String) : [],
      experience: Array.isArray(parsed.experience) ? parsed.experience.map(String) : [],
      certifications: Array.isArray(parsed.certifications) ? parsed.certifications.map(String) : [],
    };
  } catch {
    return null;
  }
}

export async function parseResumePdf(buffer: Buffer): Promise<{
  rawText: string;
  extracted: ResumeExtracted;
  usedGemini: boolean;
}> {
  const parsed = await pdfParse(buffer);
  const rawText = (parsed.text || '').trim();
  if (!rawText) {
    throw new Error(
      'Could not extract readable text from this PDF. Please upload a text-based PDF resume (not a flat scanned image).'
    );
  }

  const aiResult = await geminiExtract(rawText);
  if (aiResult) {
    return { rawText, extracted: aiResult, usedGemini: true };
  }
  return { rawText, extracted: deterministicExtract(rawText), usedGemini: false };
}
