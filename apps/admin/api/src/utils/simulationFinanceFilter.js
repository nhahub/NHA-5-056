'use strict';
const AppError = require('./appError');
// Invalid filters must never silently broaden a staff finance query.
function simulationFinanceFilter(query, toObjectId) {
  const filter = {};
  for (const [key, allowed] of Object.entries({kind:['payment','settlement','refund','withdrawal'],result:['success','declined','insufficient_funds','expired_card']})) {
    const value = query[key];
    if (value === undefined || value === '') continue;
    if (typeof value !== 'string' || !allowed.includes(value)) throw new AppError(`Invalid ${key} filter.`,400);
    filter[key] = value;
  }
  for (const key of ['bookingId','providerId','patientUserId','_id']) {
    const value = query[key];
    if (value === undefined || value === '') continue;
    if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new AppError(`Invalid ${key} filter.`,400);
    filter[key] = toObjectId(value);
  }
  return filter;
}
module.exports = {simulationFinanceFilter};
