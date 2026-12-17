import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/index.js";
import { env } from "../config/env.js";
import {
  authenticate,
  cookie,
  cookieName,
  fail,
} from "../middleware/security.js";
export const auth = Router();
const limit = rateLimit({
  windowMs: 900000,
  limit: 20,
  message: {
    error: { message: "Too many attempts. Try again in 15 minutes." },
  },
});
const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z
    .string()
    .min(10)
    .regex(/[a-zA-Z]/)
    .regex(/[0-9]/)
    .refine((s) => Buffer.byteLength(s) <= 72),
});
const view = ({ id, name, email }) => ({ id, name, email });
function session(user, res, status) {
  const token = jwt.sign({ version: user.version }, env.JWT_SECRET, {
    subject: user.id,
    issuer: "resumeiq",
    expiresIn: "8h",
  });
  res
    .cookie(cookieName, token, { ...cookie, maxAge: 28800000 })
    .status(status)
    .json({ data: view(user) });
}
auth.post("/register", limit, async (req, res) => {
  const { name, email, password } = credentials
    .extend({ name: z.string().trim().min(1).max(90) })
    .parse(req.body);
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
  });
  session(user, res, 201);
});
auth.post("/login", limit, async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    fail(401, "Incorrect email or password.");
  session(user, res, 200);
});
auth.get("/me", authenticate, (req, res) => res.json({ data: view(req.user) }));
auth.post("/logout", authenticate, async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $inc: { version: 1 } });
  res.clearCookie(cookieName, cookie).json({ data: null });
});
