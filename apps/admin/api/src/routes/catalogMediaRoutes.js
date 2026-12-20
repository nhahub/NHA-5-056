'use strict';
const express = require('express');
const { catalogMediaLimiter, catalogDailyLimiter } = require('../middlewares/rateLimiters');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo } = require('../middlewares/authorize');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const { MAX_BYTES, uploadCatalogImage } = require('../services/catalogMediaService');
const router = express.Router();
router.post('/', protect, requirePermission('services'), restrictTo('owner','super-admin'),
  require("../middlewares/catalogUploadProtection").boundCatalogUpload, catalogMediaLimiter, catalogDailyLimiter,
  express.raw({type:['image/jpeg','image/png','image/webp'],limit:MAX_BYTES,inflate:false}),
  catchAsync(async(req,res)=>{
    if (!Buffer.isBuffer(req.body)) throw new AppError('Send a JPEG, PNG or WebP image.',415);
    res.status(201).json({status:'success',data:await uploadCatalogImage(req.body)});
  }));
module.exports = router;
