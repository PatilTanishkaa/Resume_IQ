import mongoose from "mongoose";
import { env } from "./config/env.js";
import { User, Profile } from "./models/index.js";
import { app } from "./app.js";
import { Resume, Job, Report } from "./models/intelligence.js";
import {
  Batch,
  Version,
  Company,
  Application,
  Usage,
} from "./models/studio.js";
try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  await Promise.all(
    [
      User,
      Profile,
      Resume,
      Job,
      Report,
      Batch,
      Version,
      Company,
      Application,
      Usage,
    ].map((model) => model.init()),
  );
  app.listen(env.PORT, () =>
    console.log("ResumeIQ API listening on port", env.PORT),
  );
} catch {
  console.error("Database startup failed. Check URI, access and indexes.");
  process.exit(1);
}
