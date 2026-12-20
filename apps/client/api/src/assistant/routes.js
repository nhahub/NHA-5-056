'use strict';
// /api/assistant: the AI assistant of the client app (patients and providers). See README.md in this folder.
const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const c = require('./controller');
const files = require('./files');

const router = express.Router();

router.use(authenticate, authorizeRoles('patient', 'provider'));

router.get('/status', c.status);

router.use(c.requireEnabled);
router.get('/conversation', c.conversation);
router.delete('/conversation', c.resetConversation);
router.post('/messages', c.message);
router.post('/files', c.requireFiles, files.receive, c.uploadFile);
router.get('/files/:id', c.getFile);
router.post('/actions/:id/confirm', c.confirmAction);
router.post('/actions/:id/cancel', c.cancelAction);

module.exports = router;
