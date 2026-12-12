import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const ENV_PATH = path.resolve(process.cwd(), '.env');

export function loadEnv(): void {
  if (fs.existsSync(ENV_PATH)) {
    dotenv.config({ path: ENV_PATH, override: true });
  } else {
    dotenv.config();
  }
}

loadEnv();

export function getTinyFishApiKey(): string {
  loadEnv();
  return (process.env.TINYFISH_API_KEY || '').trim();
}

export function getGeminiApiKey(): string {
  loadEnv();
  return (process.env.GEMINI_API_KEY || '').trim();
}

function maskKey(key: string): string | null {
  if (!key) return null;
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

export function getEnvStatus() {
  const tf = getTinyFishApiKey();
  const gm = getGeminiApiKey();
  return {
    tinyfish_configured: Boolean(tf),
    tinyfish_hint: maskKey(tf),
    gemini_configured: Boolean(gm),
    gemini_hint: maskKey(gm),
  };
}

export function saveEnvKeys(updates: {
  tinyfish_api_key?: string;
  gemini_api_key?: string;
}): void {
  const current: Record<string, string> = {};
  if (fs.existsSync(ENV_PATH)) {
    const raw = fs.readFileSync(ENV_PATH, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx > 0) {
        const k = trimmed.slice(0, idx).trim();
        const v = trimmed.slice(idx + 1).trim();
        current[k] = v;
      }
    }
  }

  if (typeof updates.tinyfish_api_key === 'string') {
    const val = updates.tinyfish_api_key.trim();
    if (val) {
      current.TINYFISH_API_KEY = val;
      process.env.TINYFISH_API_KEY = val;
    } else {
      delete current.TINYFISH_API_KEY;
      delete process.env.TINYFISH_API_KEY;
    }
  }

  if (typeof updates.gemini_api_key === 'string') {
    const val = updates.gemini_api_key.trim();
    if (val) {
      current.GEMINI_API_KEY = val;
      process.env.GEMINI_API_KEY = val;
    } else {
      delete current.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;
    }
  }

  if (!current.PORT) {
    current.PORT = process.env.PORT || '3001';
  }

  const lines = Object.entries(current).map(([k, v]) => `${k}=${v}`);
  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', { encoding: 'utf-8', mode: 0o600 });
}
