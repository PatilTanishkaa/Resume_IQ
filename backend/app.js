import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import { auth } from "./routes/auth.js";
import { profile } from "./routes/profile.js";
import { csrf, errors, fail } from "./middleware/security.js";
import { aiReady } from "./services/ai.js";
import { intelligence } from "./routes/intelligence.js";
import { studio } from "./routes/studio.js";
export const app = express();
app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.use(helmet());
app.get("/readyz", (req, res) =>
  res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503),
);
app.use(
  cors({ origin: env.FRONTEND_ORIGIN, credentials: true }),
  csrf,
  rateLimit({
    windowMs: 60000,
    limit: 120,
    message: { error: { message: "Please slow down." } },
  }),
  cookieParser(),
  express.json({ limit: "256kb" }),
);
app.get("/api/health", async (req, res) => {
  const database = mongoose.connection.readyState === 1;
  res
    .status(database ? 200 : 503)
    .json({ data: { database, ai: await aiReady() } });
});
app.use("/api/auth", auth);
app.use("/api/profile", profile);
app.use("/api", studio);
app.use("/api", intelligence);
app.use(() => fail(404, "Route not found."));
app.use(errors);
