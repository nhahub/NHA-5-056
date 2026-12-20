const test = require('node:test');
const assert = require('node:assert/strict');
const { modelChain } = require('../src/assistant/config');

test('Google defaults to a supported Flash Lite model with a distinct fallback', () => {
  assert.deepEqual(
    modelChain({ GOOGLE_GENERATIVE_AI_API_KEY: 'test-key' }),
    [
      { provider: 'google', model: 'gemini-3.5-flash-lite' },
      { provider: 'google', model: 'gemini-3.5-flash' },
    ]
  );
});

test('custom Google model retains the default fallback unless fallbacks are explicitly overridden', () => {
  assert.deepEqual(
    modelChain({ AI_PROVIDER: 'google', AI_MODEL: 'gemini-3-flash-preview', GOOGLE_GENERATIVE_AI_API_KEY: 'test-key' }),
    [
      { provider: 'google', model: 'gemini-3-flash-preview' },
      { provider: 'google', model: 'gemini-3.5-flash' },
    ]
  );
  assert.deepEqual(
    modelChain({
      AI_PROVIDER: 'google',
      AI_MODEL: 'gemini-3-flash-preview',
      AI_FALLBACK_MODELS: '',
      GOOGLE_GENERATIVE_AI_API_KEY: 'test-key',
    }),
    [{ provider: 'google', model: 'gemini-3-flash-preview' }]
  );
});
