'use strict';
// The assistant's settings, all read from the environment (see .env.example, "AI assistant").
// Switching the AI provider or model is an .env change only: AI_PROVIDER, AI_MODEL, AI_FALLBACK_MODELS.

const PROVIDERS = ['google', 'groq', 'openai', 'anthropic'];

const KEY_ENV = {
  google: 'GOOGLE_GENERATIVE_AI_API_KEY',
  groq: 'GROQ_API_KEY',
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
};

// A provider without a default here needs AI_MODEL to be set.
const DEFAULT_MODEL = {
  google: 'gemini-3.5-flash-lite',
  groq: 'openai/gpt-oss-120b',
};

const REASONING = ['provider-default', 'none', 'minimal', 'low', 'medium', 'high'];

// What each provider's models read besides text: photos and voice notes (Gemini reads both)
const FILE_INPUTS = {
  google: ['image', 'audio'],
  openai: ['image'],
  anthropic: ['image'],
  groq: [],
};

const int = (value, fallback, min, max) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
};

const hasKey = (provider, env) => typeof env[KEY_ENV[provider]] === 'string' && env[KEY_ENV[provider]].trim().length > 0;

function parseTarget(entry) {
  const text = String(entry || '').trim();
  const split = text.indexOf(':');
  if (split <= 0) return null;
  const provider = text.slice(0, split).trim();
  const model = text.slice(split + 1).trim();
  return PROVIDERS.includes(provider) && model ? { provider, model } : null;
}

/** The models to try, in order: AI_PROVIDER/AI_MODEL, then AI_FALLBACK_MODELS. */
function modelChain(env = process.env) {
  const provider = PROVIDERS.includes(env.AI_PROVIDER) ? env.AI_PROVIDER : 'google';
  const primary = { provider, model: String(env.AI_MODEL || DEFAULT_MODEL[provider] || '').trim() };
  const fallbackText = env.AI_FALLBACK_MODELS ?? (provider === 'google' ? 'google:gemini-3.5-flash' : '');
  const fallbacks = String(fallbackText).split(',').map(parseTarget).filter(Boolean);
  const seen = new Set();
  return [primary, ...fallbacks].filter((target) => {
    const id = `${target.provider}:${target.model}`;
    if (!target.model || seen.has(id) || !hasKey(target.provider, env)) return false;
    seen.add(id);
    return true;
  });
}

const nodeMajor = () => Number.parseInt(process.versions.node.split('.')[0], 10);

/** Why the assistant is off, or null when it can run. */
// npm packages each provider needs (npm install in apps/client/api adds them)
const PACKAGE = { google: '@ai-sdk/google', groq: '@ai-sdk/groq', openai: '@ai-sdk/openai', anthropic: '@ai-sdk/anthropic' };
const installed = new Map();
function isInstalled(name) {
  if (!installed.has(name)) {
    try {
      require.resolve(name);
      installed.set(name, true);
    } catch (error) {
      installed.set(name, error?.code !== 'MODULE_NOT_FOUND');
    }
  }
  return installed.get(name);
}

function unavailableReason(env = process.env) {
  if (env.ASSISTANT_ENABLED === 'false') return 'disabled';
  if (nodeMajor() < 22) return 'node_version';
  const chain = modelChain(env);
  if (!chain.length) return 'no_api_key';
  // A key without npm install would show the widget and fail on the first message: stay hidden instead
  if (!['ai', 'zod', ...chain.map((target) => PACKAGE[target.provider])].every(isInstalled)) return 'missing_packages';
  return null;
}

/**
 * The kinds of files the chat accepts: those every model in the chain can read (a fallback model must manage them
 * too), none when ASSISTANT_FILES=false. The widget shows the photo and mic buttons from this.
 */
function fileKinds(env = process.env) {
  if (env.ASSISTANT_FILES === 'false' || unavailableReason(env)) return [];
  const chain = modelChain(env);
  return ['image', 'audio'].filter((kind) => chain.every((target) => (FILE_INPUTS[target.provider] || []).includes(kind)));
}

function settings(env = process.env) {
  const reasoning = REASONING.includes(env.AI_REASONING) ? env.AI_REASONING : 'low';
  return {
    reasoning,
    maxSteps: int(env.ASSISTANT_MAX_STEPS, 6, 2, 10),
    historyTurns: int(env.ASSISTANT_HISTORY_TURNS, 8, 2, 20),
    timeoutMs: int(env.ASSISTANT_TIMEOUT_MS, 45000, 10000, 120000),
    maxOutputTokens: int(env.ASSISTANT_MAX_OUTPUT_TOKENS, 900, 200, 4000),
    perMinute: int(env.ASSISTANT_RATE_PER_MINUTE, 10, 1, 120),
    perDay: int(env.ASSISTANT_RATE_PER_DAY, 150, 10, 5000),
    actionTtlMs: int(env.ASSISTANT_ACTION_TTL_MINUTES, 10, 2, 60) * 60 * 1000,
    retentionMs: int(env.ASSISTANT_RETENTION_DAYS, 30, 1, 365) * 24 * 60 * 60 * 1000,
    fileDays: int(env.ASSISTANT_FILE_DAYS, 7, 1, 30),
    filesPerMinute: int(env.ASSISTANT_FILES_PER_MINUTE, 8, 1, 60),
    filesPerDay: int(env.ASSISTANT_FILES_PER_DAY, 40, 1, 1000),
    maxFilesPerMessage: 3,
    maxTextLength: 1000,
    transcriptLimit: 60,
    historyBytes: 60000,
  };
}

module.exports = { PROVIDERS, KEY_ENV, DEFAULT_MODEL, FILE_INPUTS, modelChain, unavailableReason, fileKinds, settings, parseTarget };
