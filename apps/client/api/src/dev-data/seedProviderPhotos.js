/**
 * Development Seed Script: Provider Profile Photos
 * 
 * This script adds professional placeholder/sample profile photos to existing providers
 * in the database so the ProviderCard UI can be tested with actual image URLs.
 * 
 * Uses placeholder service: https://api.dicebear.com/7.x/avataaars/svg?seed={name}
 * Or: https://i.pravatar.cc/150?img={id} (placeholder avatars)
 * Or real URLs to stock provider images
 * 
 * Run with: node seedProviderPhotos.js
 */

const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });
const ProviderProfile = require("../models/ProviderProfile");

// Sample provider profile image URLs from reputable sources
// Using DiceBear API for consistent, professional placeholder avatars
const getSamplePhotoUrl = (index) => {
  const seeds = [
    "Dr-Ahmed-Hassan",
    "Dr-Fatima-Mohamed",
    "Dr-Omar-Ibrahim",
    "Dr-Layla-Karim",
    "Dr-Hassan-Ali",
    "Dr-Noor-Hamad",
    "Dr-Khaled-Rashid",
    "Dr-Hana-Salem",
    "Dr-Mustafa-Jamal",
    "Dr-Zara-Hossain"
  ];
  
  const seed = seeds[index % seeds.length];
  
  // Use DiceBear Avataaars API for professional-looking avatars
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}&scale=80&backgroundColor=random`;
};

const seedProviderPhotos = async () => {
  try {
    // Connect to database
    console.log("Connecting to MongoDB...");
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error("MONGO_URI or MONGODB_URI environment variable is not set");
    }
    
    await mongoose.connect(mongoUri);
    console.log("✓ Connected to MongoDB");

    // IMPORTANT: only fill in MISSING photos. Never overwrite an existing photoUrl —
    // that would destroy real uploaded photos. Pass --force to overwrite deliberately.
    const force = process.argv.includes("--force");
    const all = await ProviderProfile.find().select("fullName photoUrl").limit(20);
    const providers = force ? all : all.filter((p) => !p.photoUrl);

    if (providers.length === 0) {
      console.log(force
        ? "No providers found in the database."
        : "All providers already have photos. Nothing to do (use --force to overwrite).");
      await mongoose.disconnect();
      process.exit(0);
    }

    console.log(`\nFound ${providers.length} provider(s) ${force ? "to refresh" : "without photos"}. Setting sample photos...`);

    // Update each provider with a sample photo URL
    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      const photoUrl = getSamplePhotoUrl(i);

      await ProviderProfile.findByIdAndUpdate(
        provider._id,
        { photoUrl },
        { returnDocument: "after" }
      );

      console.log(`  [${i + 1}/${providers.length}] ✓ ${provider.fullName || "Unknown"}`);
      console.log(`    Photo: ${photoUrl.substring(0, 80)}...`);
    }

    console.log(`\n✓ Successfully set photos on ${providers.length} provider(s)!`);
    console.log("\nProviders can now be viewed in the ProviderCard with their sample avatars.");
    console.log("To replace with real photos, providers can upload their profile pictures via the API.");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding provider photos:", error);
    process.exit(1);
  }
};

// Run if this is the main module
if (require.main === module) {
  seedProviderPhotos();
}

module.exports = seedProviderPhotos;
