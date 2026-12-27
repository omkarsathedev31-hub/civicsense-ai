"""CivicSense AI intelligence service."""
import hmac
import logging
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

from . import config, gemini, scoring, text_intel, vision
from .categories import CATEGORIES
from .schemas import DuplicateRequest, PriorityRequest, SummariseRequest

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("civicsense")


def require_token(x_service_token: Annotated[str, Header()] = ""):
    if not config.SERVICE_TOKEN:
        raise HTTPException(503, "AI_SERVICE_TOKEN is not configured on the AI service")
    if not hmac.compare_digest(x_service_token.encode(), config.SERVICE_TOKEN.encode()):
        raise HTTPException(401, "Invalid service token")


app = FastAPI(title="CivicSense AI service", version="1.0.0")
secured = [Depends(require_token)]


@app.exception_handler(vision.InvalidImage)
def invalid_image(_: Request, exc: vision.InvalidImage):
    return JSONResponse({"detail": str(exc)}, status_code=422)


@app.exception_handler(Exception)
def unexpected(_: Request, exc: Exception):
    log.error("Unhandled error", exc_info=exc)
    return JSONResponse({"detail": "Internal AI service error"}, status_code=500)


@app.get("/health")
def health():
    clf = vision.get_classifier()
    return {"status": "ok", "gemini_configured": gemini.available(), "image_model": clf.name if clf else None}


def read_upload(upload: UploadFile) -> bytes:
    return upload.file.read(config.MAX_IMAGE_BYTES + 1)


def analyse_text(title: str, description: str, image: bytes | None = None) -> dict:
    """Gemini first when configured, otherwise (or on failure) the local rules. The method is always reported."""
    warning = None
    if gemini.available():
        try:
            return gemini.analyse_complaint(description, title, image if config.GEMINI_USE_IMAGES else None) | {
                "method": f"gemini:{config.GEMINI_MODEL}", "warning": None}
        except gemini.GeminiError as e:
            warning = f"{e}. Local rules were used instead."
    full = f"{title}. {description}" if title else description
    found, cues = text_intel.classify_text(full), text_intel.text_severity(full)
    return {
        "category": found["category"], "confidence": found["confidence"], "language": text_intel.detect_language(full),
        "summary": text_intel.extractive_summary(description, found["category"], cues["safety_flags"]),
        "translated_description": None, "location_hint": None,
        "severity": text_intel.severity_for(found["category"], cues["severity_adjustment"]),
        "safety_flags": cues["safety_flags"], "matched_terms": found["matched_terms"],
        "method": "fallback:multilingual-keyword-rules", "warning": warning,
    }


def combine(text: dict, image: dict | None) -> tuple[str | None, float, str]:
    t, i = text["category"], image and image["category"]
    if t and i:
        if t == i:
            return t, round(1 - (1 - text["confidence"]) * (1 - image["confidence"]), 3), "Text and photo agree"
        if image["confidence"] > text["confidence"] + 0.25:
            return i, round(image["confidence"] * 0.7, 3), "Text and photo disagree; the photo evidence is stronger"
        return t, round(text["confidence"] * 0.7, 3), "Text and photo disagree; the text was preferred"
    if t:
        return t, text["confidence"], "Based on the text"
    if i:
        return i, image["confidence"], "Based on the photo"
    return None, 0.0, "Not enough evidence to choose a category"


@app.post("/ai/classify", dependencies=secured)
def classify(description: Annotated[str, Form(min_length=3, max_length=5000)],
             title: Annotated[str, Form(max_length=200)] = "", image: Annotated[UploadFile | None, File()] = None):
    data = read_upload(image) if image else None
    img = vision.analyse(data) if data is not None else None
    text = analyse_text(title, description, data)
    category, confidence, basis = combine(text, img)
    dept = CATEGORIES[category]["department"] if category else None
    return {
        "category": category, "category_name": CATEGORIES[category]["name"] if category else None,
        "confidence": confidence, "basis": basis, "suggested_department": dept, "summary": text["summary"],
        "language": text["language"], "language_name": text_intel.LANGUAGES[text["language"]],
        "translated_description": text["translated_description"], "location_hint": text["location_hint"],
        "severity": text["severity"], "safety_flags": text["safety_flags"], "text_method": text["method"],
        "warning": text["warning"], "image": img,
    }


@app.post("/ai/analyze-image", dependencies=secured)
def analyze_image(image: Annotated[UploadFile, File()]):
    return vision.analyse(read_upload(image))


@app.post("/ai/detect-duplicates", dependencies=secured)
def detect_duplicates(req: DuplicateRequest):
    pairs = [p for c in req.candidates if c.id != req.report.id
             and (p := scoring.compare_pair(req.report, c, req.radius_m, req.window_days))]
    pairs.sort(key=lambda p: -p["score"])
    matches = [p for p in pairs if p["score"] >= req.threshold]
    return {"is_likely_duplicate": bool(matches), "matches": matches, "compared": len(pairs), "threshold": req.threshold,
            "weights": scoring.DUPLICATE_WEIGHTS, "note": "Reports are grouped, never deleted."}


@app.post("/ai/calculate-priority", dependencies=secured)
def calculate_priority(req: PriorityRequest):
    return scoring.priority(req.severity, req.report_count, req.location_impact, req.safety_flags, req.hours_unresolved)


@app.post("/ai/summarize", dependencies=secured)
def summarize(req: SummariseRequest):
    r = analyse_text(req.title, req.description)
    return {k: r[k] for k in ("summary", "language", "translated_description", "method", "warning")}


@app.post("/ai/verify-resolution", dependencies=secured)
def verify_resolution(before: Annotated[UploadFile, File()], after: Annotated[UploadFile, File()],
                      category: Annotated[str, Form(max_length=40)] = ""):
    return vision.compare(read_upload(before), read_upload(after), category or None)
