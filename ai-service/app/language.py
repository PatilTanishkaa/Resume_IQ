import json
import re
from pathlib import Path

ROOT = Path(__file__).parent
taxonomy = json.loads((ROOT / "skills.json").read_text())
aliases = {
    alias.lower(): skill
    for group in taxonomy["roles"].values()
    for skill in group.split("|")
    for alias in taxonomy["aliases"].get(skill, skill).split("|") + [skill]
}
pattern = re.compile(
    r"(?<![\w+#.])(?:"
    + "|".join(map(re.escape, sorted(aliases, key=len, reverse=True)))
    + r")(?![\w+#]|\.\w)",
    re.IGNORECASE,
)


def skills(text: str) -> list[str]:
    return sorted(
        {
            aliases[m.group().lower()]
            for m in pattern.finditer(text)
            if not re.search(
                r"\b(?:no|not|without|lack|lacking|unfamiliar with)(?: experience (?:in|with))?\s*$",
                text[max(0, m.start() - 35) : m.start()],
                re.IGNORECASE,
            )
        }
    )


def canonical(text: str) -> str:
    return pattern.sub(lambda m: aliases[m.group().lower()], text).lower()


HEADINGS = {
    "Summary": "profile|objective|professional summary|career objective|about me",
    "Education": "academics|academic qualifications|educational qualifications",
    "Technical skills": "skills|technologies|technical expertise",
    "Professional skills": "soft skills|interpersonal skills",
    "Experience": "work experience|professional experience|employment history",
    "Internships": "internship|internship experience",
    "Projects": "personal projects|academic projects|project experience",
    "Certifications": "certificates",
    "Achievements": "awards",
    "Leadership": "positions of responsibility",
    "Publications": "papers",
    "Links": "portfolio",
    "Contact": "contact information",
}
sections = {
    alias.lower(): k for k, v in HEADINGS.items() for alias in [k, *v.split("|")]
}


def resume(text: str) -> dict:
    current = "Other"
    parts = {}
    facts = []
    for i, line in enumerate(text.splitlines()):
        label, sep, value = line.partition(":")
        if label.strip().lower() in sections:
            current = sections[label.strip().lower()]
            if not sep or not value.strip():
                continue
            value = value.strip()
        else:
            value = line
        if not value.strip():
            continue
        parts.setdefault(current, []).append(value)
        facts.append(
            {
                "field": current,
                "value": value,
                "source": line,
                "certain": current != "Other",
            }
        )
        for field, regex in {
            "Email": r"(?<![\w.+-])[\w.+-]{1,100}@[\w.-]{1,180}\.\w+",
            "Phone": r"(?<!\d)\+?\d[\d ().-]{8,18}\d",
            "Link": r"(?:https?://|www\.|linkedin\.com/|github\.com/)\S+",
        }.items():
            for index, m in enumerate(re.finditer(regex, line, re.IGNORECASE)):
                if index >= 5:
                    break
                if field != "Phone" or len(re.sub(r"\D", "", m[0])) >= 10:
                    facts.append(
                        {
                            "field": field,
                            "value": m[0],
                            "source": line,
                            "certain": field != "Phone",
                        }
                    )
        if i == 0 and re.fullmatch(r"[^\W\d_]+(?:[ '-][^\W\d_]+){1,4}", line):
            facts.append(
                {"field": "Name", "value": line, "source": line, "certain": False}
            )
    return {"sections": parts, "facts": facts, "skills": skills(text)}


labels = {
    "company": "company|employer",
    "title": "job title|role|position|title",
    "location": "location|city",
    "employment": "employment type|job type",
    "arrangement": "work arrangement|work mode",
    "salary": "salary|compensation|ctc",
    "education": "qualification|degree|education|specialization",
    "experience": "minimum experience|experience",
    "graduation": "graduation year|batch|eligible years",
    "grades": "academic percentage|percentage|cgpa|gpa",
    "certification": "mandatory certifications?|certifications?",
    "authorization": "work authorization|work permit",
    "residence": "required location|residence",
}
rules = {
    "employment": r"\b(full[ -]time|part[ -]time|internship|contract)\b",
    "arrangement": r"\b(remote|hybrid|on[ -]?site)\b",
    "salary": r"[$₹€£]\s*\d|\b(?:salary|lpa|ctc)\b",
    "education": r"\b(?:degree|bachelor|master|b\.?tech|m\.?tech|bsc|msc|mba|phd)\b",
    "experience": r"\d+\+?\s*(?:years?|yrs?)\b|freshers?",
    "graduation": r"\b(?:batch|graduat\w*)\b.*20\d\d|20\d\d.*(?:batch|graduat)",
    "grades": r"cgpa|gpa|\d\s*%",
    "certification": r"\bcertifi(?:ed|cation)\b",
    "authorization": r"authorized to work|work permit",
    "residence": r"must (?:live|reside|be based) in",
}


def valid_title(value):
    return bool(
        len(value) <= 90
        and len(value.split()) <= 10
        and re.fullmatch(r"[\w &/().,+#–-]+", value)
        and not re.search(
            r"\b(?:you|we|will|are|must|shall|responsible|responsibilities|ensure|manage|coordinate|collaborate|deliver|prepare|build|work|assist|develop|provide|supporting|maintain|including|requires|seeking|looking|join|drive|lead the)\b",
            value,
            re.IGNORECASE,
        )
        and not value.endswith(".")
    )


