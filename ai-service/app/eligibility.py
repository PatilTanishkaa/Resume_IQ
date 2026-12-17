import re

UNKNOWN = "Insufficient information"
YES = "Meets requirement"
NO = "Does not meet requirement"


def assess(fields: dict, text: str) -> list[dict]:
    results = []
    patterns = {
        "experience": r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\b",
        "graduation": r"\b(20\d\d)\b",
        "grades": r"\b(\d{1,3}(?:\.\d+)?)\s*%",
    }
    for key in [
        "education",
        "graduation",
        "grades",
        "experience",
        "certification",
        "residence",
        "authorization",
    ]:
        for jd in list(dict.fromkeys(fields.get(key, [])))[:12]:
            if re.search(
                r"prefer|optional|nice.to.have|bonus|not required", jd, re.IGNORECASE
            ):
                continue
            value = jd.split(":", 1)[-1].strip()
            status = UNKNOWN
            sources = []
            if key in patterns:
                regex = patterns[key]
                gpa = key == "grades" and re.search("gpa", jd, re.IGNORECASE)
                if gpa:
                    regex = r"(?:cgpa|gpa)[^\d\n]{0,18}(\d+(?:\.\d+)?)"
                numbers = [float(v) for v in re.findall(regex, jd, re.IGNORECASE)]
                for line in text.splitlines():
                    if key == "graduation" and not re.search(
                        "graduat|batch|class of", line, re.IGNORECASE
                    ):
                        continue
                    if key == "experience" and not re.search(
                        "experience|worked", line, re.IGNORECASE
                    ):
                        continue
                    matches = re.findall(regex, line, re.IGNORECASE)
                    if matches:
                        sources.append(line)
                values = [
                    float(v)
                    for line in sources
                    for v in re.findall(regex, line, re.IGNORECASE)
                ]
                if key == "experience" and re.search(
                    "freshers? (?:welcome|eligible|can apply)", jd, re.IGNORECASE
                ):
                    status = YES
                elif numbers and len(values) == 1:
                    if key == "graduation":
                        valid = values[0] in numbers
                        if len(numbers) == 2 and re.search(
                            r"20\d\d\s*[-–]\s*20\d\d", jd
                        ):
                            valid = min(numbers) <= values[0] <= max(numbers)
                        status = YES if valid else NO
                    elif len(numbers) == 1 and not re.search(
                        r"maximum|up to|less than", jd, re.IGNORECASE
                    ):
                        if gpa:
                            scale = lambda s: re.findall(r"/\s*(\d+)", s)
                            if scale(jd) != scale(sources[0]):
                                values = []
                        if values:
                            status = YES if values[0] >= numbers[0] else NO
            else:
                target = (
                    re.sub(
                        r"^(?:must (?:live|reside|be based) in|must have)\s+|\s+required[.]?$",
                        "",
                        value,
                        flags=re.IGNORECASE,
                    )
                    .lower()
                    .strip(". ")
                )
                for line in text.splitlines():
                    if not target or not re.search(
                        r"(?<!\w)" + re.escape(target) + r"(?!\w)", line.lower()
                    ):
                        continue
                    if key == "residence" and not re.search(
                        r"location|reside|based in", line, re.IGNORECASE
                    ):
                        continue
                    sources.append(line)
                    status = (
                        NO
                        if re.search(r"\b(?:no|not|without)\b", line, re.IGNORECASE)
                        else YES
                    )
            results.append(
                {
                    "criterion": key,
                    "requirement": jd,
                    "status": status,
                    "evidence": sources[:4],
                }
            )
    return results
