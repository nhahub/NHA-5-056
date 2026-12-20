'use strict';
// The AI SDK and its providers are ES modules: they are imported lazily, on the first assistant message,
// so they never add to the API's start-up time and a missing package only disables the assistant.
const { pathToFileURL } = require('node:url');
const { KEY_ENV } = require('../config');

const modules = new Map();
const load = (name) => {
  if (!modules.has(name)) {
    const loading = import(pathToFileURL(require.resolve(name)).href);
    loading.catch(() => modules.delete(name)); // a failed import can be retried after `npm install`
    modules.set(name, loading);
  }
  return modules.get(name);
};

const FACTORIES = {
  google: ['@ai-sdk/google', 'createGoogleGenerativeAI'],
  groq: ['@ai-sdk/groq', 'createGroq'],
  openai: ['@ai-sdk/openai', 'createOpenAI'],
  anthropic: ['@ai-sdk/anthropic', 'createAnthropic'],
};

const providers = new Map();

/** The language model for { provider, model }. The key is read from the environment on first use. */
async function languageModel({ provider, model }) {
  if (!providers.has(provider)) {
    const [pkg, factory] = FACTORIES[provider] || [];
    if (!pkg) throw Object.assign(new Error(`Unknown AI provider: ${provider}`), { code: 'ASSISTANT_CONFIG' });
    const mod = await load(pkg);
    providers.set(provider, mod[factory]({ apiKey: process.env[KEY_ENV[provider]] }));
  }
  return providers.get(provider)(model);
}

const loadAi = () => load('ai');

module.exports = { languageModel, loadAi, load };
