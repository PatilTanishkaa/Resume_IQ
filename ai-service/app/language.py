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


def job(text: str) -> dict:
    fields = {}
    required = set()
    preferred = set()
    evidence = {}
    duties = []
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
        if "title" not in fields:
            for role in taxonomy["roles"]:
                if role.lower() in line.lower():
                    fields["title"] = [line]
                    break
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
                r"required|must|mandatory|requirements|essential",
                fragment,
                re.IGNORECASE,
            ):
                mode = "required"
            elif re.search(r"responsibilit|duties|you will", fragment, re.IGNORECASE):
                mode = "duties"
            if mode == "duties" and (not sep or value.strip()):
                duties.append(fragment)
            for s in skills(fragment):
                if line not in evidence.setdefault(s, []):
                    evidence[s].append(line)
                if mode == "required":
                    required.add(s)
                elif mode == "preferred":
                    preferred.add(s)
    return {
        "company": fields.get("company", [""])[0].partition(":")[2].strip(),
        "title": fields.get("title", [""])[0].split(":", 1)[-1].strip(),
        "fields": fields,
        "required": sorted(required),
        "preferred": sorted(preferred - required),
        "tools": skills(text),
        "unclassified": sorted(set(evidence) - required - preferred),
        "evidence": evidence,
        "responsibilities": duties,
    }
