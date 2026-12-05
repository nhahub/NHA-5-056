// Runs several database writes as ONE MongoDB transaction: all of them happen, or none (SCHEMA.md section 7).
//   const result = await inTransaction(async (session) => { ...writes with { session }...; return something; });
// Needs Atlas or a replica set. A standalone MongoDB refuses transactions: then the log says so clearly.

const mongoose = require('mongoose');
const AppError = require('./appError');

const NEEDS_REPLICA_SET = /only allowed on a replica set member or mongos|replica set|Transaction numbers/i;

module.exports = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    // withTransaction retries the work on a transient error, so the work must only write through `session`
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (!(err instanceof AppError) && NEEDS_REPLICA_SET.test(err.message || '')) {
      const error = new AppError('MongoDB transactions need Atlas or a replica set (see docs/DEPLOY-ADMIN.md)', 500);
      error.isOperational = false; // production answers "Something went wrong!" and logs this text
      throw error;
    }
    throw err;
  } finally {
    await session.endSession();
  }
};
