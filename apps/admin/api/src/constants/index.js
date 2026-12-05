// All shared constants through one import:  const { ROLES, MFA, DOCUMENT_TYPES } = require('../constants');
// Each topic has its own file: roles, security (sessions, two-factor, login lock), audit, schema (the SCHEMA.md enums),
// money (SCHEMA.md section 6), messages and labels. notificationTemplates.js is read only by
// services/notificationService.js.

module.exports = {
  ...require('./roles'),
  ...require('./security'),
  ...require('./audit'),
  ...require('./schema'),
  ...require('./money'),
  ...require('./messages'),
  ...require('./labels'),
};
