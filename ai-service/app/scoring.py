import hashlib
import json
import re
from collections import Counter

from .eligibility import UNKNOWN, YES, assess
from .language import ROOT, canonical, job, resume, skills
from .matching import compare, encoder, tokens

config = json.loads((ROOT / "scoring.json").read_text())
component_order = [
    "Required skills",
    "Experience and projects",
    "Semantic similarity",
    "Keyword coverage",
    "Formatting",
    "Education and qualifications",
    "Completeness",
]
config["weights"] = {name: config["weights"][name] for name in component_order}
assert sum(config["weights"].values()) == 100 and min(config["weights"].values()) >= 0
version = (
    config["version"]
    + "-"
    + hashlib.sha256(
        b"".join(
            (ROOT / name).read_bytes()
            for name in [
                "scoring.json",
                "skills.json",
                "language.py",
                "matching.py",
                "eligibility.py",
                "scoring.py",
            ]
        )
    ).hexdigest()[:12]
)


def fingerprint():
    model = encoder()
    return version + "|" + (model[2] if model else "binary-tfidf-v1")


def unique(values):
    return list(dict.fromkeys(values))


def relevant_lines(text: str) -> str:
    excluded = re.compile(
        r"\b(?:gender|sex|male|female|ethnicity|religion|race|caste|date of birth|age|nationality|disability|marital status|sexual orientation|equal opportunity)\b",
        re.IGNORECASE,
    )
    return "\n".join(line for line in text.splitlines() if not excluded.search(line))


