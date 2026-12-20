// Hides the middle of a phone number before it is shown: keeps the first 5 and the last 3 characters.
// Example: maskPhone('+201012345678') gives '+2010*****678'. Full phone numbers never leave the API.

module.exports = (phone) => {
  if (typeof phone !== 'string' || phone.length <= 8) return phone ? '*'.repeat(phone.length) : null;
  return `${phone.slice(0, 5)}${'*'.repeat(phone.length - 8)}${phone.slice(-3)}`;
};
