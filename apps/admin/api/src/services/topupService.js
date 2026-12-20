// Bank top-ups (Step 15, SCHEMA.md 4.17 and 5.6). Providers transfer money to the platform outside the app and
// enter the amount and the transfer reference (pending). An admin matches it with the bank statement and records it
// (money moves: top-up + ledger entry + balance in ONE transaction), or rejects it, or records a transfer directly.
// Reject only a transfer that does not exist or does not match; a wrong amount is recorded with the corrected
// amount, because the reference of a rejected top-up can never be used again (it is unique). Amounts: PIASTRES.

const mongoose = require('mongoose');
const BankTopup = require('../models/bankTopupModel');
const ProviderProfile = require('../models/providerProfileModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const { notifyProvider, eventKey } = require('./notificationService');
const { postLedgerEntry } = require('./ledgerService');
const { CHANGED_MEANWHILE } = require('../constants');

const { trusted } = mongoose;
const populateStaff = { path: 'recordedBy', select: 'name email role', options: { includeInactive: true } };
const REFERENCE_USED = 'This transfer reference is already used';

// The shape of a top-up in every answer, with its provider { id, fullName, balance }
const shape = (topup, providerOf) => {
  const provider = providerOf.get(String(topup.providerId));
  return {
    id: topup._id,
    status: topup.status,
    amount: topup.amount,
    transferReference: topup.transferReference,
    createdAt: topup.createdAt,
    recordedAt: topup.recordedAt || null,
    recordedBy: topup.recordedBy || null,
    rejectionReason: topup.rejectionReason || null,
    provider: provider ? { id: provider._id, fullName: provider.fullName, balance: provider.balance } : null,
  };
};
const shapeAll = async (topups) => {
  const ids = [...new Set(topups.map((t) => String(t.providerId)))];
  const providers = await ProviderProfile.find({ _id: trusted({ $in: ids }) }).select('fullName balance').lean();
  const providerOf = new Map(providers.map((p) => [String(p._id), p]));
  return topups.map((topup) => shape(topup, providerOf));
};

const findPending = async (id) => {
  const topup = await BankTopup.findById(id);
  if (!topup) throw new AppError('No top-up found with that ID', 404);
  if (topup.status !== 'pending') throw new AppError(`This top-up is already ${topup.status}`, 400);
  return topup;
};

// After a recorded top-up: the audit line (never the transfer reference) and the provider's notification
const afterRecord = async (ctx, action, topup, entry, previousAmount) => {
  await auditService.record(ctx, action, {
    target: topup._id,
    targetModel: 'BankTopup',
    meta: { amount: topup.amount, balanceAfter: entry.balanceAfter, previousAmount },
  });
  await notifyProvider(topup.providerId, 'top_up_recorded', {
    entityType: 'bank_topup',
    entityId: topup._id,
    eventKey: eventKey('top_up_recorded', topup._id, topup.recordedAt),
    vars: { amountPiastres: topup.amount },
  });
};

// GET /balance/top-ups?status=pending|recorded|rejected|all&providerId=   (pending oldest first, the others newest first)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'pending';
  const filter = status === 'all' ? {} : { status };
  if (query.providerId !== undefined) filter.providerId = query.providerId;
  const sort = status === 'pending' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };

  const [topups, total] = await Promise.all([
    BankTopup.find(filter).sort(sort).skip(skip).limit(limit).populate(populateStaff).lean(),
    BankTopup.countDocuments(filter),
  ]);
  return { topups: await shapeAll(topups), total, page };
};

// GET /balance/top-ups/:id
exports.get = async (id) => {
  const topup = await BankTopup.findById(id).populate(populateStaff).lean();
  if (!topup) throw new AppError('No top-up found with that ID', 404);
  return (await shapeAll([topup]))[0];
};

// POST /balance/top-ups   a transfer recorded directly (no provider request). Answer: the top-up and balanceAfter.
exports.recordDirect = async (ctx, { providerId, amount, transferReference }) => {
  if (!(await ProviderProfile.exists({ _id: providerId }))) throw new AppError('Provider not found', 404);
  if (await BankTopup.exists({ transferReference })) throw new AppError(REFERENCE_USED, 409);

  let result;
  try {
    result = await inTransaction(async (session) => {
      const [topup] = await BankTopup.create(
        [{ providerId, amount, transferReference, status: 'recorded', recordedBy: ctx.staff._id, recordedAt: new Date() }],
        { session }
      );
      const entry = await postLedgerEntry(session, {
        providerId,
        type: 'top_up',
        amount,
        reference: String(topup._id),
        createdBy: ctx.staff._id,
        idempotencyKey: `topup:${topup._id}`,
      });
      return { topup, entry };
    });
  } catch (err) {
    if (err.code === 11000) throw new AppError(REFERENCE_USED, 409); // the same reference at the same moment
    throw err;
  }

  await afterRecord(ctx, 'bank_topup.recorded_direct', result.topup, result.entry);
  return { topup: await exports.get(result.topup._id), balanceAfter: result.entry.balanceAfter };
};

// PATCH /balance/top-ups/:id/record   pending -> recorded. An amount sent by the admin (from the bank statement)
// replaces the amount the provider typed, in the same transaction. Answer: the top-up and balanceAfter.
exports.record = async (ctx, id, { amount }) => {
  const topup = await findPending(id);
  const finalAmount = amount ?? topup.amount;
  const previousAmount = finalAmount !== topup.amount ? topup.amount : undefined;

  const { recorded, entry } = await inTransaction(async (session) => {
    const set = { status: 'recorded', recordedBy: ctx.staff._id, recordedAt: new Date() };
    if (previousAmount !== undefined) set.amount = finalAmount;
    const saved = await BankTopup.findOneAndUpdate(
      { _id: topup._id, status: 'pending' },
      { $set: set },
      { returnDocument: 'after', runValidators: true, session }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    const posted = await postLedgerEntry(session, {
      providerId: saved.providerId,
      type: 'top_up',
      amount: saved.amount,
      reference: String(saved._id),
      createdBy: ctx.staff._id,
      idempotencyKey: `topup:${saved._id}`,
    });
    return { recorded: saved, entry: posted };
  });

  await afterRecord(ctx, 'bank_topup.recorded', recorded, entry, previousAmount);
  return { topup: await exports.get(recorded._id), balanceAfter: entry.balanceAfter };
};

// PATCH /balance/top-ups/:id/reject   pending -> rejected. No money moves, so no password and no transaction.
exports.reject = async (ctx, id, rejectionReason) => {
  const topup = await findPending(id);
  const rejected = await BankTopup.findOneAndUpdate(
    { _id: topup._id, status: 'pending' },
    { $set: { status: 'rejected', rejectionReason } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!rejected) throw new AppError(CHANGED_MEANWHILE, 409);

  await auditService.record(ctx, 'bank_topup.rejected', {
    target: rejected._id,
    targetModel: 'BankTopup',
    meta: { status: 'rejected', previousStatus: 'pending', reason: rejectionReason },
  });
  await notifyProvider(rejected.providerId, 'top_up_rejected', {
    entityType: 'bank_topup',
    entityId: rejected._id,
    eventKey: eventKey('top_up_rejected', rejected._id, rejected.updatedAt),
    vars: { reason: rejectionReason },
  });
  return exports.get(rejected._id);
};
