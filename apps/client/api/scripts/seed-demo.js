#!/usr/bin/env node
// Fills the development database with a complete demo world, so every screen of the four apps has real-looking
// data: 32 patients and 26 providers (approved, waiting for review, suspended, not taking requests), catalog
// categories and services, service approvals, balances and the ledger, bank transfers, open and closed requests,
// offers, bookings in every state (done, cancelled, today, coming, waiting for payment), chats, ratings, follows,
// notifications and reports in both directions.
//
//   npm run seed:demo                     create the demo data (asks you to type the database name first)
//   npm run seed:demo -- --reset          delete the demo data, then create it again with fresh dates
//   npm run seed:demo -- --remove         delete the demo data only
//   npm run seed:demo -- --dry-run        build and check everything without connecting to the database
//   options: --yes (no question), --seed=7 (another random world), --password=Secret123 (login password)
//
// Safe by design: it refuses NODE_ENV=production, never changes or deletes anything it did not create (it keeps
// the id of every document it wrote in the "demoseeds" collection), reuses professions, categories and services
// that already exist (matched by code) and checks every document against the app's own schemas before writing.
// All demo accounts use demo-patient-NN@example.com / demo-provider-NN@example.com and the same password.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const readline = require('readline');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { buildDemoData } = require('./demo-seed/build');

const User = require('../src/models/User');
const PatientProfile = require('../src/models/PatientProfile');
const ProviderProfile = require('../src/models/ProviderProfile');
const Profession = require('../src/models/Profession');
const CatalogCategory = require('../src/models/CatalogCategory');
const ServiceCatalog = require('../src/models/ServiceCatalog');
const ServiceAccess = require('../src/models/ServiceAccess');
const ProviderApplication = require('../src/models/ProviderApplication');
const ProviderBalance = require('../src/models/ProviderBalance');
const Ledger = require('../src/models/Ledger');
const TopUpNotice = require('../src/models/TopUpNotice');
const { PatientRequest } = require('../src/models/PatientRequest');
const { Offer } = require('../src/models/Offer');
const { Booking } = require('../src/models/Booking');
const Rating = require('../src/models/Rating');
const Conversation = require('../src/models/Conversation');
const ChatMessage = require('../src/models/ChatMessage');
const ProviderFollow = require('../src/models/ProviderFollow');
const Notification = require('../src/models/Notification');
const UserReport = require('../src/models/UserReport');

// Written in this order (references first), removed in the reverse order
const MODELS = {
  professions: Profession,
  categories: CatalogCategory,
  services: ServiceCatalog,
  users: User,
  patientProfiles: PatientProfile,
  providerProfiles: ProviderProfile,
  applications: ProviderApplication,
  accesses: ServiceAccess,
  balances: ProviderBalance,
  ledger: Ledger,
  topups: TopUpNotice,
  requests: PatientRequest,
  offers: Offer,
  bookings: Booking,
  ratings: Rating,
  conversations: Conversation,
  messages: ChatMessage,
  follows: ProviderFollow,
  notifications: Notification,
  reports: UserReport,
};
const MANIFEST = 'demoseeds';
const MANIFEST_ID = 'tabibi-go-demo';
const DEMO_EMAIL = /^demo-(patient|provider)-\d+@example\.com$/;

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const found = args.find((arg) => arg.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
};

const masked = (uri) => {
  try {
    const url = new URL(uri);
    return `${url.protocol}//${url.hostname}`;
  } catch {
    return '(unreadable MONGO_URI)';
  }
};

const ask = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });

/** Every document checked against the Client API's own schema before anything is written */
async function validateAll(docs) {
  const problems = [];
  for (const [key, list] of Object.entries(docs)) {
    for (const doc of list) {
      try {
        await new MODELS[key](doc).validate();
      } catch (error) {
        problems.push(`${key} ${doc._id}: ${Object.values(error.errors || {}).map((e) => e.message).join('; ') || error.message}`);
      }
    }
  }
  return problems;
}