def analyze(text: str, jd: str, metadata: dict) -> dict:
    text, jd = relevant_lines(text), relevant_lines(jd)
    cv = resume(text)
    target = job(jd)
    sections = cv["sections"]
    have = set(cv["skills"])
    matches = {}
    for group in ["required", "preferred", "unclassified"]:
        wanted = set(target[group])
        met = {label for label in wanted if have.intersection(label.split(" or "))}
        matches[group] = {
            "matched": sorted(met),
            "missing": sorted(wanted - met),
        }
    evidence = {}
    for line in text.splitlines():
        for s in skills(line):
            if s in target["tools"]:
                evidence.setdefault(s, line)
    checks = assess(target["fields"], text)
    qualifications = [
        c for c in checks if c["criterion"] in ["education", "certification"]
    ]
    duties = unique(target["responsibilities"])[:12]
    queries = [("work", d) for d in duties or target["required"][:12]]
    queries.extend(("skill", s) for s in target["required"][:20])
    if target["title"] != "Untitled job" and sections.get("Summary"):
        queries.append(("summary", target["title"]))
    passages = [
        (s, v)
        for s in [
            "Experience",
            "Projects",
            "Internships",
            "Summary",
            "Technical skills",
            "Professional skills",
        ]
        for v in unique(sections.get(s, []))[:15]
    ]
    pairs, model, semantic, threshold = compare(queries, passages, config)
    work = [p for p in pairs if p["kind"] == "work" and p["matched"]]
    keyword_text = "\n".join(
        line
        for line in jd.splitlines()
        if not re.match(
            r"^(?:company|salary|location|compensation|employer)\s*:",
            line,
            re.IGNORECASE,
        )
    )
    keywords = set(tokens(keyword_text)) - {
        "required",
        "preferred",
        "job",
        "title",
        "company",
        "requirements",
        "responsibilities",
        "skills",
        "role",
        "location",
    }
    for label in target["required"] + target["preferred"]:
        options = label.split(" or ")
        if len(options) > 1:
            for option in options:
                keywords.difference_update(tokens(option))
            keywords.update(tokens(next((x for x in options if x in have), options[0])))
    words = tokens(text)
    coverage = sorted(keywords.intersection(words))
    absent = sorted(keywords.difference(words))
    repeats = [w for w, n in Counter(words).items() if n >= 6 and n > len(words) * 0.08]
    warnings = metadata["warnings"]
    fixes = [w for w in warnings if not w.startswith("DOCX page")]
    if not set(sections) - {"Other", "Contact", "Links"}:
        fixes.append("Use standard headings such as Education and Projects.")
    if (
        repeats
        or len(unique(canonical(text).splitlines())) < len(text.splitlines()) * 0.75
    ):
        fixes.append(
            "Remove repeated lines or excessive keywords: " + ", ".join(repeats[:10])
        )
    if "�" in text or "\x00" in text:
        fixes.append("Replace unreadable characters and export embedded fonts.")
    contact = any(f["field"] in ["Email", "Phone"] for f in cv["facts"])
    if not contact:
        fixes.append("Include a readable email or phone number.")
    complete = {
        "Contact": contact,
        "Education": bool(sections.get("Education")),
        "Skills": bool(have),
        "Work or projects": bool(
            set(sections) & {"Projects", "Internships", "Experience"}
        ),
    }
    req = matches["required"]

    def fraction(n, d):
        return n / d if d else None

    details = [
        (
            fraction(len(req["matched"]), len(target["required"])),
            req["matched"],
            req["missing"],
            "Distinct mandatory skills explicitly mentioned. Preferred skills are reported separately.",
        ),
        (
            fraction(len(work), len(duties or target["required"][:12])),
            [p["passage"] for p in work],
            [
                q
                for k, q in queries
                if k == "work" and q not in {p["requirement"] for p in work}
            ],
            "Share of duties or fallback competencies with a passage above threshold. Projects and employment count equally.",
        ),
        (
            fraction(sum(p["similarity"] for p in pairs), len(queries))
            if semantic
            else None,
            [p["requirement"] for p in pairs if p["matched"]],
            [p["requirement"] for p in pairs if not p["matched"]],
            "Mean best cosine, with missing passages worth zero. Similarity alone proves no qualification."
            if semantic
            else "Embedding model unavailable. Lexical matches only. Semantic weight redistributed.",
        ),
        (
            fraction(len(coverage), len(keywords)),
            coverage[:60],
            absent[:60],
            "Unique normalized job terms covered. Lists capped at 60 each.",
        ),
        (
            max(0, 1 - 0.2 * len(unique(fixes))),
            [metadata["method"]],
            unique(fixes),
            "Each distinct parseability concern costs 20 points. Layout findings are estimates.",
        ),
        (
            fraction(
                sum(c["status"] == YES for c in qualifications), len(qualifications)
            ),
            [c["requirement"] for c in qualifications if c["status"] == YES],
            [c["requirement"] for c in qualifications if c["status"] != YES],
            "Explicit education and certification requirements supported by evidence.",
        ),
        (
            sum(complete.values()) / len(complete),
            [k for k, v in complete.items() if v],
            [k for k, v in complete.items() if not v],
            "Contact, education, recognized skills and practical work each count equally.",
        ),
    ]
    active = sum(
        w for w, d in zip(config["weights"].values(), details) if d[0] is not None
    )
    components = []
    for (name, weight), (raw, proof, missing, why) in zip(
        config["weights"].items(), details
    ):
        effective = weight * 100 / active if raw is not None else 0
        components.append(
            {
                "name": name,
                "weight": weight,
                "effective": round(effective, 3),
                "raw": None if raw is None else round(100 * raw, 2),
                "contribution": round(effective * (raw or 0), 4),
                "evidence": proof,
                "missing": missing,
                "explanation": why,
                "applicable": raw is not None,
            }
        )
    tips = []
    if req["missing"]:
        tips.append(
            "Check missing requirements. If these are real gaps, learn them before claiming them: "
            + ", ".join(req["missing"])
        )
    if any(c["status"] == UNKNOWN for c in checks):
        tips.append(
            "Confirm unclear eligibility details with the employer and check your supporting records."
        )
    tips.extend("Formatting · " + f for f in unique(fixes))
    if req["matched"]:
        tips.append(
            "Emphasize only confirmed examples already supported by your work: "
            + ", ".join(req["matched"])
        )
    if not tips:
        tips.append(
            "Review the extracted requirements and confirm your evidence before applying."
        )
    return {
        "score": min(100, round(sum(c["contribution"] for c in components), 2)),
        "components": components,
        "skills": matches,
        "evidence": evidence,
        "eligibility": checks,
        "formatting": fixes,
        "warnings": warnings,
        "recommendations": tips,
        "passages": pairs,
        "model": model,
        "algorithm": version,
        "mode": "Semantic + lexical" if semantic else "Lexical fallback",
        "threshold": threshold,
    }
