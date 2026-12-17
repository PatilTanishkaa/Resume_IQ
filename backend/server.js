import mongoose from "mongoose";
import { env } from "./config/env.js";
import { User, Profile } from "./models/index.js";
import { app } from "./app.js";
try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([User.init(), Profile.init()]);
  app.listen(env.PORT, () =>
    console.log("ResumeIQ API listening on port", env.PORT),
  );
} catch {
  console.error("Database startup failed. Check URI, access and indexes.");
  process.exit(1);
}
