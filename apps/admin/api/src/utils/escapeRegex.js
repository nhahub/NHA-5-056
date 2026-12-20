// Escapes every regex special character, so a search text typed by a user matches as plain text.
// Example: escapeRegex('a.b*') gives 'a\.b\*'.

module.exports = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
