// The Express application: security headers, CORS, rate limit and JSON body for every request, then every
// endpoint under /api/v1 (routes/index.js), then 404 and the global error handler. server.js starts it.

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
require('./models'); // registers every model before any route uses populate()
const { allowedOrigins } = require('./config/cors');
const routes = require('./routes');
const notFound = require('./middlewares/notFound');
const globalErrorHandler = require('./middlewares/errorHandler');
const { globalLimiter } = require('./middlewares/rateLimiters');

const app = express();

// Behind a proxy (Render, Railway, nginx) set TRUST_PROXY=1 in .env so req.ip is the real client IP.
// Without it every visitor shares the proxy's IP and the rate limits would hit everyone together.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

app.use(helmet()); // safe default security headers
// Only the frontends listed in CORS_ORIGINS may call the API from a browser (Postman is not affected).
// credentials: true lets the browser send and receive the refresh cookie (the frontend uses credentials: 'include').
app.use(cors({ origin: allowedOrigins(), credentials: true }));
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

require('./config/operationalHealth').mountApiHealth(app, require('mongoose').connection);

app.use('/api', globalLimiter);
app.use(express.json({ limit: '10kb' }));

app.use('/api/v1', routes);

app.all('*', notFound);

app.use(globalErrorHandler);

module.exports = app;
