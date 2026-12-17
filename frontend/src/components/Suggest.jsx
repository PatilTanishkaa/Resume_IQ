import { useId, useState } from "react";
const roles =
  "Software Engineer|Frontend Developer|Backend Developer|Data Analyst|Business Analyst|Sales Associate|Customer Success Associate|Executive|Senior Executive";
const skills =
  "Python|Java|JavaScript|React|Angular|Vue.js|Node.js|SQL|MongoDB|Excel|Power BI|Communication|Leadership|Stakeholder management";
const cities = "Bengaluru|Hyderabad|Mumbai|Pune|Delhi|Chennai|Remote";
const jobs = "Full-time|Part-time|Internship|Contract";
export const choices = {
  "Target roles": roles,
  Role: roles,
  "Preferred locations": cities,
  Location: cities,
  "Employment preferences": jobs,
  "Employment type": jobs,
  Degree: "B.E.|B.Tech|B.Sc|B.Com|BBA|MBA|M.Tech|MCA",
  Specialization:
    "Information Technology|Computer Science|Finance|Marketing|Data Science",
  Skill: skills,
  Technologies: skills,
  Certification:
    "AWS Certified Cloud Practitioner|Google Data Analytics|Microsoft Azure Fundamentals",
  Issuer: "Microsoft|AWS|Google|Coursera",
  Position: "Team Lead|President|Secretary|Coordinator",
  Language: "English|Hindi|Marathi|Spanish|French|German",
  Proficiency: "Native|Fluent|Professional|Conversational|Basic",
};
export const multi = [
  "Target roles",
  "Preferred locations",
  "Employment preferences",
  "Technologies",
];
export function Suggest({ name, defaultValue, required, onEdit }) {
  const id = useId(),
    many = multi.includes(name);
  const [tags, setTags] = useState(() =>
    many
      ? Array.isArray(defaultValue)
        ? defaultValue
        : defaultValue
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
      : [],
  );
  const [q, type] = useState(many ? "" : defaultValue),
    [open, toggle] = useState(false),
    [index, move] = useState(-1);
  const key = (s) => s.trim().toLowerCase();
  const exists = (s) => tags.some((t) => key(t) === key(s));
  const items = choices[name]
    .split("|")
    .filter((x) => !exists(x) && key(x).includes(key(q)));
  const custom =
    q.trim() && !exists(q) && !items.some((x) => key(x) === key(q))
      ? q.trim()
      : null;
  if (custom) items.push(custom);
  function pick(s) {
    if (!s) return;
    if (many && !exists(s)) setTags([...tags, s]);
    type(many ? "" : s);
    move(-1);
    toggle(false);
    onEdit();
  }
  function remove(t) {
    setTags(tags.filter((x) => x !== t));
    onEdit();
  }
  return (
    <div className="relative min-w-0">
      <label htmlFor={id}>
        {name}
        {required ? " *" : ""}
      </label>
      {tags.length > 0 && (
        <div className="row my-2">
          {tags.map((t) => (
            <button
              type="button"
              key={t}
              className="pill"
              aria-label={"Remove " + t}
              onClick={() => remove(t)}
            >
              {t} ×<input type="hidden" name={name} value={t} />
            </button>
          ))}
        </div>
      )}
      <input
        id={id}
        autoComplete="off"
        maxLength={2000}
        required={required && !tags.length}
        name={name}
        value={q}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && !!items.length}
        aria-controls={id + "-list"}
        aria-activedescendant={open && items[index] ? id + index : undefined}
        onChange={(e) => {
          type(e.target.value);
          toggle(true);
          move(-1);
        }}
        onFocus={() => toggle(true)}
        onBlur={() => {
          toggle(false);
          move(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            toggle(false);
            move(-1);
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key) && items.length) {
            e.preventDefault();
            toggle(true);
            const i =
              index < 0
                ? e.key === "ArrowDown"
                  ? 0
                  : items.length - 1
                : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length;
            move(i);
            requestAnimationFrame(() =>
              document
                .getElementById(id + i)
                ?.scrollIntoView({ block: "nearest" }),
            );
          }
          if (e.key === "Enter" || (many && e.key === ",")) {
            e.preventDefault();
            if (open && items[index]) pick(items[index]);
            else if (q.trim() && !exists(q)) pick(q.trim());
            else type("");
          }
          if (e.key === "Backspace" && !q && tags.length) remove(tags.at(-1));
        }}
      />
      <ul
        className="choices"
        id={id + "-list"}
        role="listbox"
        hidden={!open || !items.length}
      >
        {items.map((s, i) => (
          <li
            role="option"
            key={s}
            id={id + i}
            aria-selected={index === i}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(s)}
          >
            {s === custom ? "Add custom “" + s + "”" : s}
          </li>
        ))}
      </ul>
    </div>
  );
}
