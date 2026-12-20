// What the AI read from a patient's ID photos (Client API: utils/cardRead.js, kept on the submission as
// `cardRead`), set beside what the patient entered, so the reviewer sees at once what agrees and what does not.
// Never the national ID itself: its last 4 digits only, and a count of other accounts whose ID had the same number.

const day = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

// entered: { dateOfBirth, gender } as the patient gave them (the submission's snapshot first).
function cardReadReview(read, entered = {}, now = new Date()) {
  if (!read || typeof read !== 'object') return null;
  const birthDate = day(read.birthDate);
  const gender = ['male', 'female'].includes(read.gender) ? read.gender : null;
  const nationalIdLast4 = /^\d{4}$/.test(read.nationalIdLast4 || '') ? read.nationalIdLast4 : null;
  const cardExpiresAt = day(read.cardExpiresAt);
  const otherAccounts = Number.isInteger(read.otherAccounts) && read.otherAccounts >= 0 ? read.otherAccounts : null;
  if (!birthDate && !gender && !nationalIdLast4 && !cardExpiresAt && otherAccounts === null) return null;
  const enteredBirth = day(entered.dateOfBirth);
  const enteredGender = entered.gender || null;
  return {
    birthDate,
    gender,
    nationalIdLast4,
    cardExpiresAt,
    cardExpired: cardExpiresAt ? cardExpiresAt < day(now) : null,
    otherAccounts,
    matches: {
      birthDate: birthDate && enteredBirth ? birthDate === enteredBirth : null,
      gender: gender && enteredGender ? gender === enteredGender : null,
    },
  };
}

// Short codes for the queue: what deserves a closer look before approving.
function cardReadFlags(review) {
  if (!review) return [];
  return [
    review.matches.birthDate === false && 'birth_date_differs',
    review.matches.gender === false && 'gender_differs',
    review.cardExpired === true && 'card_expired',
    review.otherAccounts > 0 && 'same_id_other_account',
  ].filter(Boolean);
}

module.exports = { cardReadReview, cardReadFlags };
