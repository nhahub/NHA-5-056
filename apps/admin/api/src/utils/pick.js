// Returns a new object with only the allowed keys of obj.
// Used to whitelist req.body, so a client cannot sneak in fields we did not allow (like role or active).

module.exports = (obj, ...allowedKeys) => {
  const picked = {};
  allowedKeys.forEach((key) => {
    if (obj && Object.hasOwn(obj, key)) picked[key] = obj[key];
  });
  return picked;
};
