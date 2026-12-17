import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { env, secure } from "../config/env.js";
export const fail = (status, message) => {
  throw Object.assign(Error(message), { publicStatus: status });
};
export const cookieName = secure ? "__Host-resumeiq" : "resumeiq";
export const cookie = {
  httpOnly: true,
  path: "/",
  secure,
  sameSite: env.CROSS_SITE ? "none" : "lax",
};
export function csrf(req, res, next) {
  res.set("Cache-Control", "no-store");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    (req.get("origin") !== env.FRONTEND_ORIGIN || req.get("x-resumeiq") !== "1")
  )
    fail(403, "Request origin rejected.");
  next();
}
// Single API instance. Do not start deletion while another mutation can still commit.
const active = new Map();
const deleting = new Set();
export async function authenticate(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies[cookieName], env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "resumeiq",
    });
  } catch {
    fail(401, "Sign in to continue.");
  }
  const key = payload.sub;
  if (deleting.has(key)) fail(409, "Account deletion in progress.");
  if (!["GET", "HEAD"].includes(req.method)) {
    const erase = req.method === "DELETE" && req.baseUrl === "/api/auth";
    if (erase && active.has(key))
      fail(409, "Finish active requests and retry.");
    if (erase) deleting.add(key);
    active.set(key, (active.get(key) || 0) + 1);
    const release = () => {
      if (erase) deleting.delete(key);
      const count = active.get(key) - 1;
      if (count) active.set(key, count);
      else active.delete(key);
    };
    res.once("close", () => {
      if (res.writableFinished) release();
      else setTimeout(release, 180000).unref();
    });
  }
  req.user = await User.findOne({ _id: key, version: payload.version });
  if (!req.user) fail(401, "Session expired.");
  if (req.get("X-Account") && req.get("X-Account") !== key)
    fail(401, "Account changed. Sign in again.");
  next();
}
export function errors(err, req, res, next) {
  if (err.publicStatus)
    return res
      .status(err.publicStatus)
      .json({ error: { message: err.message } });
  if (err.code === 11000 || err.name === "VersionError")
    return res.status(409).json({
      error: {
        message: "This record already exists or changed. Reload and retry.",
      },
    });
  if (err.name === "ZodError")
    return res.status(400).json({
      error: {
        message:
          "Check your input. " + err.issues[0].path.join(".") + " is invalid.",
      },
    });
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
  res.status(status).json({
    error: {
      message:
        status === 413
          ? "Request too large."
          : status === 400
            ? "Invalid request."
            : "Unable to complete request.",
    },
  });
}
