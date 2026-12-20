'use strict';
const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const { verifyLegacyPath, parsePath } = require('../utils/legacyAccess');
const { resolvePrivateLocalFile, privateHeaders } = require('../utils/privateLocalFile');
const { handle, httpError } = require('../utils/httpError');
const router = express.Router();
router.use((req,res,next)=>{privateHeaders(res);next();});
const notFound = () => httpError(404,'Document not found or access denied.','NOT_FOUND');
router.get('/:owner/:filename', (req,res,next)=>{
  const pathname = `/uploads/${req.params.owner}/${req.params.filename}`;
  if (!parsePath(pathname)) return next(notFound());
  if (req.query.exp !== undefined || req.query.sig !== undefined) {
    if (!verifyLegacyPath(pathname,req.query.exp,req.query.sig,{secret:process.env.LEGACY_DOCUMENT_ACCESS_SECRET})) return next(notFound());
    return next();
  }
  return authenticate(req,res,()=> String(req.user._id) === req.params.owner ? next() : next(notFound()));
}, handle(async(req,res)=>{
  const file = await resolvePrivateLocalFile(req.params.owner,req.params.filename);
  res.set('Content-Type',file.mimeType);
  res.set('Content-Disposition',`inline; filename="${req.params.filename}"`);
  res.set('Content-Security-Policy',"sandbox; default-src 'none'");
  res.sendFile(file.filePath,{cacheControl:false,acceptRanges:false});
}));
module.exports = router;
