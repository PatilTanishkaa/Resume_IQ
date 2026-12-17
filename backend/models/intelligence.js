import mongoose from "mongoose";
const { Schema, model } = mongoose;
const ref = (name) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required: true,
});
export function owned(name, collection, fields, indexes = []) {
  const schema = new Schema(
    { userId: ref("User"), ...fields },
    { timestamps: true, collection, optimisticConcurrency: true },
  );
  schema.index({ userId: 1, createdAt: -1 });
  for (const args of indexes) schema.index(...args);
  return model(name, schema);
}
const identityIndex = [
  [
    { userId: 1, identity: 1 },
    {
      unique: true,
      partialFilterExpression: { identity: { $type: "string" } },
    },
  ],
];
export const Resume = owned(
  "Resume",
  "resume_documents",
  {
    identity: String,
    filename: String,
    fileType: String,
    original: String,
    text: String,
    structured: Object,
    metadata: Object,
    confirmed: { type: Boolean, default: false },
  },
  identityIndex,
);
export const Job = owned(
  "Job",
  "job_descriptions",
  {
    text: String,
    company: String,
    title: String,
    identity: String,
    requirements: Object,
  },
  identityIndex,
);
export const Report = owned(
  "Report",
  "analysis_reports",
  {
    filename: String,
    resumeId: ref("Resume"),
    jobId: ref("Job"),
    title: String,
    company: String,
    hash: String,
    score: Number,
    components: [Object],
    skills: Object,
    evidence: Object,
    eligibility: [Object],
    formatting: [String],
    warnings: [String],
    recommendations: [String],
    passages: [Object],
    model: String,
    algorithm: String,
    mode: String,
    threshold: Number,
    saved: { type: Boolean, default: false },
  },
  [[{ userId: 1, hash: 1 }, { unique: true }], [{ userId: 1, resumeId: 1 }]],
);
