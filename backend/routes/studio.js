import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { authenticate, fail } from "../middleware/security.js";
import { Profile } from "../models/index.js";
import { Job, Report, Resume } from "../models/intelligence.js";
import {
  Batch,
  Version,
  Company,
  Application,
  Usage,
} from "../models/studio.js";
import { internal, analysis } from "../services/intelligence.js";
export const studio = Router();
const str = z.string(),
  id = str.regex(/^[a-f0-9]{24}$/),
  title = str.trim().min(1).max(180),
  bool = z.boolean();
const daily = z.coerce
  .number()
  .int()
  .min(0)
  .default(10)
  .parse(process.env.AI_DAILY_LIMIT);
const layout = {
  template: z
    .enum(["Classic Professional", "Modern Minimal"])
    .default("Classic Professional"),
  size: z.number().int().min(9).max(13).default(11),
  margin: z.number().int().min(12).max(28).default(18),
};
const link = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .refine((v) => {
    if (!URL.canParse(v)) return false;
    const u = new URL(v);
    return (
      !u.username && !u.password && /^[\w.-]+\.[a-z]{2,}$/i.test(u.hostname)
    );
  });
const send = (res, data) => res.json({ data });
studio.use(
  ["/tailor", "/resumes/versions", "/companies", "/applications"],
  authenticate,
  (req, res, next) => {
    if (req.get("X-Account") && req.get("X-Account") !== req.user.id)
      fail(401, "Account changed.");
    req.scope = { userId: req.user.id };
    next();
  },
  rateLimit({
    windowMs: 60000,
    limit: 50,
    keyGenerator: (req) => req.user.id,
    message: { error: { message: "Please retry in one minute." } },
  }),
);
async function read(req, model, value = req.params.id) {
  const row = await model.findOne({ ...req.scope, _id: id.parse(value) });
  if (!row) fail(404, "Record unavailable.");
  return row;
}
export async function reserve(req, kind) {
  const key = {
    userId: req.user.id,
    kind,
    day: new Date().toISOString().slice(0, 10),
  };
  await Usage.updateOne(
    key,
    { $setOnInsert: { count: 0, tokens: 0 } },
    { upsert: true },
  );
  const row = await Usage.findOneAndUpdate(
    { ...key, count: { $lt: daily } },
    { $inc: { count: 1 } },
  );
  if (!row) fail(429, "Daily provider limit reached. Use local processing.");
  return row;
}
async function facts(req) {
  const p = await Profile.findOne({ owner: req.user.id }).lean();
  return (p?.facts || [])
    .filter((f) => f.confirmedAt)
    .map((f) => ({
      id: f.id,
      userId: req.user.id,
      section: f.section,
      fields: Object.fromEntries(
        Object.entries(f.fields).map(([k, v]) => [
          k,
          Array.isArray(v) ? v.join(", ") : v,
        ]),
      ),
      source: f.source,
      confirmed: true,
    }));
}
function revision(cv, pool) {
  return createHash("sha256")
    .update(JSON.stringify([cv.text, pool]))
    .digest("hex");
}
const rowSchema = z.object({
  factId: z.uuid(),
  section: str,
  options: z.tuple([str, str]),
  keywords: str.array(),
  requirements: str.array(),
  reason: str,
  rank: z.number(),
  variant: z.number().int().min(0).max(1).optional(),
});
const generation = z.object({
  rows: rowSchema.array().max(12),
  source: str,
  mode: str,
  warning: str,
  tokens: z.number(),
});
async function context(req, analysisId) {
  const report = await read(req, Report, analysisId);
  const job = await read(req, Job, report.jobId.toString()),
    cv = await read(req, Resume, report.resumeId.toString());

  const pool = await facts(req);
  return { report, job, cv, pool, stamp: revision(cv, pool) };
}
studio.get("/tailor/suggestions/:id", async (req, res) => {
  const analysisId = id.parse(req.params.id);
  await read(req, Report, analysisId);
  send(res, await Batch.findOne({ ...req.scope, analysisId }));
});
studio.post("/tailor/suggestions", async (req, res) => {
  const { analysisId, external, section, replace } = z
    .strictObject({
      analysisId: id,
      external: bool.default(false),
      section: str.max(60).default(""),
      replace: bool.default(false),
    })
    .parse(req.body);
  const { job, cv, pool, stamp } = await context(req, analysisId);
  const key = { ...req.scope, analysisId };
  const old = await Batch.findOne(key);
  if (old && !replace && old.revision !== stamp)
    fail(409, "Sources changed. Regenerate suggestions.");
  if (old && !replace) return send(res, old);
  if (!pool.length)
    fail(409, "Confirm at least one Master Career Profile entry first.");
  const usage = external ? await reserve(req, "gemini") : null;
  const data = await internal("tailor/suggestions", generation, {
    ...req.scope,
    facts: pool,
    jd: job.text,
    section,
    external,
  });
  if (usage)
    await Usage.updateOne(
      { _id: usage.id, ...req.scope },
      { $inc: { tokens: data.tokens } },
    );
  if (!data.rows.length) fail(422, "No confirmed facts for this section.");
  data.rows = data.rows.map((r) => {
    const f = pool.find((f) => f.id === r.factId && f.section === r.section);
    if (!f) fail(502, "Unrecognized evidence.");
    const original =
      cv.structured.sections[heading(r.section) || "Other"]?.join("\n") || "";
    const proposed = r.options[r.variant ?? 0];
    return {
      ...r,
      id: randomUUID(),
      original,
      proposed,
      initial: proposed,
      evidence: f.fields,
      source: f.source,
      status: "pending",
      valid: true,
    };
  });
  const update = { ...data, revision: stamp, jobId: job.id, resumeId: cv.id };
  if (old) {
    old.set(update);
    return send(res, await old.save());
  }
  send(res, await Batch.create({ ...key, ...update }));
});
studio.patch("/tailor/suggestions/:id", async (req, res) => {
  const batch = await read(req, Batch);
  const { suggestionId, action, text } = z
    .strictObject({
      suggestionId: z.uuid(),
      action: z.enum(["accept", "reject", "reset", "edit"]),
      text: str.trim().min(1).max(40000).optional(),
    })
    .parse(req.body);
  const row = batch.rows.find((s) => s.id === suggestionId);
  if (!row) fail(404, "Unknown suggestion.");
  if (action === "reset") {
    row.status = "pending";
    row.proposed = row.initial;
    row.valid = true;
  }
  if (action === "reject") row.status = "rejected";
  if (action === "edit" || action === "accept") {
    const { pool, stamp } = await context(req, batch.analysisId.toString());
    if (stamp !== batch.revision)
      fail(409, "Profile or resume changed. Regenerate suggestions.");
    if (action === "edit") {
      row.proposed = str.min(1).parse(text);
      row.status = "edited";
    }
    row.valid = (
      await internal("tailor/validate", z.object({ valid: bool }), {
        ...req.scope,
        fact: pool.find((f) => f.id === row.factId),
        proposed: row.proposed,
      })
    ).valid;
    if (action === "accept") {
      if (!row.valid)
        fail(
          422,
          "Unsupported wording. Update and confirm the profile fact first.",
        );
      row.status = "approved";
    }
  }
  batch.markModified("rows");
  send(res, await batch.save());
});
const heading = (s) =>
  ({
    "Personal information": "",
    "Career preferences": "Summary",
    "Leadership positions": "Leadership",
  })[s] ?? s;
