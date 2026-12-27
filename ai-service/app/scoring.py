"""Explainable priority and duplicate scoring. Plain arithmetic, no hidden model."""
import math
from datetime import datetime, timezone

from .text_intel import ngram_similarity
from .vision import image_similarity

PRIORITY_WEIGHTS = {"severity": 35, "reports": 15, "location": 20, "safety": 20, "duration": 10}
BANDS = [(70, "CRITICAL"), (50, "HIGH"), (30, "MEDIUM"), (0, "LOW")]
DUPLICATE_WEIGHTS = {"distance": 0.40, "category": 0.20, "text": 0.20, "image": 0.15, "date": 0.05}


def priority(severity: float, report_count: int, location_impact: float, safety_flags: list[str], hours_open: float) -> dict:
    factors = {
        "severity": (severity, f"Issue severity {severity:.0%}"),
        "reports": (min(1.0, math.log2(max(1, report_count)) / 3), f"{report_count} independent report(s); full marks at 8"),
        "location": (location_impact, f"Location impact {location_impact:.0%}"),
        "safety": (min(1.0, 0.6 * len(safety_flags)), "Safety cues: " + (", ".join(safety_flags) or "none found")),
        "duration": (min(1.0, hours_open / 336), f"Open for {hours_open / 24:.1f} day(s); full marks at 14"),
    }
    parts = [{"factor": k, "points": round(v * PRIORITY_WEIGHTS[k], 1), "max_points": PRIORITY_WEIGHTS[k], "reason": why}
             for k, (v, why) in factors.items()]
    score = round(sum(p["points"] for p in parts), 1)
    return {"score": score, "priority": next(name for limit, name in BANDS if score >= limit), "factors": parts,
            "method": "weighted-formula", "disclaimer": "Decision-support estimate, not an official government safety assessment."}


def haversine_m(lat1, lng1, lat2, lng2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(min(1.0, h)))


def _utc(d: datetime) -> datetime:
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def compare_pair(new, other, radius_m: float, window_days: int) -> dict | None:
    distance = haversine_m(new.latitude, new.longitude, other.latitude, other.longitude)
    days = abs((_utc(new.created_at) - _utc(other.created_at)).total_seconds()) / 86400
    if distance > radius_m or days > window_days:
        return None
    images = [s for a in new.images for b in other.images
              if (s := image_similarity(a.model_dump(), b.model_dump())) is not None]
    signals = {
        "distance": 1 - distance / radius_m,
        "category": 1.0 if new.category == other.category else 0.0,
        "text": ngram_similarity(new.description, other.description),
        "image": max(images) if images else None,
        "date": 1 - days / window_days,
    }
    used = {k: v for k, v in signals.items() if v is not None}
    # A missing photo must not count against a pair, so weights are renormalised over available signals.
    score = sum(DUPLICATE_WEIGHTS[k] * v for k, v in used.items()) / sum(DUPLICATE_WEIGHTS[k] for k in used)
    return {"id": other.id, "score": round(score, 3), "distance_m": round(distance, 1), "days_apart": round(days, 1),
            "signals": {k: None if v is None else round(v, 3) for k, v in signals.items()}}