def distinct(lines):
    kept = []
    keys = []
    for line in lines:
        words = set(re.findall(r"\w+", canonical(line))) - {
            "the",
            "a",
            "an",
            "and",
            "to",
            "will",
            "you",
            "responsibilities",
            "responsible",
            "for",
        }
        if not words or any(
            words == other
            or (len(words) > 5 and len(words & other) / len(words | other) >= 0.9)
            for other in keys
        ):
            continue
        kept.append(line)
        keys.append(words)
    return kept


def alternatives(fragment):
    hits = list(pattern.finditer(fragment))
    for i in range(1, len(hits)):
        gap = fragment[hits[i - 1].end() : hits[i].start()].strip(" ,").lower()
        if gap not in ("or", "/"):
            continue
        first = i - 1
        while first and fragment[
            hits[first - 1].end() : hits[first].start()
        ].strip() in (",", "/", "or"):
            first -= 1
        yield list(
            dict.fromkeys(aliases[m.group().lower()] for m in hits[first : i + 1])
        )


def job(text: str) -> dict:
    fields = {}
    required = set()
    preferred = set()
    evidence = {}
    duties = []
    groups = []
    mode = "unknown"
    for raw in text.splitlines():
        line = raw.strip(" •-\t")
        if not line:
            continue
        label, sep, value = line.partition(":")
        key = next(
            (
                k
                for k, v in labels.items()
                if re.fullmatch(v, label.strip(), re.IGNORECASE)
            ),
            None,
        )
        if key and sep and value.strip():
            fields.setdefault(key, []).append(line)
            mode = "unknown"
        elif not key:
            for k, v in rules.items():
                if re.search(v, line, re.IGNORECASE):
                    fields.setdefault(k, []).append(line)
        if key == "title" and sep and not valid_title(value.strip()):
            fields.pop("title", None)
        if not sep:
            candidate, _, employer = (
                re.split(r"\s+(at|@)\s+", line, maxsplit=1, flags=re.IGNORECASE)
                if re.search(r"\s+(at|@)\s+", line, re.IGNORECASE)
                else (line, None, "")
            )
            if valid_title(candidate) and (
                candidate.lower() in {r.lower() for r in taxonomy["roles"]}
                or re.search(
                    r"\b(executive|developer|engineer|analyst|associate|manager|consultant|intern|specialist|designer|architect|scientist)$",
                    candidate,
                    re.IGNORECASE,
                )
            ):
                fields.setdefault("title", [candidate])
                if employer:
                    fields.setdefault("company", ["Company: " + employer])
        if company := re.match(
            r"^([\w &.]{2,60}) is (?:hiring|looking for) (?:an? )?(.+)", line, re.IGNORECASE
        ):
            fields.setdefault("company", ["Company: " + company[1]])
            if valid_title(company[2]):
                fields.setdefault("title", [company[2]])
        for fragment in re.split(
            r";|(?<=[.!?])\s+|,\s*(?=preferred|required|optional)",
            line,
            flags=re.IGNORECASE,
        ):
            if re.search(
                r"prefer|nice.to.have|optional|bonus|a plus|not required",
                fragment,
                re.IGNORECASE,
            ):
                mode = "preferred"
            elif re.search(
                r"required|must|mandatory|requirements|essential|qualifications|proficiency in|experience with|skills needed",
                fragment,
                re.IGNORECASE,
            ):
                mode = "required"
            elif re.search(r"responsibilit|duties|you will", fragment, re.IGNORECASE) or re.match(
                r"(?:manage|support|prepare|build|develop|collaborate|coordinate|maintain|deliver|ensure|analyse|analyze)\b",
                fragment,
                re.IGNORECASE,
            ):
                mode = "duties"
            if mode == "duties" and not key:
                duty = re.sub(
                    r"^(?:key )?(?:responsibilities|duties)\s*:?\s*",
                    "",
                    fragment,
                    flags=re.IGNORECASE,
                )
                if duty.strip():
                    duties.append(duty.strip())
            if mode in ("required", "preferred"):
                for group in alternatives(fragment):
                    if len(group) > 1:
                        groups.append((mode, group))
            for s in skills(fragment):
                if line not in evidence.setdefault(s, []):
                    evidence[s].append(line)
                if mode == "required":
                    required.add(s)
                elif mode == "preferred":
                    preferred.add(s)
    for kind, group in reversed(groups):
        target = required if kind == "required" else preferred
        if set(group) <= target:
            target.difference_update(group)
            target.add(" or ".join(group))
    covered = {x for item in required | preferred for x in item.split(" or ")}
    return {
        "company": fields.get("company", [""])[0].partition(":")[2].strip(),
        "title": fields.get("title", [""])[0].split(":", 1)[-1].strip()
        or "Untitled job",
        "fields": fields,
        "required": sorted(required),
        "preferred": sorted(preferred - required),
        "tools": skills(text),
        "unclassified": sorted(set(evidence) - covered),
        "evidence": evidence,
        "responsibilities": distinct(duties),
    }
