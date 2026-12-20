const Case = require('../models/VerificationAssistance');
const { httpError,isObjectId } = require('../utils/httpError');
const enabled = () => process.env.VERIFICATION_ASSISTANCE_ENABLED === 'true';
const active = state => ['requested','acknowledged'].includes(state);
const view = row => row ? { reference: String(row._id), state: row.state, revision: row.revision, requestedAt: row.requestedAt } : null;
function scope(user) {
  if (!['patient','provider'].includes(user?.role) || !isObjectId(user._id)) throw httpError(403,'Identity assistance is not available for this account.','FORBIDDEN');
  return { _id: user._id, role: user.role };
}
function requireEnabled() { if (!enabled()) throw httpError(404,'Assistance is not enabled.','ASSISTANCE_DISABLED'); }
async function status(user) {
  const filter=scope(user);
  return { enabled:enabled(), request:enabled()?view(await Case.findOne(filter).lean()):null };
}
async function request(user) {
  requireEnabled(); const filter=scope(user), now=new Date();
  const old=await Case.findOne(filter).lean();
  if (old && active(old.state)) return view(old);
  if (old && !(new Date(old.updatedAt).getTime() <= now.getTime()-3600000)) throw httpError(429,'Please wait before requesting assistance again.','ASSISTANCE_COOLDOWN');
  try {
    if (!old) return view(await Case.create({...filter,state:'requested',revision:1,requestedAt:now}));
    const row=await Case.findOneAndUpdate({...filter,revision:old.revision,state:old.state},{$set:{state:'requested',requestedAt:now},$unset:{handledAt:1,handledBy:1},$inc:{revision:1}},{returnDocument:'after',runValidators:true});
    if (row) return view(row);
  } catch(err) { if(err.code!==11000) throw err; }
  const current=await Case.findOne(filter).lean();
  if(current && active(current.state)) return view(current);
  throw httpError(409,'Assistance request changed. Refresh and try again.','ASSISTANCE_CHANGED');
}
async function cancel(user, revision) {
  requireEnabled(); const filter=scope(user);
  if (!Number.isSafeInteger(revision)||revision<1) throw httpError(400,'Invalid request revision.','VALIDATION_ERROR');
  const row=await Case.findOneAndUpdate({...filter,revision,state:{$in:['requested','acknowledged']}},{$set:{state:'cancelled'},$inc:{revision:1}},{returnDocument:'after',runValidators:true});
  if (!row) throw httpError(409,'Assistance request changed. Refresh and try again.','ASSISTANCE_CHANGED');
  return view(row);
}
module.exports={status,request,cancel};
