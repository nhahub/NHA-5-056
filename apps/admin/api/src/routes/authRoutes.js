// Routes for logging in and managing your own login: /api/v1/auth
// login, refresh and the two-factor steps (mfa/verify, mfa/enroll/*) are public. Everything else needs an access token.
// Order on each route: rate limit -> login (protect) -> password again (reauthenticate) -> input check -> controller.

const express = require('express');
const authController = require('../controllers/authController');
const mfaController = require('../controllers/mfaController');
const { protect } = require('../middlewares/authenticate');
const { reauthenticate } = require('../middlewares/authorize');
const checkOrigin = require('../middlewares/checkOrigin');
const { loginLimiter, mfaLimiter, reauthLimiter } = require('../middlewares/rateLimiters');
const authValidator = require('../validators/authValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);

router.post('/login', loginLimiter, authValidator.login, authController.login);
router.post('/mfa/verify', mfaLimiter, mfaController.verify); // second step: mfaToken from login + the code
// owner / super-admin without two-factor: set it up before the first session (mfaToken from login)
router.post('/mfa/enroll/start', mfaLimiter, mfaController.enrollStart);
router.post('/mfa/enroll/confirm', mfaLimiter, mfaController.enrollConfirm);
router.post('/refresh', checkOrigin, authController.refresh);

// everything below needs a valid access token
router.use(protect);
router.get('/me', authController.getMe);
router.patch('/change-password', reauthLimiter, reauthenticate, authValidator.changePassword, authController.changeMyPassword);
router.post('/logout', authController.logout);
router.post('/logout-all', authController.logoutAll);
router.get('/sessions', authController.getMySessions);
router.delete('/sessions/:id', authController.revokeSession);

// Two-factor for your own account. Starting, turning off and new recovery codes ask for the password again.
router.post('/mfa/setup', reauthLimiter, reauthenticate, mfaController.setup);
router.post('/mfa/enable', mfaLimiter, mfaController.enable);
router.post('/mfa/disable', reauthLimiter, reauthenticate, mfaController.disable);
router.post('/mfa/recovery-codes', reauthLimiter, reauthenticate, mfaController.regenerateRecoveryCodes);

module.exports = router;
