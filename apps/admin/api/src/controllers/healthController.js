// GET /api/v1/health: is the API up, is the database connected, and which SCHEMA.md version this code follows.
// Public on purpose (deployment health checks); it shows no data.

const mongoose = require('mongoose');
const { SCHEMA_VERSION } = require('../constants');

exports.getHealth = (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Tabibi Go API is running',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    schemaVersion: SCHEMA_VERSION, // the version of docs/database/SCHEMA.md this code follows
  });
};
