import { test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { input } from "../validators/profile.js";

test("legacy profile lists round-trip as unique arrays", () => {
  const fact = {
    id: randomUUID(),
    section: "Career preferences",
    fields: {
      "Target roles": "Developer, Analyst, developer",
      "Preferred locations": ["Pune", "pune", "New York, NY"],
    },
    confirmed: false,
  };
  const body = input.parse({ revision: null, facts: [fact] });
  assert.deepEqual(body.facts[0].fields, {
    "Target roles": ["Developer", "Analyst"],
    "Preferred locations": ["Pune", "New York, NY"],
  });
  assert.deepEqual(input.parse(body), body);
});
