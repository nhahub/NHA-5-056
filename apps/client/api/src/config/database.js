const mongoose = require("mongoose");

// Atlas can refuse the first connection for a moment (DNS lookup, network blip, a restart right after a file change).
// Try a few times before giving up, so one hiccup does not leave the API down until someone restarts it by hand.
const ATTEMPTS = 5;
const WAIT_MS = 3000;

const connectDB = async () => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await mongoose.connect(process.env.MONGO_URI, {
        // Shared MongoDB Atlas database: BOTH servers (Client :5000 and Admin :5001) must
        // read and write the SAME database, named "tabibi_go" (docs/database/SCHEMA.md section 1).
        dbName: process.env.MONGO_DB_NAME || "tabibi_go",
        autoIndex: process.env.MONGO_AUTO_INDEX !== "false"
      });
      console.log("MongoDB Connected Successfully!");
      return;
    } catch (error) {
      if (attempt >= ATTEMPTS) {
        console.error("MongoDB Connection Failed:");
        console.error(error.message);
        process.exit(1);
      }
      console.warn(`MongoDB connection failed (${error.code || error.name}). Trying again (${attempt}/${ATTEMPTS - 1})...`);
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
    }
  }
};

module.exports = connectDB;
