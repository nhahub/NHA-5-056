// Entry point of the Admin API (npm run dev / npm start): loads .env, checks it, connects to MongoDB,
// then starts the HTTP server. Crashes are logged with their name and message, and the process stops.

process.on('uncaughtException', (err) => {
  console.log('UNCAUGHT EXCEPTION! Shutting down...');
  console.log(err.name, err.message);
  process.exit(1);
});

const { loadEnv, serverEnvProblems } = require('./config/env');


loadEnv();

if (process.platform === "win32" && process.env.NODE_ENV === "development") {
  require("node:dns").setServers(["8.8.8.8", "8.8.4.4"]);
}
// Stop early if .env is incomplete. Print variable NAMES only, never values.
const envProblems = serverEnvProblems();
if (envProblems.length) {
  console.log(`Fix these in .env: ${envProblems.join(', ')}`);
  process.exit(1);
}

const { connectDatabase } = require('./config/database');
const app = require('./app');

const port = process.env.PORT || 5001;
let server;

connectDatabase()
  .then((name) => {
    console.log(`DB connection successful (${name})`);
    server = app.listen(port, () => {
      console.log(`App running on port ${port}...`);
    });
  })
  .catch((err) => {
    console.log('DB connection failed! Shutting down...');
    console.log(err.name, err.message);
    process.exit(1);
  });

process.on('unhandledRejection', (err) => {
  console.log('UNHANDLED REJECTION! Shutting down...');
  console.log(err.name, err.message);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
});
