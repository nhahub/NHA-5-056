'use strict';
// Is the automatic check usable right now? Used for one line at API start and by `npm run verification:doctor`.
// Never prints or returns the secret.

const ai = require('./client');
const gate = require('./gate');

const PROBLEMS = {
  secret: 'VERIFICATION_AI_SECRET is missing or shorter than 32 characters',
  url: 'VERIFICATION_AI_URL is not a local http or an https address',
  config: 'the AI settings are incomplete',
  unreachable: 'the AI service does not answer (is the Docker container running?)',
  timeout: 'the AI service did not answer in time',
  rejected: 'the AI service refused the secret (it must be the same in both .env files)',
  invalid: 'the AI service gave an unexpected answer',
  disabled: 'the AI service has this check switched off',
  busy: 'the AI service stayed busy',
};

async function describe(options = {}) {
  const config = ai.configuration();
  const state = {
    required: gate.required(),
    active: gate.active(),
    url: config.url ? config.url.origin : null,
    problem: config.problem || null,
    ready: false,
    models: {},
  };
  if (!state.active || state.problem) return state;
  try {
    const answer = await ai.ready(options);
    state.ready = answer.ready;
    state.models = answer.models;
  } catch (error) {
    state.problem = error?.reason || 'unreachable';
  }
  return state;
}

const missingModels = (models) => ['face', 'ocr'].filter((name) => models[name] !== 'ready');

function summary(state) {
  if (!state.active) return 'Verification AI: off (VERIFICATION_AI_REQUIRED=false). Identity photos and documents are not checked automatically.';
  const mode = state.required ? 'required' : 'optional';
  if (state.problem) {
    const effect = state.required ? 'Identity photos and documents will be refused until this is fixed' : 'Files go to staff unchecked';
    return `Verification AI (${mode}): NOT READY - ${PROBLEMS[state.problem] || state.problem}. ${effect}. Run: npm run verification:doctor`;
  }
  const missing = missingModels(state.models);
  if (missing.length) return `Verification AI (${mode}): NOT READY - model(s) not ready: ${missing.join(', ')}. Run: npm run verification:doctor`;
  return `Verification AI (${mode}): ready at ${state.url} (face, text reading and photo checks).`;
}

/** One line in the API log at start, without delaying the start. */
function announce() {
  if (process.env.NODE_ENV === 'test') return;
  describe({ timeoutMs: 180_000 })
    .then((state) => console.log(summary(state)))
    .catch(() => console.log('Verification AI: status unknown. Run: npm run verification:doctor'));
}

module.exports = { describe, summary, announce, PROBLEMS, missingModels };