function printSummary(docs, accounts, password) {
  const counts = Object.entries(docs).map(([key, list]) => `${key.padEnd(17)} ${list.length}`);
  console.log(`\n${counts.join('\n')}`);
  const bookings = {};
  for (const b of docs.bookings) bookings[b.status] = (bookings[b.status] || 0) + 1;
  console.log(`\nBookings by status: ${Object.entries(bookings).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`\nPassword for every demo account: ${password}`);
  console.log('\nPatients:');
  for (const a of accounts.patients) console.log(`  ${a.email.padEnd(32)} ${a.name}  (${a.state}, ${a.place})`);
  console.log('\nProviders:');
  for (const a of accounts.providers) console.log(`  ${a.email.padEnd(32)} ${a.name}  (${a.profession}, ${a.state})`);
  console.log('\nAdmin: sign in with your owner account (apps/admin/api: npm run seed creates it).');
}

/** Deletes what the demo created, and what the app later attached to demo accounts (their sessions, uploads...) */
async function removeDemo(db) {
  const manifest = await db.collection(MANIFEST).findOne({ _id: MANIFEST_ID });
  if (!manifest) {
    console.log('No demo data found.');
    return false;
  }
  const ids = (key) => manifest.ids[key] || [];
  const users = ids('users');
  const patients = ids('patientProfiles');
  const providers = ids('providerProfiles');
  const bookings = [...ids('bookings'), ...(await db.collection('bookings').distinct('_id', { $or: [{ patientUserId: { $in: users } }, { providerUserId: { $in: users } }] }))];
  const requests = [...ids('requests'), ...(await db.collection('Patient_Requests').distinct('_id', { patientUserId: { $in: users } }))];
  const conversations = [...ids('conversations'), ...(await db.collection('conversations').distinct('_id', { bookingId: { $in: bookings } }))];
  const applications = await db.collection('providerapplications').distinct('_id', { providerId: { $in: providers } });

  // Linked rows the app may have created while someone used the demo accounts. Native deletes on purpose: the
  // ledger model forbids deletes (real ledger rows are immutable); these rows all belong to demo providers.
  const linked = [
    ['chatmessages', { conversationId: { $in: conversations } }],
    ['conversations', { _id: { $in: conversations } }],
    ['ratings', { $or: [{ bookingId: { $in: bookings } }, { patientUserId: { $in: users } }, { providerProfileId: { $in: providers } }] }],
    ['userreports', { $or: [{ bookingId: { $in: bookings } }, { reporterUserId: { $in: users } }, { reportedUserId: { $in: users } }] }],
    ['simulationtransactions', { $or: [{ bookingId: { $in: bookings } }, { providerId: { $in: providers } }] }],
    ['Time_Proposals', { bookingId: { $in: bookings } }],
    ['offers', { $or: [{ requestId: { $in: requests } }, { providerUserId: { $in: users } }] }],
    ['bookings', { _id: { $in: bookings } }],
    ['Patient_Requests', { $or: [{ _id: { $in: requests } }, { targetProviderId: { $in: providers } }] }],
    ['providerfollows', { $or: [{ patientId: { $in: users } }, { providerId: { $in: providers } }] }],
    ['notifications', { userId: { $in: users } }],
    ['ledgerentries', { providerId: { $in: providers } }],
    ['Provider_Balances', { providerId: { $in: providers } }],
    ['banktopups', { providerId: { $in: providers } }],
    ['providerserviceaccesses', { providerId: { $in: providers } }],
    ['providerdocuments', { providerId: { $in: providers } }],
    ['interviews', { $or: [{ providerId: { $in: providers } }, { applicationId: { $in: applications } }] }],
    ['practicalexams', { $or: [{ providerId: { $in: providers } }, { applicationId: { $in: applications } }] }],
    ['examattempts', { providerId: { $in: providers } }],
    ['providerapplications', { providerId: { $in: providers } }],
    ['Provider_Verifications', { $or: [{ providerId: { $in: providers } }, { userId: { $in: users } }] }],
    ['patientverifications', { $or: [{ patientId: { $in: patients } }, { patientUserId: { $in: users } }] }],
    ['User_Documents', { userId: { $in: users } }],
    ['refreshtokens', { userId: { $in: users } }],
    ['patientprofiles', { _id: { $in: patients } }],
    ['providerprofiles', { _id: { $in: providers } }],
    ['users', { _id: { $in: users }, email: { $regex: DEMO_EMAIL } }],
    // reference data the demo created (never the professions, categories or services that already existed)
    ['servicecatalogs', { _id: { $in: ids('services') } }],
    ['servicecategories', { _id: { $in: ids('categories') } }],
    ['professions', { _id: { $in: ids('professions') } }],
  ];
  let total = 0;
  for (const [collection, filter] of linked) {
    const { deletedCount } = await db.collection(collection).deleteMany(filter);
    if (deletedCount) console.log(`  removed ${String(deletedCount).padStart(4)} from ${collection}`);
    total += deletedCount;
  }
  await db.collection(MANIFEST).deleteOne({ _id: MANIFEST_ID });
  console.log(`Removed ${total} demo documents.`);
  return true;
}

async function existingByCode(Model, codes) {
  const rows = await Model.find({ code: { $in: codes } }).lean();
  return Object.fromEntries(rows.map((row) => [row.code, row]));
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run with NODE_ENV=production.');
  const password = option('password', 'Demo@12345');
  const seed = Number(option('seed', 2026));
  if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number.');
  if (password.length < 8) throw new Error('--password must be at least 8 characters.');
  const imageBase = process.env.CLIENT_PUBLIC_URL || 'http://localhost:3000';

  if (flag('dry-run')) {
    const { docs, accounts } = buildDemoData({ now: new Date(), seed, passwordHash: await bcrypt.hash(password, 4), imageBase, isLive: ServiceCatalog.isLiveOf });
    const problems = await validateAll(docs);
    if (problems.length) throw new Error(`${problems.length} documents failed validation:\n${problems.slice(0, 20).join('\n')}`);
    printSummary(docs, accounts, password);
    console.log('\nDry run: every document is valid. Nothing was written.');
    return;
  }

  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set (apps/client/api/.env).');
  const dbName = process.env.MONGO_DB_NAME || 'tabibi_go';
  console.log(`Database: ${masked(process.env.MONGO_URI)} / ${dbName}`);
  if (!flag('yes')) {
    const action = flag('remove') ? 'DELETE the demo data from' : flag('reset') ? 'DELETE and RE-CREATE the demo data in' : 'ADD demo data to';
    const answer = await ask(`This will ${action} "${dbName}". Type the database name to continue: `);
    if (answer !== dbName) {
      console.log('Cancelled.');
      return;
    }
  }

  await mongoose.connect(process.env.MONGO_URI, { dbName });
  const db = mongoose.connection.db;

  if (flag('remove') || flag('reset')) {
    await removeDemo(db);
    if (flag('remove')) return;
  } else if (await db.collection(MANIFEST).findOne({ _id: MANIFEST_ID })) {
    console.log('Demo data already exists. Use --reset to recreate it with fresh dates, or --remove to delete it.');
    return;
  }

  // Accounts with the demo emails or phones that the demo did not create: stop rather than touch them
  const clash = await User.findOne({ email: { $regex: DEMO_EMAIL } }).select('email').lean();
  if (clash) throw new Error(`${clash.email} already exists but was not created by this script. Delete it or pick another database.`);

  const content = require('./demo-seed/content');
  const owner = await db.collection('staffs').findOne({ role: 'owner' }, { projection: { _id: 1 } });
  const existing = {
    professions: await existingByCode(Profession, content.PROFESSIONS.map((p) => p.code)),
    categories: await existingByCode(CatalogCategory, content.CATEGORIES.map((c) => c.code)),
    services: await existingByCode(ServiceCatalog, content.SERVICES.map((s) => s.code)),
  };
  console.log('Building the demo world...');
  const passwordHash = await bcrypt.hash(password, 12);
  const { docs, accounts } = buildDemoData({ now: new Date(), seed, passwordHash, imageBase, existing, adminId: owner?._id || null, isLive: ServiceCatalog.isLiveOf });

  const phones = docs.users.map((u) => u.phone);
  const phoneClash = await User.findOne({ phone: { $in: phones } }).select('phone').lean();
  if (phoneClash) throw new Error(`The phone ${phoneClash.phone} is already used by another account. Nothing was written.`);

  const problems = await validateAll(docs);
  if (problems.length) throw new Error(`${problems.length} documents failed validation, nothing was written:\n${problems.slice(0, 20).join('\n')}`);

  // The manifest first: if a write fails halfway, --remove still finds everything
  const ids = Object.fromEntries(Object.entries(docs).map(([key, list]) => [key, list.map((doc) => doc._id)]));
  await db.collection(MANIFEST).insertOne({ _id: MANIFEST_ID, createdAt: new Date(), seed, ids });

  for (const [key, Model] of Object.entries(MODELS)) {
    const list = docs[key];
    if (!list.length) continue;
    await Model.insertMany(list, { ordered: true });
    process.stdout.write(`  ${key.padEnd(17)} ${String(list.length).padStart(4)}\n`);
  }
  // The indexes the app expects (it also creates them when it starts)
  await Promise.all([Rating.createIndexes(), ProviderFollow.createIndexes(), Notification.createIndexes()]);

  printSummary(docs, accounts, password);
  console.log('\nDone. Run it again with --reset to refresh the dates, or --remove to delete everything it made.');
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(`\nDemo seed failed: ${error.message}`);
      if (error.writeErrors?.length) console.error(error.writeErrors.slice(0, 5).map((e) => e.errmsg).join('\n'));
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { MODELS, MANIFEST, MANIFEST_ID, validateAll, removeDemo };
