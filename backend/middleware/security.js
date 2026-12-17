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
  req.user = await User.findOne({ _id: payload.sub, version: payload.version });
  if (!req.user) fail(401, "Session expired.");
  next();
}
export function errors(err, req, res, next) {
  if (err.publicStatus)
    return res
      .status(err.publicStatus)
      .json({ error: { message: err.message } });
  if (err.code === 11000 || err.name === "VersionError")
    return res
      .status(409)
      .json({
        error: {
          message: "This record already exists or changed. Reload and retry.",
        },
      });
  if (err.name === "ZodError")
    return res
      .status(400)
      .json({
        error: {
          message:
            "Check your input. " +
            err.issues[0].path.join(".") +
            " is invalid.",
        },
      });
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
  res
    .status(status)
    .json({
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
