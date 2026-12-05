// Reports for the admin web and the defense (Step 16B): an overview, bookings by period, money by period, top
// services and top providers. READ ONLY, and nothing is written to the audit log. Ranges are Egypt dates
// (utils/reportRange.js); aggregations group by $dateToString with timezone Africa/Cairo, and every series is
// filled with zeros so charts have no gaps. Money: ledger sums are PIASTRES, booking prices are EGP, and every field
// name says which. No personal data except the provider fullName and the catalog names in the top lists.

const mongoose = require('mongoose');
const Booking = require('../models/bookingModel');
const LedgerEntry = require('../models/ledgerEntryModel');
const PatientProfile = require('../models/patientProfileModel');
const ProviderProfile = require('../models/providerProfileModel');
const ProviderApplication = require('../models/providerApplicationModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const Service = require('../models/serviceModel');
const { ZONE, periodsOf } = require('../utils/reportRange');
const { BOOKING_STATUSES } = require('../constants');

const { trusted } = mongoose;
const DONE = ['completed', 'rated'];
const egp = (value) => Math.round((value || 0) * 100) / 100; // a sum of EGP prices, without float noise
const zeroStatuses = () => Object.fromEntries(BOOKING_STATUSES.map((status) => [status, 0]));
const formatOf = (groupBy) => (groupBy === 'month' ? '%Y-%m' : '%Y-%m-%d');
const inRange = ({ start, end }) => ({ $gte: start, $lt: end });
const echo = (range) => ({ from: range.from, to: range.to });

// GET /reports/overview: totals for the range
exports.overview = async (range) => {
  const created = inRange(range);
  const [byStatusRows, valueRows, moneyRows, newPatients, newProviders, applicationsApproved, activeCatalogItems, publishedCards] =
    await Promise.all([
      Booking.aggregate([{ $match: { createdAt: created } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Booking.aggregate([
        { $match: { createdAt: created, status: { $in: DONE } } },
        { $group: { _id: null, value: { $sum: '$price' } } },
      ]),
      LedgerEntry.aggregate([
        { $match: { createdAt: created, type: { $in: ['commission', 'top_up', 'adjustment'] } } },
        { $group: { _id: '$type', sum: { $sum: '$amount' }, n: { $sum: 1 } } },
      ]),
      PatientProfile.countDocuments({ createdAt: trusted(created) }),
      ProviderProfile.countDocuments({ createdAt: trusted(created) }),
      ProviderApplication.countDocuments({ status: 'approved', reviewedAt: trusted(created) }),
      ServiceCatalog.countDocuments({ isActive: true }),
      Service.countDocuments({ status: 'published' }),
    ]);

  const byStatus = zeroStatuses();
  byStatusRows.forEach((row) => {
    byStatus[row._id] = row.n;
  });
  const money = Object.fromEntries(moneyRows.map((row) => [row._id, row]));
  return {
    ...echo(range),
    bookings: {
      created: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      completedValueEgp: egp(valueRows[0]?.value),
    },
    money: {
      commissionPiastres: -(money.commission?.sum || 0), // commission entries are negative: the platform's income
      topUps: { count: money.top_up?.n || 0, amountPiastres: money.top_up?.sum || 0 },
      adjustmentsNetPiastres: money.adjustment?.sum || 0,
    },
    people: { newPatients, newProviders, applicationsApproved },
    catalog: { activeCatalogItems, publishedCards }, // now, not for the range
  };
};

// GET /reports/bookings: the bookings CREATED in each period, by status
exports.bookings = async (range) => {
  const rows = await Booking.aggregate([
    { $match: { createdAt: inRange(range) } },
    {
      $group: {
        _id: { period: { $dateToString: { format: formatOf(range.groupBy), date: '$createdAt', timezone: ZONE } }, status: '$status' },
        n: { $sum: 1 },
      },
    },
  ]);
  const series = new Map(periodsOf(range).map((period) => [period, { period, total: 0, byStatus: zeroStatuses() }]));
  rows.forEach(({ _id, n }) => {
    const point = series.get(_id.period);
    if (!point) return;
    point.byStatus[_id.status] = n;
    point.total += n;
  });
  return { ...echo(range), groupBy: range.groupBy, series: [...series.values()] };
};

// GET /reports/revenue: money from the ledger by period (index { type, createdAt }), plus totals
exports.revenue = async (range) => {
  const rows = await LedgerEntry.aggregate([
    { $match: { type: { $in: ['commission', 'top_up', 'adjustment'] }, createdAt: inRange(range) } },
    {
      $group: {
        _id: { period: { $dateToString: { format: formatOf(range.groupBy), date: '$createdAt', timezone: ZONE } }, type: '$type' },
        sum: { $sum: '$amount' },
        n: { $sum: 1 },
      },
    },
  ]);
  const empty = (period) => ({ period, commissionPiastres: 0, topUpsPiastres: 0, adjustmentsNetPiastres: 0, commissionCount: 0 });
  const series = new Map(periodsOf(range).map((period) => [period, empty(period)]));
  rows.forEach(({ _id, sum, n }) => {
    const point = series.get(_id.period);
    if (!point) return;
    if (_id.type === 'commission') {
      point.commissionPiastres = -sum;
      point.commissionCount = n;
    }
    if (_id.type === 'top_up') point.topUpsPiastres = sum;
    if (_id.type === 'adjustment') point.adjustmentsNetPiastres = sum;
  });
  const points = [...series.values()];
  const total = (key) => points.reduce((a, p) => a + p[key], 0);
  return {
    ...echo(range),
    groupBy: range.groupBy,
    series: points,
    totals: {
      commissionPiastres: total('commissionPiastres'),
      topUpsPiastres: total('topUpsPiastres'),
      adjustmentsNetPiastres: total('adjustmentsNetPiastres'),
      commissionCount: total('commissionCount'),
    },
  };
};

// Completed (or rated) bookings in the range, grouped by one field, most bookings first
const topBy = (range, field, limit) =>
  Booking.aggregate([
    { $match: { status: { $in: DONE }, completedAt: inRange(range) } },
    { $group: { _id: `$${field}`, bookings: { $sum: 1 }, value: { $sum: '$price' } } },
    { $sort: { bookings: -1, value: -1, _id: 1 } },
    { $limit: limit },
  ]);

// GET /reports/top-services
exports.topServices = async (range, limit) => {
  const rows = await topBy(range, 'catalogId', limit);
  const catalogs = await ServiceCatalog.find({ _id: trusted({ $in: rows.map((r) => r._id) }) }).select('code nameAr nameEn').lean();
  const of = new Map(catalogs.map((c) => [String(c._id), c]));
  return {
    ...echo(range),
    services: rows.map((row) => {
      const c = of.get(String(row._id));
      return { catalog: c ? { id: c._id, code: c.code, nameAr: c.nameAr, nameEn: c.nameEn } : { id: row._id }, bookings: row.bookings, valueEgp: egp(row.value) };
    }),
  };
};

// GET /reports/top-providers
exports.topProviders = async (range, limit) => {
  const rows = await topBy(range, 'providerId', limit);
  const providers = await ProviderProfile.find({ _id: trusted({ $in: rows.map((r) => r._id) }) }).select('fullName').lean();
  const of = new Map(providers.map((p) => [String(p._id), p]));
  return {
    ...echo(range),
    providers: rows.map((row) => {
      const p = of.get(String(row._id));
      return { provider: { id: row._id, fullName: p?.fullName || null }, bookings: row.bookings, valueEgp: egp(row.value) };
    }),
  };
};
