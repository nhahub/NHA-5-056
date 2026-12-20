const ProviderProfile = require('../models/ProviderProfile');
const { httpError } = require('../utils/httpError');
// All general provider evidence transactions take this row before the application row.
async function lockProviderEvidence(userId, session) {
  const profile = await ProviderProfile.findOne({userId}).session(session);
  if (!profile) throw httpError(404,'Complete your profile first.','PROFILE_NOT_FOUND');
  const locked = await ProviderProfile.updateOne({_id:profile._id,userId},{$inc:{documentRevision:1}},{session,timestamps:false});
  if (locked.matchedCount !== 1) throw httpError(409,'Registration changed; refresh and retry.','DOCUMENT_CHANGED');
  return profile;
}
const transaction = work => require('mongoose').connection.transaction(work);
module.exports = {lockProviderEvidence,transaction};
