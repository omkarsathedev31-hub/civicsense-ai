"""Offline, explainable text analysis for English, Hindi and Marathi."""
import math
import re
import unicodedata
from collections import Counter

from .categories import CATEGORIES
from .lexicon import (CATEGORY_TERMS, HINDI_MARKERS, MARATHI_MARKERS, MINOR_TERMS, ROMAN_HINDI, ROMAN_MARATHI,
                      SAFETY_TERMS, SEVERITY_TERMS)

LANGUAGES = {"en": "English", "hi": "Hindi", "mr": "Marathi"}


def normalise(text: str) -> str:
    # NFC does not compose Devanagari nukta letters, so NFC on both sides keeps matching consistent.
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", text or "").lower()).strip()


def _contains(text: str, term: str) -> bool:
    term = unicodedata.normalize("NFC", term)
    if term.isascii():
        # ASCII terms must start at a word boundary: "tap" must not match "metap".
        tail = r"\b" if len(term.strip()) <= 4 else ""
        return re.search(r"\b" + re.escape(term.strip()) + tail, text) is not None
    return term.strip() in text


def detect_language(text: str) -> str:
    text = normalise(text)
    words = set(re.findall(r"[\u0900-\u097F]+|[a-z]+", text))
    devanagari = len(re.findall(r"[\u0900-\u097F]", text))
    latin = len(re.findall(r"[a-z]", text))
    if devanagari > latin * 0.3:
        mr = len(words & MARATHI_MARKERS) + (1 if "ळ" in text else 0)
        return "mr" if mr > len(words & HINDI_MARKERS) else "hi"
    mr, hi = len(words & ROMAN_MARATHI), len(words & ROMAN_HINDI)
    if max(mr, hi) >= 2:
        return "mr" if mr >= hi else "hi"
    return "en"


def classify_text(text: str) -> dict:
    """Weighted keyword vote. confidence = share of the matched weight, damped when evidence is thin."""
    text = normalise(text)
    scores, matched = {}, {}
    for code, terms in CATEGORY_TERMS.items():
        hits = [t for t in terms if _contains(text, t)]
        scores[code] = sum(terms[t] for t in hits)
        matched[code] = [t.strip() for t in hits]
    total = sum(scores.values())
    if not total:
        return {"category": None, "confidence": 0.0, "scores": {}, "matched_terms": []}
    best = max(scores, key=scores.get)
    confidence = scores[best] / total * min(1.0, scores[best] / 4)
    return {"category": best, "confidence": round(confidence, 3),
            "scores": {k: round(v / total, 3) for k, v in scores.items() if v}, "matched_terms": matched[best]}


def text_severity(text: str) -> dict:
    text = normalise(text)
    flags = [label for label, terms in SAFETY_TERMS.items() if any(_contains(text, t) for t in terms)]
    severe = any(_contains(text, t) for t in SEVERITY_TERMS)
    minor = any(_contains(text, t) for t in MINOR_TERMS)
    return {"safety_flags": flags, "severity_adjustment": (0.2 if severe else 0) - (0.2 if minor and not severe else 0)}


def severity_for(category: str | None, adjustment: float) -> float:
    base = CATEGORIES[category]["severity"] if category in CATEGORIES else 0.45
    return round(min(1.0, max(0.05, base + adjustment)), 2)


def extractive_summary(text: str, category: str | None, flags: list[str], limit: int = 220) -> str:
    """An English headline from structured data, then the citizen's own first sentence(s)."""
    clean = re.sub(r"\s+", " ", text).strip()
    picked = ""
    for sentence in re.split(r"(?<=[.!?।])\s+", clean):
        if picked and len(picked) + len(sentence) > limit:
            break
        picked = f"{picked} {sentence}".strip()
    if len(picked) > limit:
        picked = picked[:limit].rsplit(" ", 1)[0] + "…"
    head = CATEGORIES[category]["name"] if category in CATEGORIES else "Civic problem"
    risk = f" Risk cues: {', '.join(flags)}." if flags else ""
    return f"{head}.{risk} Citizen's words: “{picked}”"


def ngram_similarity(a: str, b: str) -> float:
    """Cosine similarity of character 3-gram counts. Works for any script, but not across languages."""
    def grams(s):
        s = f"  {normalise(s)}  "
        return Counter(s[i:i + 3] for i in range(len(s) - 2))
    x, y = grams(a), grams(b)
    dot = sum(v * y[k] for k, v in x.items())
    norm = math.sqrt(sum(v * v for v in x.values()) * sum(v * v for v in y.values()))
    return round(dot / norm, 3) if norm and normalise(a) and normalise(b) else 0.0
