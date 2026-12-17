import { Router } from "express";
import { isDeepStrictEqual } from "node:util";
import { Profile } from "../models/index.js";
import { authenticate, fail } from "../middleware/security.js";
import {
  input,
  revision,
  sections,
  single,
  categories,
  completion,
} from "../validators/profile.js";
export const profile = Router();
const version = (p) => (p ? p.id + "-" + p.__v : null);
function send(res, p) {
  const facts = p?.toObject({ flattenMaps: true }).facts || [];
  res.json({
    data: {
      sections,
      categories,
      single,
      facts,
      revision: version(p),
      completion: completion(facts),
    },
  });
}
profile.use(authenticate, async (req, res, next) => {
  if (req.get("X-Account") && req.get("X-Account") !== req.user.id)
    fail(401, "Account changed. Please sign in again.");
  req.profile = await Profile.findOne({ owner: req.user.id });
  next();
});
profile.get("/", (req, res) => send(res, req.profile));
function check(p, body) {
  if (version(p) !== body.revision)
    fail(409, "Profile changed. Reload before editing.");
}
profile.put("/", async (req, res) => {
  const body = input.parse(req.body);
  check(req.profile, body);
  const p = req.profile || new Profile({ owner: req.user.id });
  const old = new Map(
    p.toObject({ flattenMaps: true }).facts.map((f) => [f.id, f]),
  );
  p.facts = body.facts.map(({ id, section, fields, confirmed }) => {
    const prev = old.get(id);
    if (prev && prev.section !== section) fail(400, "Cannot change fact type.");
    const normalized =
      prev &&
      input.safeParse({
        revision: null,
        facts: [{ id, section, fields: prev.fields, confirmed: false }],
      });
    const unchanged =
      normalized?.success &&
      isDeepStrictEqual(fields, normalized.data.facts[0].fields);
    return {
      id,
      section,
      fields,
      createdAt: prev?.createdAt,
      source: unchanged ? prev.source : "manual",
      confirmedAt: confirmed
        ? (unchanged && prev.confirmedAt) || new Date()
        : null,
    };
  });
  await p.save();
  send(res, p);
});
profile.delete("/", async (req, res) => {
  check(req.profile, revision.parse(req.body));
  const p = req.profile;
  if (
    p &&
    !(await Profile.findOneAndDelete({
      _id: p.id,
      owner: req.user.id,
      __v: p.__v,
    }))
  )
    fail(409, "Reload before deleting.");
  send(res, null);
});
