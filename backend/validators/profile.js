import { z } from "zod";
export const sections = {
  "Personal information": [
    "Full name",
    "Email",
    "Phone",
    "Location",
    "LinkedIn URL",
    "GitHub URL",
    "Portfolio URL",
  ],
  "Career preferences": [
    "Target roles",
    "Preferred locations",
    "Employment preferences",
    "Career summary",
  ],
  Education: [
    "Degree",
    "Specialization",
    "Institution",
    "University",
    "Start date",
    "End date",
    "CGPA or percentage",
  ],
  "Technical skills": ["Skill", "Category"],
  "Professional skills": ["Skill", "Category"],
  Projects: [
    "Project name",
    "Description",
    "Technologies",
    "Responsibilities",
    "Verified achievements",
    "Repository URL",
    "Live URL",
  ],
  Experience: [
    "Organization",
    "Role",
    "Employment type",
    "Start date",
    "End date",
    "Responsibilities",
    "Verified achievements",
  ],
  Certifications: ["Certification", "Issuer", "Credential URL"],
  Achievements: ["Achievement", "Description"],
  "Leadership positions": ["Position", "Organization", "Responsibilities"],
  Hackathons: ["Event", "Description"],
  Publications: ["Title", "Publication URL"],
  Languages: ["Language", "Proficiency"],
};
export const categories = {
  "Technical skills": [
    "Programming languages",
    "Frameworks",
    "Databases",
    "Tools",
    "Technical concepts",
  ],
  "Professional skills": [
    "Communication",
    "Leadership",
    "Analytical skills",
    "Stakeholder management",
    "Other verified skills",
  ],
};
export const single = Object.keys(sections).slice(0, 2);
const field = (name, section) => {
  if (
    [
      "Target roles",
      "Preferred locations",
      "Employment preferences",
      "Technologies",
    ].includes(name)
  )
    return z
      .union([
        z.string().trim().min(1).max(2000),
        z.array(z.string().trim().min(1).max(2000)).min(1).max(200),
      ])
      .transform((value) => {
        const values = Array.isArray(value)
          ? value
          : value
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean);
        return values.filter(
          (v, i) =>
            values.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i,
        );
      })
      .refine((v) => v.length > 0 && v.join(",").length <= 2000);
  if (name === "Category") return z.enum(categories[section]);
  if (name === "Email") return z.email().max(254);
  if (name === "Phone")
    return z
      .string()
      .regex(/^[+()0-9 .-]{7,24}$/)
      .refine((v) => v.replace(/\D/g, "").length >= 7);
  if (name.endsWith(" URL")) return z.url({ protocol: /^https?$/ }).max(1000);
  if (name.endsWith(" date")) return z.iso.date();
  return z.string().trim().min(1).max(2000);
};
const fact = z
  .discriminatedUnion(
    "section",
    Object.entries(sections).map(([section, names]) =>
      z.strictObject({
        section: z.literal(section),
        id: z.uuid(),
        confirmed: z.boolean(),
        fields: z.strictObject(
          Object.fromEntries(
            names.map((name, i) => {
              const schema = field(name, section);
              return [
                name,
                i === 0 ||
                ["Category", "Institution", "Role", "Email"].includes(name)
                  ? schema
                  : schema.optional(),
              ];
            }),
          ),
        ),
      }),
    ),
  )
  .refine(
    ({ fields: f }) =>
      !f["End date"] || !f["Start date"] || f["End date"] >= f["Start date"],
  );
export const revision = z.strictObject({
  revision: z
    .string()
    .regex(/^[a-f0-9]{24}-\d+$/)
    .nullable(),
});
export const input = revision
  .extend({ facts: z.array(fact).max(200) })
  .refine(
    ({ facts }) =>
      new Set(facts.map((f) => f.id)).size === facts.length &&
      single.every((s) => facts.filter((f) => f.section === s).length <= 1),
  );
export function completion(facts) {
  const done = new Set(
    facts.filter((f) => f.confirmedAt).map((f) => f.section),
  );
  return Math.round(
    (100 *
      [
        "Personal information",
        "Career preferences",
        "Education",
        "Technical skills",
        "Professional skills",
        ["Projects", "Experience"],
      ].filter((k) => [k].flat().some((s) => done.has(s))).length) /
      6,
  );
}
