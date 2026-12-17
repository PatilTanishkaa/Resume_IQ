import { z } from "zod";
import { env } from "../config/env.js";
import { fail } from "../middleware/security.js";
const str = z.string(),
  strings = str.array(),
  num = z.number(),
  fields = z.record(str, strings);
export const structured = z.object({
  sections: fields,
  skills: strings,
  facts: z.array(
    z.object({ field: str, value: str, source: str, certain: z.boolean() }),
  ),
});
export const documentSchema = z.object({
  text: str,
  original: str,
  structured,
  metadata: z.object({
    pages: num,
    method: str,
    ocr: z.boolean(),
    confidence: num.nullable(),
    warnings: strings,
  }),
});
export const requirements = z.object({
  company: str,
  title: str,
  fields,
  required: strings,
  preferred: strings,
  unclassified: strings,
  tools: strings,
  responsibilities: strings,
  evidence: fields,
});
const group = z.object({ matched: strings, missing: strings });
export const analysis = z.object({
  score: z.number().min(0).max(100),
  components: z
    .array(
      z.object({
        name: str,
        weight: num,
        effective: num,
        raw: num.nullable(),
        contribution: num,
        evidence: strings,
        missing: strings,
        explanation: str,
        applicable: z.boolean(),
      }),
    )
    .length(7),
  skills: z.object({ required: group, preferred: group, unclassified: group }),
  evidence: z.record(str, str),
  eligibility: z.array(
    z.object({
      criterion: str,
      requirement: str,
      status: str,
      evidence: strings,
    }),
  ),
  formatting: strings,
  warnings: strings,
  recommendations: strings,
  passages: z.array(
    z.object({
      requirement: str,
      passage: str,
      section: str,
      kind: str,
      matched: z.boolean(),
      similarity: num,
    }),
  ),
  model: str,
  algorithm: str,
  mode: str,
  threshold: num,
});
const errors = {
  LOCKED: "Remove PDF password protection and retry.",
  PAGES: "Document exceeds the page limit. Shorten it and retry.",
  OCR_UNAVAILABLE: "OCR unavailable. Upload a searchable PDF or DOCX.",
  PIXELS: "Image exceeds the resolution limit. Resize it and retry.",
  EMPTY: "No readable text. Upload a clearer document.",
  LENGTH: "Extracted text exceeds the review limits.",
};
export async function internal(path, schema, input) {
  let response, result;
  try {
    response = await fetch(new URL("/internal/" + path, env.AI_URL), {
      method: input ? "POST" : "GET",
      redirect: "error",
      headers: {
        "X-Service-Key": env.AI_SERVICE_KEY,
        "Content-Type": Buffer.isBuffer(input)
          ? "application/octet-stream"
          : "application/json",
      },
      body: Buffer.isBuffer(input) ? input : JSON.stringify(input),
      signal: AbortSignal.timeout(45000),
    });
    result = await response.json();
  } catch {
    fail(503, "Analysis service unavailable. Please retry.");
  }
  if (response.status === 429)
    fail(503, "Analysis service busy. Retry shortly.");
  if ([413, 422].includes(response.status))
    fail(
      422,
      errors[result.error] ||
        "Cannot process this input. Check the document format, text length and page limits.",
    );
  const parsed = schema.safeParse(result);
  if (!response.ok || !parsed.success)
    fail(502, "Analysis service could not complete the request.");
  return parsed.data;
}
