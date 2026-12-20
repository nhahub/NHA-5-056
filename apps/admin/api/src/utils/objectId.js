// Checks an id that comes from a URL, a query string or a body before it reaches a query.
// isId('6b04774e6e6759472a672d2d') is true; numbers, objects, arrays and other strings are false.

exports.isId = (value) => typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);
