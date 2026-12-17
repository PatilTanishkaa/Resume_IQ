import { owned } from "./intelligence.js";
import { Schema } from "mongoose";
const id = Schema.Types.ObjectId;
export const Batch = owned(
  "SuggestionBatch",
  "resume_suggestions",
  {
    analysisId: id,
    resumeId: id,
    jobId: id,
    revision: String,
    rows: [Object],
    source: String,
    mode: String,
    warning: String,
    tokens: Number,
  },
  [[{ userId: 1, analysisId: 1 }, { unique: true }]],
);
export const Version = owned(
  "Version",
  "resume_versions",
  {
    parentId: id,
    analysisId: id,
    resumeId: id,
    jobId: id,
    title: String,
    company: String,
    role: String,
    blocks: [Object],
    approved: [Object],
    before: Object,
    after: Object,
    template: String,
    size: Number,
    margin: Number,
    draft: Boolean,
  },
  [[{ userId: 1, jobId: 1 }]],
);
export const Company = owned("Company", "company_reports", {
  jobId: id,
  company: String,
  title: String,
  requirements: Object,
  sources: [Object],
  notice: String,
  saved: Boolean,
});
export const Application = owned(
  "Application",
  "applications",
  {
    company: String,
    title: String,
    jobId: id,
    analysisId: id,
    versionId: id,
    url: String,
    date: String,
    status: String,
    notes: String,
  },
  [[{ userId: 1, status: 1 }]],
);
export const Usage = owned(
  "Usage",
  "usage_records",
  { day: String, kind: String, count: Number, tokens: Number },
  [[{ userId: 1, kind: 1, day: 1 }, { unique: true }]],
);
