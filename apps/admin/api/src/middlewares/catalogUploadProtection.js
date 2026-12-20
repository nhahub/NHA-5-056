'use strict';
const AppError = require('../utils/appError');
function createBoundCatalogUpload(maxActive = 4) {
  let active = 0;
  return (req, res, next) => {
    if (active >= maxActive) return next(new AppError('Catalog upload service busy. Please retry.', 429, {code:'UPLOAD_BUSY'}));
    active++;
    let released = false;
    const release = () => { if (!released) { released = true; active--; } };
    res.once('finish', release); res.once('close', release);
    return next();
  };
}
module.exports = { createBoundCatalogUpload, boundCatalogUpload: createBoundCatalogUpload() };
