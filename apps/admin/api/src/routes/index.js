// Every endpoint of the API under /api/v1 (app.js mounts this router). A new feature adds ONE line here.

const express = require('express');
const healthController = require('../controllers/healthController');
const authRoutes = require('./authRoutes');
const staffRoutes = require('./staffRoutes');
const auditRoutes = require('./auditRoutes');
const providerApplicationRoutes = require('./providerApplicationRoutes');
const professionRoutes = require('./professionRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const patientVerificationRoutes = require('./patientVerificationRoutes');
const patientRoutes = require('./patientRoutes');
const serviceCategoryRoutes = require('./serviceCategoryRoutes');
const serviceCatalogRoutes = require('./serviceCatalogRoutes');
const serviceApplicationRoutes = require('./serviceApplicationRoutes');
const patientRequestRoutes = require('./patientRequestRoutes');
const serviceCardRoutes = require('./serviceCardRoutes');
const onlineExamRoutes = require('./onlineExamRoutes');
const notificationRoutes = require('./notificationRoutes');
const balanceRoutes = require('./balanceRoutes');
const commissionRoutes = require('./commissionRoutes');
const bookingRoutes = require('./bookingRoutes');
const reportRoutes = require('./reportRoutes');

const router = express.Router();

router.get('/health', healthController.getHealth);
router.use('/auth', authRoutes);
router.use('/staff', staffRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/provider-applications', providerApplicationRoutes);
router.use('/interview-workspace', require('./interviewWorkspaceRoutes'));
router.use('/professions', professionRoutes); // provider types (v3)
router.use('/dashboard', dashboardRoutes);
router.use('/notifications', notificationRoutes);
router.use('/patient-verifications', patientVerificationRoutes);
router.use('/patients', patientRoutes);
router.use('/service-categories', serviceCategoryRoutes);
router.use('/service-catalog', serviceCatalogRoutes);
router.use('/catalog-media', require('./catalogMediaRoutes'));
router.use('/service-applications', serviceApplicationRoutes);
router.use('/service-accesses', serviceApplicationRoutes); // the v2 name of the same resource
router.use('/online-exams', onlineExamRoutes);
router.use('/patient-requests', patientRequestRoutes);
router.use('/service-cards', serviceCardRoutes); // v2 provider cards: history only
router.use('/balance', balanceRoutes);
router.use('/simulation-finance', require('./simulationFinanceRoutes'));
router.use('/commission', commissionRoutes);
router.use('/bookings', bookingRoutes);
router.use('/reports', reportRoutes);
router.use('/feedback', require('./feedbackRoutes'));

router.use('/community', require('../community/routes'));

module.exports = router;
