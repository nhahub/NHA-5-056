// Creates the indexes the Admin API models declare that are missing in the database, model by model. It NEVER drops
// an index. With --check it only prints, per model, what is missing and what the database has that the code does not
// declare. It reads MONGO_URI like the server does and prints no secret. Khaled runs it (for example against Atlas):
//   npm run db:indexes             create the missing ones
//   npm run db:indexes -- --check  only report

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');

// Mongoose would build every index by itself when it connects: off, so --check really only reads
mongoose.set('autoIndex', false);
const models = require('../models');

loadEnv();

const keyOf = (keys) => JSON.stringify(keys);

runWithDatabase('Indexes', async () => {
  const check = process.argv.includes('--check');
  for (const [name, Model] of Object.entries(models)) {
    const declared = Model.schema.indexes().map(([keys]) => keyOf(keys));
    let existing = [];
    try {
      existing = (await Model.collection.indexes()).filter((index) => index.name !== '_id_').map((index) => keyOf(index.key));
    } catch (err) {
      if (err.codeName !== 'NamespaceNotFound') throw err; // the collection does not exist yet: nothing there
    }
    const missing = declared.filter((key) => !existing.includes(key));
    const extra = existing.filter((key) => !declared.includes(key));
    if (!check && missing.length) await Model.createIndexes(); // creates only; never drops
    const done = !check && missing.length ? '  (created)' : '';
    console.log(`${name.padEnd(22)} missing: ${missing.join(' ') || '-'} | not declared: ${extra.join(' ') || '-'}${done}`);
  }
});
