// Read-only with --check; create missing indexes only after a conflict-free preflight. Never drop indexes.
const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
loadEnv();
const { runWithDatabase } = require('../config/database');
mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);
const models = { ...require('../models'), ProviderIdentityCheck: require('../models/providerIdentityCheckModel'),
  AdminNotification: require('../models/adminNotificationModel'), QuestionBank: require('../models/questionBankModel') };
const { compareIndexes } = require('../utils/indexComparison');
runWithDatabase('Indexes', async () => {
  const check = process.argv.includes('--check');
  const pending = [];
  let issues = false, conflicts = false;
  for (const [name, Model] of Object.entries(models)) {
    let existing = [];
    try { existing = (await Model.collection.indexes()).filter(index => index.name !== '_id_'); }
    catch (err) { if (err.codeName !== 'NamespaceNotFound' && err.code !== 26) throw err; }
    const result = compareIndexes(Model.schema.indexes(), existing);
    console.log(name, JSON.stringify(result));
    if (result.missing.length || result.conflicts.length) issues = true;
    if (result.conflicts.length) conflicts = true;
    if (result.missing.length) pending.push(Model);
  }
  if (conflicts || (check && issues)) { process.exitCode = 1; return; }
  if (!check) for (const Model of pending) await Model.createIndexes();
});
