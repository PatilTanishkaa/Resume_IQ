import hashlib
import os
import re
from functools import lru_cache
from pathlib import Path

from .language import canonical


@lru_cache(maxsize=1)
def encoder():
    if os.getenv("SEMANTIC", "auto") == "off":
        return None
    path = Path(os.getenv("MODEL_DIR", "../.local/compact"))
    try:
        import onnxruntime as ort
        from tokenizers import Tokenizer

        model = path / "model.onnx"
        tokens = path / "tokenizer.json"
        tokenizer = Tokenizer.from_file(str(tokens)).compile()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        session = ort.InferenceSession(
            str(model), sess_options=options, providers=["CPUExecutionProvider"]
        )
        with model.open("rb") as f:
            digest = hashlib.file_digest(f, "sha256")
        digest.update(tokens.read_bytes())
        return session, tokenizer, "all-MiniLM-L6-v2/" + digest.hexdigest()[:16]
    except Exception:  # noqa: BLE001 - optional runtime and model load failures
        return None


def vectors(model, strings):
    import numpy as np

    session, tokenizer, _ = model
    result = []
    for start in range(0, len(strings), 8):
        batch = tokenizer.encode_batch(strings[start : start + 8])
        mask = np.array([b.attention_mask for b in batch], dtype=np.int64)
        inputs = {
            "input_ids": np.array([b.ids for b in batch], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.zeros_like(mask),
        }
        output = session.run(
            None, {i.name: inputs[i.name] for i in session.get_inputs()}
        )[0]
        pooled = (output * mask[:, :, None]).sum(1) / mask.sum(1)[:, None]
        result.extend(pooled)
    return np.array(result)


def tokens(text: str) -> list[str]:
    from spacy.lang.en.stop_words import STOP_WORDS

    return [
        s
        for s in re.findall(r"c\+\+|c#|\.net|[\w]+(?:\.[a-z]+)*", canonical(text))
        if s not in STOP_WORDS and (len(s) > 1 or s == "c")
    ]


def compare(queries, passages, config):
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    model = encoder()
    # Keep the first occurrence of each word for retrieval. Preserve raw passages for display.
    strings = [q[1][:500] for q in queries] + [
        " ".join(dict.fromkeys(canonical(p[1]).split()))[:500] for p in passages
    ]
    matrix = None
    if strings:
        if model:
            try:
                matrix = vectors(model, strings)
            except Exception:  # noqa: BLE001 - inference can fail independently of loading
                model = None
        if not model:
            matrix = TfidfVectorizer(
                tokenizer=tokens, token_pattern=None, ngram_range=(1, 2), binary=True
            ).fit_transform(strings + ["placeholder"])
    threshold = config["threshold" if model else "lexicalThreshold"]
    pairs = []
    if queries and passages:
        n = len(queries)
        sims = cosine_similarity(matrix[:n], matrix[n : n + len(passages)])
        for (kind, query), row in zip(queries, sims):
            candidates = [
                i
                for i, (section, _) in enumerate(passages)
                if kind == "skill"
                or (kind == "summary" and section == "Summary")
                or (
                    kind == "work"
                    and section in ["Experience", "Projects", "Internships"]
                )
            ]
            if not candidates:
                continue
            i = max(candidates, key=lambda i: row[i])
            score = round(max(0, min(1, float(row[i]))), 4)
            pairs.append(
                {
                    "kind": kind,
                    "requirement": query,
                    "section": passages[i][0],
                    "passage": passages[i][1],
                    "similarity": score,
                    "matched": score >= threshold,
                }
            )
    return pairs, model[2] if model else "binary-tfidf-v1", bool(model), threshold