function group(entries) {
  const map = new Map();
  for (const { section, text } of entries) {
    const h = heading(section);
    if (!map.has(h)) map.set(h, []);
    if (!map.get(h).includes(text)) map.get(h).push(text);
  }
  return [...map]
    .map(([heading, entries]) => ({ heading, entries }))
    .sort((a, b) => Number(!!a.heading) - Number(!!b.heading));
}
const flatten = (blocks) =>
  blocks
    .flatMap((b) => [b.heading, ...b.entries])
    .filter(Boolean)
    .join("\n");
const versionBody = z.strictObject({ title, ...layout });
studio.post("/tailor/apply", async (req, res) => {
  const { analysisId, approved, retain, replacements, ...settings } =
    versionBody
      .extend({
        analysisId: id,
        retain: bool.default(true),
        replacements: z
          .record(z.uuid(), z.number().int().nonnegative())
          .default({}),
        approved: z.array(z.uuid()).min(1).max(12),
      })
      .parse(req.body);
  const { job, cv, stamp } = await context(req, analysisId);
  const batch = await Batch.findOne({ ...req.scope, analysisId });
  if (batch?.revision !== stamp)
    fail(409, "Sources changed. Regenerate suggestions.");
  const selected = approved.map((key) =>
    batch.rows.find(
      (s) =>
        s.id === key &&
        s.status === "approved" &&
        s.valid &&
        s.options.includes(s.proposed),
    ),
  );
  if (selected.some((s) => !s) || new Set(approved).size !== approved.length)
    fail(409, "Review approved suggestions again.");
  const additions = selected.map((s) => ({
    section: s.section,
    text: s.proposed,
  }));
  const replaced = new Set();
  for (const [key, index] of Object.entries(replacements)) {
    const row = selected.find((s) => s.id === key);
    if (!retain || !row) fail(409, "Review your replacement choices.");
    const name = heading(row.section) || "Other";
    const lines = cv.structured.sections[name];
    const reference = JSON.stringify([name, index]);
    if (
      !lines?.[index] ||
      lines.join("\n") !== row.original ||
      replaced.has(reference)
    )
      fail(409, "Select a different source entry for each change.");
    replaced.add(reference);
  }
  const retained = retain
    ? Object.entries(cv.structured.sections).flatMap(([section, lines]) =>
        lines
          .filter((_, i) => !replaced.has(JSON.stringify([section, i])))
          .map((text) => ({
            section: section === "Other" ? "Personal information" : section,
            text,
          })),
      )
    : [];
  const blocks = group([...additions, ...retained]);
  const text = flatten(blocks);
  const score = (body) =>
    internal("ats/analyze", analysis, {
      text: body,
      jd: job.text,
      metadata: cv.metadata,
    });
  const before = await score(cv.text);
  const after = await score(text);
  if (before.model !== after.model || before.algorithm !== after.algorithm)
    fail(503, "Scoring mode changed. Retry comparison.");
  const base = {
    ...req.scope,
    analysisId,
    jobId: job.id,
    resumeId: cv.id,
    company: job.company,
    role: job.title,
    ...settings,
    draft: false,
  };
  const original = await Version.create({
    ...base,
    title: "Source · " + cv.filename,
    blocks: [{ heading: "", entries: cv.text.split("\n").filter(Boolean) }],
    before,
  });
  send(
    res,
    await Version.create({
      ...base,
      parentId: original.id,
      blocks,
      approved: selected.map((row) => ({
        ...row,
        replacedIndex: replacements[row.id],
      })),
      before,
      after,
    }),
  );
});
const versions = "/resumes/versions";
const block = z.strictObject({
  heading: str.max(80),
  entries: z.array(str.min(1).max(40000)).min(1).max(800),
});
studio.post(versions, async (req, res) => {
  const { parentId, jobId, blocks, draft, ...settings } = versionBody
    .extend({
      parentId: id.optional(),
      jobId: id.optional(),
      draft: bool,
      blocks: block.array().min(1).max(200),
    })
    .parse(req.body);
  const parent = parentId ? await read(req, Version, parentId) : null;
  const jd = jobId ? await read(req, Job, jobId) : null;
  const pool = await facts(req);
  const allowed = new Set(
    [
      ...(parent?.blocks || []),
      ...group(
        pool.map((f) => ({
          section: f.section,
          text: Object.values(f.fields).join(" | "),
        })),
      ),
    ].flatMap((b) => b.entries.map((e) => JSON.stringify([b.heading, e]))),
  );
  if (
    flatten(blocks).length > 40000 ||
    blocks.some((b) =>
      b.entries.some((e) => !allowed.has(JSON.stringify([b.heading, e]))),
    )
  )
    fail(
      422,
      "Only confirmed profile entries or unchanged source entries can be saved. Update your profile first.",
    );
  const same =
    parent &&
    JSON.stringify(parent.blocks) === JSON.stringify(blocks) &&
    String(parent.jobId || "") === (jobId || "");
  send(
    res,
    await Version.create({
      ...req.scope,
      ...settings,
      blocks,
      parentId,
      jobId,
      company: jd?.company,
      role: jd?.title,
      draft,
      ...(same && {
        analysisId: parent.analysisId,
        resumeId: parent.resumeId,
        approved: parent.approved,
        before: parent.before,
        after: parent.after,
      }),
    }),
  );
});
studio.patch(versions + "/:id", async (req, res) => {
  const version = await read(req, Version);
  version.title = z.strictObject({ title }).parse(req.body).title;
  send(res, await version.save());
});
studio.get(versions + "/:id/export", async (req, res) => {
  const v = await read(req, Version);
  if (v.draft) fail(409, "Save a final version before exporting.");
  const format = z.enum(["pdf", "docx"]).parse(req.query.format || "pdf");
  const data = await internal(
    "versions/export",
    z.object({ file: z.base64() }),
    {
      format,
      blocks: v.blocks,
      template: v.template,
      size: v.size,
      margin: v.margin,
    },
  );
  res
    .attachment("ResumeIQ-" + v.id + "." + format)
    .send(Buffer.from(data.file, "base64"));
});
const source = z.object({
  title: str,
  url: link,
  topic: str,
  retrieved: str,
  status: str,
  support: str,
});
studio.post("/companies/research", async (req, res) => {
  const { jobId, company, external } = z
    .strictObject({
      jobId: id,
      company: title.min(2),
      confirmed: z.literal(true),
      external: bool.default(false),
    })
    .parse(req.body);
  const job = await read(req, Job, jobId);
  if (external) await reserve(req, "search");
  const fields = { ...job.requirements.fields };
  for (const line of job.text.split(/\r?\n/)) {
    const match = line.match(
      /^\s*(website|industry|about us|overview|products|services|headquarters|company size|careers page|hiring process|professional presence|stipend|compensation|salary|ctc)\s*:\s*(.+)$/i,
    );
    if (!match) continue;
    const key = /^(stipend|salary|compensation|ctc)$/i.test(match[1])
      ? "salary"
      : match[1].toLowerCase();
    fields[key] = [...new Set([...(fields[key] || []), line])];
  }
  const result = await internal(
    "companies/research",
    z.object({ notice: str, sources: source.array().max(6) }),
    { company, title: job.title.slice(0, 180), external },
  );
  send(
    res,
    await Company.create({
      ...req.scope,
      jobId,
      company,
      title: job.title,
      requirements: { ...job.requirements, fields },
      ...result,
      saved: false,
    }),
  );
});
studio.patch("/companies/reports/:id", async (req, res) => {
  const row = await read(req, Company);
  row.saved = z.strictObject({ saved: bool }).parse(req.body).saved;
  send(res, await row.save());
});
const form = z.strictObject({
  company: title,
  title,
  status: z.enum([
    "Interested",
    "Preparing",
    "Applied",
    "Assessment",
    "Interview",
    "Offer",
    "Rejected",
    "Withdrawn",
  ]),
  notes: str.max(4000).default(""),
  url: z.union([link, z.literal("")]).default(""),
  date: z.union([z.iso.date(), z.literal("")]).default(""),
  jobId: id.nullish(),
  versionId: id.nullish(),
  analysisId: id.nullish(),
});
async function track(req, res) {
  const body = form.parse(req.body);
  const job = body.jobId && (await read(req, Job, body.jobId));
  const v = body.versionId && (await read(req, Version, body.versionId));
  const r = body.analysisId && (await read(req, Report, body.analysisId));
  if (
    new Set(
      [job?.id, v?.jobId?.toString(), r?.jobId?.toString()].filter(Boolean),
    ).size > 1
  )
    fail(400, "Choose records for the same job.");
  const row = req.params.id
    ? await read(req, Application)
    : new Application(req.scope);
  row.set(body);
  send(res, await row.save());
}
studio.post("/applications", track);
studio.patch("/applications/:id", track);
for (const [path, Model] of [
  [versions, Version],
  ["/companies/reports", Company],
  ["/applications", Application],
]) {
  studio.get(path, async (req, res) =>
    send(res, await Model.find(req.scope).sort({ createdAt: -1 }).limit(200)),
  );
  studio.get(path + "/:id", async (req, res) =>
    send(res, await read(req, Model)),
  );
  studio.delete(path + "/:id", async (req, res) => {
    const row = await read(req, Model);
    if (Model === Version) {
      await Application.updateMany(
        { ...req.scope, versionId: row.id },
        { $unset: { versionId: 1 } },
      );
      await Version.updateMany(
        { ...req.scope, parentId: row.id },
        { $unset: { parentId: 1 } },
      );
    }
    await row.deleteOne();
    send(res, null);
  });
}
