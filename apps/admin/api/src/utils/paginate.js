// Reads ?page=&limit= from the query string. Defaults: page 1 and 20 per page. Never more than 100 per page.

module.exports = (query) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};
