// API messages used by more than one service, written once so they never drift apart.

// A conditional update matched nothing: another staff (or another tab) changed the record first
const CHANGED_MEANWHILE = 'Someone else changed this just now. Reload it and try again.';

module.exports = { CHANGED_MEANWHILE };
