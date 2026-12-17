import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { createHash } from "node:crypto";
import { randomUUID } from "node:crypto";
import { Profile } from "../models/index.js";
import { Batch, Version, Company, Application } from "../models/studio.js";
import { categories } from "../validators/profile.js";
import { z } from "zod";
import { Resume, Job, Report } from "../models/intelligence.js";
import { authenticate, fail } from "../middleware/security.js";
import {
  internal,
  documentSchema,
  structured,
  requirements,
  analysis,
} from "../services/intelligence.js";

import { reserve } from "./studio.js";
const router = Router();
const digest = (value) => createHash("sha256").update(value).digest("hex");
async function reuse(Model, key, body) {
  return Model.findOneAndUpdate(
    key,
    {
      $setOnInsert: {
        ...body,
        __v: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      timestamps: false,
      setDefaultsOnInsert: true,
    },
  );
}
router.post("/resumes/:id/import-skill", authenticate, async (req, res) => {
  if (req.get("X-Account") !== req.user.id)
    fail(401, "Check the active account.");
  req.owner = { userId: req.user.id };
  const body = z
    .strictObject({
      skill: z.string(),
      category: z.string(),
      confirm: z.literal(true),
      revision: z.number().int(),
    })
    .parse(req.body);
  const cv = await owned(Resume, req);
  const section = Object.keys(categories).find((name) =>
    categories[name].includes(body.category),
  );
  if (
    !section ||
    !cv.structured.skills.includes(body.skill) ||
    cv.__v !== body.revision
  )
    fail(400, "Review the skill and category again.");
  const profile =
    (await Profile.findOne({ owner: req.user.id })) ||
    new Profile({ owner: req.user.id });
  if (
    profile.facts.length >= 200 ||
    profile.facts.some(
      (f) => f.fields.get("Skill")?.toLowerCase() === body.skill.toLowerCase(),
    )
  )
    fail(409, "Already added or profile is full.");
  profile.facts.push({
    id: randomUUID(),
    section,
    fields: { Skill: body.skill, Category: body.category },
    source: "resume",
    confirmedAt: new Date(),
  });
  await profile.save();
  res.json({ data: { skill: body.skill } });
});
export const intelligence = router;
const id = z.string().regex(/^[0-9a-f]{24}$/);
const mb = z.coerce
  .number()
  .int()
  .min(1)
  .max(10)
  .default(5)
  .parse(process.env.MAX_FILE_MB);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: mb * 1024 * 1024, files: 1, fields: 0, parts: 2 },
}).single("file");
const throttle = rateLimit({
  windowMs: 600000,
  limit: 30,
  keyGenerator: (req) => req.user.id,
  message: {
    error: { message: "Processing limit reached. Try again in ten minutes." },
  },
});
router.use(["/resumes", "/jobs", "/ats"], authenticate, (req, res, next) => {
  if (req.get("X-Account") && req.get("X-Account") !== req.user.id)
    fail(401, "Account changed. Sign in again.");
  req.owner = { userId: req.user.id };
  next();
});
async function owned(Model, req, value = req.params.id) {
  const row = await Model.findOne({ ...req.owner, _id: id.parse(value) });
  if (!row) fail(404, "Record unavailable.");
  return row;
}
let uploads = 0;
router.post("/resumes/upload", throttle, async (req, res) => {
  if (uploads >= 3) fail(503, "Upload capacity reached. Retry shortly.");
  uploads++;
  res.once("close", () => {
    uploads--;
  });
  if (req.get("X-Store-Text") !== "yes")
    fail(400, "Consent to text storage is required.");
  if (Number(req.get("content-length")) > mb * 1048576 + 65536)
    fail(413, "File too large.");
  await new Promise((resolve, reject) =>
    upload(req, res, (e) =>
      e
        ? reject(
            Object.assign(
              Error(
                "Upload rejected. Choose one supported file within the size limit.",
              ),
              { publicStatus: 400 },
            ),
          )
        : resolve(),
    ),
  );
  const file = req.file;
  if (!file) fail(400, "Choose a file.");
  const formats = {
    pdf: ["application/pdf", "255044462d"],
    docx: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "504b0304",
    ],
    png: ["image/png", "89504e470d0a1a0a"],
    jpeg: ["image/jpeg", "ffd8ff"],
  };
  const kind = file.originalname
    .split(".")
    .pop()
    .toLowerCase()
    .replace(/^jpg$/, "jpeg");
  if (
    !Object.hasOwn(formats, kind) ||
    file.mimetype !== formats[kind][0] ||
    !file.buffer.subarray(0, 8).toString("hex").startsWith(formats[kind][1])
  )
    fail(
      415,
      "File extension, content and MIME type must match a PDF, DOCX, PNG or JPEG.",
    );
  const key = { ...req.owner, identity: digest(file.buffer) };
  const existing = await Resume.findOne(key);
  if (existing) return res.status(201).json({ data: existing });
  const parsed = await internal(
    "documents/parse?kind=" + kind,
    documentSchema,
    file.buffer,
  );
  const filename = file.originalname.replace(/[^\w .()-]/g, "_").slice(-120);
  res.status(201).json({
    data: await reuse(Resume, key, {
      ...req.owner,
      filename,
      fileType: kind,
      ...parsed,
    }),
  });
});
for (const [route, Model, fields] of [
  ["resumes", Resume, "filename fileType confirmed createdAt"],
  [
    "ats/reports",
    Report,
    "filename title company score saved createdAt resumeId jobId",
  ],
  ["jobs", Job, "title company createdAt"],
]) {
  router.get("/" + route, async (req, res) => {
    const offset = z.coerce
      .number()
      .int()
      .min(0)
      .max(100000)
      .default(0)
      .parse(req.query.offset);
    res.json({
      data: await Model.find(req.owner)
        .select(fields)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(50),
    });
  });
  router.get("/" + route + "/:id", async (req, res) =>
    res.json({ data: await owned(Model, req) }),
  );
  router.delete("/" + route + "/:id", async (req, res) => {
    const row = await owned(Model, req);
    const field =
      Model === Report ? "analysisId" : Model === Job ? "jobId" : "resumeId";
    const scope = { ...req.owner, [field]: row.id };
    const ids =
      Model === Report ? [row._id] : await Report.distinct("_id", scope);
    await Batch.deleteMany(scope);
    await Application.updateMany(
      { ...req.owner, analysisId: { $in: ids } },
      { $unset: { analysisId: 1 } },
    );
    if (Model === Job) {
      await Company.deleteMany(scope);
      await Application.updateMany(scope, { $unset: { jobId: 1 } });
    }
    await Version.updateMany(scope, { $unset: { [field]: 1, analysisId: 1 } });
    await Model.deleteOne({ ...req.owner, _id: row.id });
    if (Model !== Report)
      await Report.deleteMany({
        ...req.owner,
        [Model === Resume ? "resumeId" : "jobId"]: row.id,
      });
    res.json({ data: null });
  });
}
router.patch("/resumes/:id", throttle, async (req, res) => {
  const row = await owned(Resume, req);
  const body = z
    .strictObject({
      text: z.string().trim().min(1).max(40000),
      confirmed: z.boolean(),
      revision: z.number().int(),
    })
    .parse(req.body);
  if (row.__v !== body.revision)
    fail(409, "Resume changed. Reload and review again.");
  row.structured = await internal("documents/review", structured, {
    text: body.text,
  });
  row.text = body.text;
  row.confirmed = body.confirmed;
  await row.save();
  res.json({ data: row });
});
router.post("/jobs/analyze", throttle, async (req, res) => {
  const { text, external } = z
    .strictObject({
      text: z.string().trim().min(10).max(16000),
      external: z.boolean().default(false),
    })
    .parse(req.body);
  const key = {
    ...req.owner,
    identity: digest(JSON.stringify([text, external])),
  };
  const existing = await Job.findOne(key);
  if (existing) return res.status(201).json({ data: existing });
  if (external) await reserve(req, "gemini");
  const parsed = await internal("jobs/parse", requirements, { text, external });
  res.status(201).json({
    data: await reuse(Job, key, {
      ...req.owner,
      text,
      company: parsed.company,
      title: parsed.title,
      requirements: parsed,
    }),
  });
});
router.patch("/ats/reports/:id", async (req, res) => {
  const row = await owned(Report, req);
  row.saved = z.strictObject({ saved: z.boolean() }).parse(req.body).saved;
  res.json({ data: await row.save() });
});
router.post("/ats/analyze", throttle, async (req, res) => {
  const { resumeId, jobId } = z
    .strictObject({ resumeId: id, jobId: id })
    .parse(req.body);
  const cv = await owned(Resume, req, resumeId);
  const jd = await owned(Job, req, jobId);

  const input = { text: cv.text, jd: jd.text, metadata: cv.metadata };
  const { version } = await internal(
    "version",
    z.object({ version: z.string() }),
  );
  const hashFor = (v) =>
    createHash("sha256")
      .update(JSON.stringify([req.user.id, resumeId, jobId, input, v]))
      .digest("hex");
  const cached = await Report.findOne({ ...req.owner, hash: hashFor(version) });
  if (cached) return res.json({ data: cached });
  const data = await internal("ats/analyze", analysis, input);
  const hash = hashFor(data.algorithm + "|" + data.model);
  const row = await Report.findOneAndUpdate(
    { ...req.owner, hash },
    {
      $setOnInsert: {
        ...data,
        resumeId,
        jobId,
        filename: cv.filename,
        title: jd.title,
        company: jd.company,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (
    !(await Resume.exists({ ...req.owner, _id: resumeId, __v: cv.__v })) ||
    !(await Job.exists({ ...req.owner, _id: jobId }))
  ) {
    await Report.deleteOne({ ...req.owner, _id: row.id });
    fail(409, "Inputs changed. Review again.");
  }
  res.json({ data: row });
});
