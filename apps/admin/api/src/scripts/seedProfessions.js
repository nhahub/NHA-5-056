// Creates the two professions and the documents each one requires (Khaled's table, Step 10). Real reference data
// (needed on a real database too), so it lives in scripts/, not dev-data/. It creates a profession only if its code
// does not exist, and it never overwrites or deletes anything.
// Run it yourself (before seed:providers and seed:catalog):  npm run seed:professions

const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const Profession = require('../models/professionModel');

loadEnv();

// Required documents per profession:
//                    physiotherapist   nurse
//   national_id      required          required
//   degree           required          required
//   internship       required          optional
//   license          required          required
//   syndicate_card   required          required
//   bls              optional          required
//   experience       required          required
//   certificate, other: optional for both (postgraduate studies, courses)
const PROFESSIONS = [
  {
    code: 'physiotherapist',
    nameAr: 'أخصائي علاج طبيعي',
    nameEn: 'Physiotherapist',
    requiredDocumentTypes: ['national_id', 'degree', 'internship', 'license', 'syndicate_card', 'experience'],
  },
  {
    code: 'nurse',
    nameAr: 'ممرض / ممرضة',
    nameEn: 'Nurse',
    requiredDocumentTypes: ['national_id', 'degree', 'license', 'syndicate_card', 'bls', 'experience'],
  },
];

runWithDatabase('Seed', async () => {
  await Profession.init(); // the unique index on code, before we insert

  for (const item of PROFESSIONS) {
    if (await Profession.exists({ code: item.code })) {
      console.log(`${item.code}: already exists`);
      continue;
    }
    await Profession.create(item);
    console.log(`${item.code}: created (${item.requiredDocumentTypes.length} required documents)`);
  }
});
