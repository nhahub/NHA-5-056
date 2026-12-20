const mongoose = require('mongoose');
const User = require('../models/userModel');
const PatientProfile = require('../models/patientProfileModel');
const { isId } = require('./objectId');

const normalizeSearch = (value) => (typeof value === 'string' ? value.trim().slice(0, 80) : '');

const regexFor = (value) => new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

// Patient list and verification queue share the same search semantics. Phone is searched in the
// owning User collection, but responses still expose only the masked value from the service layer.
const patientSearchFilter = async (value) => {
  const search = normalizeSearch(value);
  if (!search) return null;

  const regex = regexFor(search);
  const conditions = [
    { fullName: regex },
    { 'location.governorate': regex },
    { 'location.area': regex },
  ];
  if (isId(search)) conditions.push({ _id: new mongoose.Types.ObjectId(search) });

  const users = await User.find({ phone: regex }).select('_id').lean();
  if (users.length) conditions.push({ userId: { $in: users.map((user) => user._id) } });
  return { $or: conditions };
};

const patientIdsForSearch = async (value) => {
  const filter = await patientSearchFilter(value);
  if (!filter) return null;
  const patients = await PatientProfile.find(filter).select('_id').limit(100).lean();
  return patients.map((patient) => patient._id);
};

module.exports = { normalizeSearch, patientSearchFilter, patientIdsForSearch };
