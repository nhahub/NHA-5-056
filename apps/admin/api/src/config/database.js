// Database configuration: the global Mongoose settings, connecting and disconnecting.
// The API server (server.js) and every script use it, so the settings are the same everywhere.
// Transactions (utils/inTransaction.js) need Atlas or a replica set: see docs/DEPLOY-ADMIN.md.

const mongoose = require('mongoose');
const { requireEnv, refuseInProduction } = require('./env');

// Reject query operators ($gt, $ne ...) that arrive inside user input. Our own operators use mongoose.trusted().
mongoose.set('sanitizeFilter', true);
// MONGO_AUTO_INDEX=false: Mongoose does not build indexes at start-up (production with narrow Atlas roles creates them
// with npm run db:indexes instead, docs/database/ATLAS-HARDENING.md). Empty: the indexes are built at start-up.
if (process.env.MONGO_AUTO_INDEX === 'false') mongoose.set('autoIndex', false);

exports.connectDatabase = async () => {
  const conn = await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.MONGO_DB_NAME || "tabibi_go" });
  return conn.connection.name;
};

exports.disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
};

// For scripts (call loadEnv() first): checks the variables, connects, runs the work, always disconnects.
// An error prints "<label> failed: <message>" and sets exit code 1.
//   requiredEnv  variables that must be set (default MONGO_URI)
//   devOnly      fake-data seeds: refuse to run when NODE_ENV is production (checked before connecting)
exports.runWithDatabase = async (label, work, { requiredEnv = ['MONGO_URI'], devOnly = false } = {}) => {
  try {
    if (devOnly) refuseInProduction();
    requireEnv(...requiredEnv);
    await exports.connectDatabase();
    await work();
  } catch (err) {
    console.log(`${label} failed:`, err.message);
    process.exitCode = 1;
  } finally {
    await exports.disconnectDatabase();
  }
};
