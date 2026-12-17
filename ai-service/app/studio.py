import re

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from .language import job, skills
from .matching import encoder, tokens, vectors
from .providers import Brave, Failure, Gemini, Generator, Search

router = APIRouter(prefix="/internal")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Fact(Strict):
    id: str
    userId: str
    section: str
    fields: dict[str, str]
    confirmed: bool
    source: str


class Context(Strict):
    userId: str
    facts: list[Fact] = Field(max_length=200)
    jd: str = Field(max_length=16000)
    section: str = ""
    external: bool = False


def options(f: Fact) -> list[str]:
    fields = f.fields
    if f.section.endswith("skills"):
        return [fields["Skill"], "Skill: " + fields["Skill"]]
    if f.section == "Career preferences":
        value = (
            fields.get("Career summary") or "Target roles: " + fields["Target roles"]
        )
        return [
            value,
            "Seeking opportunities in "
            + fields["Target roles"]
            + "."
            + (" " + fields["Career summary"] if fields.get("Career summary") else ""),
        ]
    pairs = [(k, " ".join(v.split())) for k, v in fields.items() if v]
    compact = " | ".join(v for _, v in pairs)
    labeled = " · ".join(k + ": " + v for k, v in pairs)
    if f.section == "Experience":
        labeled = (
            fields["Role"]
            + " at "
            + fields["Organization"]
            + "".join(
                " · " + k + ": " + v
                for k, v in pairs
                if k not in {"Role", "Organization"}
            )
        )
    if f.section == "Projects":
        labeled = fields["Project name"] + "".join(
            " · " + k + ": " + v
            for k, v in sorted(pairs, key=lambda p: p[0] != "Verified achievements")
            if k != "Project name"
        )
    return [compact, labeled]


def retrieve(data: Context):
    req = job(data.jd)
    terms = req["required"] + req["preferred"]
    target = " ".join([req["title"], *terms, *req["responsibilities"]]) or data.jd
    pool = [
        f
        for f in data.facts
        if f.confirmed
        and f.userId == data.userId
        and (not data.section or f.section == data.section)
    ]
    if not pool:
        return [], "No confirmed facts"
    chunks = [options(f)[0] for f in pool]
    overlap = set(tokens(target))
    ranks = []
    for text in chunks:
        found = set(skills(text))
        ranks.append(
            3
            * len(
                found.intersection(
                    x for item in req["required"] for x in item.split(" or ")
                )
            )
            + len(
                found.intersection(
                    x for item in req["preferred"] for x in item.split(" or ")
                )
            )
            + len(overlap.intersection(tokens(text))) / max(1, len(overlap))
        )
    mode = "Lexical"
    if model := encoder():
        from sklearn.metrics.pairwise import cosine_similarity

        try:
            vec = vectors(model, [target[:600], *[c[:600] for c in chunks]])
            ranks = [
                a + float(b)
                for a, b in zip(ranks, cosine_similarity(vec[:1], vec[1:])[0])
            ]
            mode = model[2]
        except Exception:  # noqa: BLE001 - local model errors must preserve lexical ranking
            mode = "Lexical fallback"
    ranked = []
    for i in sorted(range(len(pool)), key=lambda i: -ranks[i])[:12]:
        fact = pool[i]
        hits = [s for s in terms if s in skills(chunks[i])]
        ranked.append(
            {
                "factId": fact.id,
                "section": fact.section,
                "options": options(fact),
                "keywords": hits,
                "requirements": hits or req["responsibilities"][:1] or [req["title"]],
                "reason": "Surface confirmed matching skills."
                if hits
                else "Review this section for relevance to the role.",
                "rank": round(ranks[i], 4),
            }
        )
    return ranked, mode


def suggest(data: Context, provider: Generator):
    rows, mode = retrieve(data)
    warning = ""
    used = 0
    source = "Local templates"
    if data.external and rows:
        try:

            def mask(text):
                return re.sub(
                    r"https?://\S+|\S+@\S+|\+?\d[\d ()-]{8,}\d", "[removed]", text
                )[:450]

            req = job(data.jd)
            context = {
                "role": mask(req["title"]),
                "skills": req["required"] + req["preferred"],
                "duties": [mask(s) for s in req["responsibilities"][:5]],
                "entries": [
                    {
                        "index": i,
                        "section": r["section"],
                        "variants": [mask(v) for v in r["options"]],
                    }
                    for i, r in enumerate(rows)
                    if r["section"] != "Personal information"
                ],
            }
            if context["entries"]:
                plan, used = provider.generate(context)
                allowed = {entry["index"] for entry in context["entries"]}
                chosen = {}
                for choice in plan.choices:
                    if choice.index not in allowed or choice.index in chosen:
                        raise Failure("Invalid fact selection")
                    chosen[choice.index] = choice.variant
                rows = [
                    {**row, "variant": chosen[i]} for i in chosen for row in [rows[i]]
                ] + [r for i, r in enumerate(rows) if i not in allowed]
                source = "Gemini constrained selection"
        except Failure as exc:
            warning = str(exc)
        except Exception:  # noqa: BLE001 - never return external errors or unvalidated output
            warning = "Invalid provider response"
    return {
        "rows": rows,
        "source": source,
        "mode": mode,
        "warning": warning,
        "tokens": used,
    }


@router.post("/tailor/suggestions")
def generate(data: Context) -> dict:
    return suggest(data, Gemini())


class Validation(Strict):
    fact: Fact
    userId: str
    proposed: str


@router.post("/tailor/validate")
def validate(data: Validation) -> dict:
    f = data.fact
    return {
        "valid": f.confirmed and f.userId == data.userId and data.proposed in options(f)
    }


class Company(Strict):
    company: str = Field(min_length=2, max_length=120)
    title: str = Field(max_length=180)
    external: bool = False


def research(data: Company, provider: Search):
    if not data.external:
        return {"sources": [], "notice": "JD only · search not requested"}
    try:
        sources = provider.find(data.company, data.title)
        return {
            "sources": sources,
            "notice": "Search excerpts · verify identity at source"
            if sources
            else "JD only · no attributable results",
        }
    except Exception:  # noqa: BLE001 - degrade to job evidence on any provider failure
        return {
            "sources": [],
            "notice": "JD only · search unavailable or quota exceeded",
        }


@router.post("/companies/research")
def company(data: Company) -> dict:
    return research(data, Brave())
