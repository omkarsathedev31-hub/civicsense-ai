"""Image intelligence.

Recognition: CLIP ViT-B/32 (a real pretrained network, ONNX, runs on the CPU), used zero-shot:
the image embedding is compared with stored embeddings of the text prompts in categories.py.
OpenCV is used only for decoding, quality checks and before/after comparison, never as a "classifier".

To plug in your own trained model, implement ImageClassifier and return it from get_classifier().
"""
import json
import logging
import threading
from contextlib import nullcontext
from functools import lru_cache, wraps
from typing import Protocol

import cv2
import numpy as np

from . import config

log = logging.getLogger("civicsense.vision")
_MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32)
_STD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)


class ImageClassifier(Protocol):
    name: str

    def embed(self, bgr: np.ndarray) -> np.ndarray: ...
    def classify(self, embedding: np.ndarray) -> dict[str, float]: ...


class InvalidImage(ValueError):
    pass


# On small servers photos are processed one after another, so several users cannot exhaust the memory.
_gate = threading.RLock() if config.LOW_MEMORY else nullcontext()


def one_at_a_time(fn):
    @wraps(fn)
    def run(*args, **kwargs):
        with _gate:
            return fn(*args, **kwargs)
    return run


def decode(data: bytes) -> np.ndarray:
    if not data:
        raise InvalidImage("The image is empty")
    if len(data) > config.MAX_IMAGE_BYTES:
        raise InvalidImage("The image is larger than 8 MB")
    try:
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    except cv2.error:
        img = None
    if img is None:
        raise InvalidImage("The file is not a readable image")
    if img.shape[0] * img.shape[1] > config.MAX_IMAGE_PIXELS:
        raise InvalidImage("The image has too many pixels")
    if min(img.shape[:2]) < 32:
        raise InvalidImage("The image is too small (minimum 32 x 32)")
    return img


class ClipZeroShot:
    name = "clip-vit-b32-zero-shot"

    def __init__(self):
        import onnxruntime as ort
        options = ort.SessionOptions()
        if config.LOW_MEMORY:
            options.intra_op_num_threads = 1
            options.enable_cpu_mem_arena = False
            cv2.setNumThreads(1)
        self.session = ort.InferenceSession(str(config.VISION_MODEL_PATH), options, providers=["CPUExecutionProvider"])
        labels = json.loads(config.LABEL_EMBEDDINGS_PATH.read_text(encoding="utf-8"))["labels"]
        self.codes = list(labels)
        self.text = np.array([labels[c] for c in self.codes], np.float32)

    def embed(self, bgr: np.ndarray) -> np.ndarray:
        h, w = bgr.shape[:2]
        s = 224 / min(h, w)
        interp = cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC
        img = cv2.resize(bgr, (max(224, round(w * s)), max(224, round(h * s))), interpolation=interp)
        y, x = (img.shape[0] - 224) // 2, (img.shape[1] - 224) // 2
        rgb = img[y:y + 224, x:x + 224, ::-1].astype(np.float32) / 255
        tensor = ((rgb - _MEAN) / _STD).transpose(2, 0, 1)[None]
        e = self.session.run(None, {"pixel_values": tensor})[0][0]
        return e / np.linalg.norm(e)

    def classify(self, embedding: np.ndarray) -> dict[str, float]:
        logits = 100 * self.text @ embedding  # 100 = CLIP's trained logit scale
        p = np.exp(logits - logits.max())
        p /= p.sum()
        return {c: round(float(v), 4) for c, v in zip(self.codes, p)}


@lru_cache(maxsize=1)
def get_classifier() -> ImageClassifier | None:
    """The active model, or None when the weights have not been downloaded."""
    if not config.VISION_MODEL_PATH.exists() or not config.LABEL_EMBEDDINGS_PATH.exists():
        log.warning("Image model not found. Run: python scripts/download_model.py")
        return None
    try:
        return ClipZeroShot()
    except Exception:
        log.exception("Image model could not be loaded")
        return None


def quality(bgr: np.ndarray) -> dict:
    grey = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    s = 640 / max(grey.shape)
    if s < 1:
        grey = cv2.resize(grey, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    sharp, bright = float(cv2.Laplacian(grey, cv2.CV_64F).var()), float(grey.mean())
    warnings = []
    if sharp < 40:
        warnings.append("The photo looks blurred")
    if bright < 40:
        warnings.append("The photo is very dark")
    elif bright > 225:
        warnings.append("The photo is overexposed")
    return {"sharpness": round(sharp, 1), "brightness": round(bright, 1), "warnings": warnings}


def phash(bgr: np.ndarray) -> str:
    """64-bit perceptual hash (DCT), hex encoded."""
    grey = cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY), (32, 32), interpolation=cv2.INTER_AREA)
    d = cv2.dct(grey.astype(np.float32))[:8, :8].flatten()
    bits = d > np.median(d[1:])
    return f"{int(''.join('1' if b else '0' for b in bits), 2):016x}"


@one_at_a_time
def analyse(data: bytes) -> dict:
    img = decode(data)
    out = {"quality": quality(img), "phash": phash(img), "embedding": None, "category": None, "confidence": 0.0,
           "scores": {}, "is_civic_issue": None}
    clf = get_classifier()
    if clf is None:
        return out | {"method": "fallback:opencv-quality-only", "model_available": False,
                      "note": "Development fallback: no trained image model is installed, so no category was predicted. "
                              "Run scripts/download_model.py."}
    emb = clf.embed(img)
    scores = clf.classify(emb)
    best = max(scores, key=scores.get)
    related = best != "UNRELATED"
    return out | {"embedding": [round(float(v), 5) for v in emb], "scores": scores,
                  "category": best if related and scores[best] >= 0.4 else None,
                  "confidence": scores[best] if related else 0.0, "is_civic_issue": related,
                  "method": f"model:{clf.name}", "model_available": True,
                  "note": "Zero-shot prediction from a general-purpose model. Please confirm it."}


def image_similarity(a: dict, b: dict) -> float | None:
    """Best similarity of two {phash, embedding} fingerprints in 0..1, or None if not comparable."""
    values = []
    if a.get("phash") and b.get("phash"):
        distance = (int(a["phash"], 16) ^ int(b["phash"], 16)).bit_count()
        values.append(max(0.0, 1 - distance / 32))
    if a.get("embedding") and b.get("embedding"):
        x, y = np.array(a["embedding"]), np.array(b["embedding"])
        if x.shape == y.shape:
            cos = float(x @ y / (np.linalg.norm(x) * np.linalg.norm(y) + 1e-9))
            # Unrelated street photos commonly score 0.5-0.7 in CLIP space, so rescale 0.7..1 to 0..1.
            values.append(min(1.0, max(0.0, (cos - 0.7) / 0.3)))
    return round(max(values), 3) if values else None


def _ssim(a: np.ndarray, b: np.ndarray) -> float:
    a, b = a.astype(np.float64), b.astype(np.float64)
    def g(x): return cv2.GaussianBlur(x, (11, 11), 1.5)
    ma, mb = g(a), g(b)
    va, vb, cov = g(a * a) - ma ** 2, g(b * b) - mb ** 2, g(a * b) - ma * mb
    c1, c2 = 6.5025, 58.5225
    return float((((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma ** 2 + mb ** 2 + c1) * (va + vb + c2))).mean())


def _homography(a: np.ndarray, b: np.ndarray):
    """ORB + RANSAC. Returns (matrix mapping a to b, inlier count)."""
    orb = cv2.ORB_create(1200)
    ka, da = orb.detectAndCompute(a, None)
    kb, db = orb.detectAndCompute(b, None)
    if da is None or db is None or len(ka) < 12 or len(kb) < 12:
        return None, 0
    pairs = cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(da, db, k=2)
    good = [p[0] for p in pairs if len(p) == 2 and p[0].distance < 0.75 * p[1].distance]
    if len(good) < 12:
        return None, 0
    src = np.float32([ka[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    dst = np.float32([kb[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    matrix, mask = cv2.findHomography(src, dst, cv2.RANSAC, 5.0)
    return (matrix, int(mask.sum())) if matrix is not None else (None, 0)


@one_at_a_time
def compare(before: bytes, after: bytes, category: str | None) -> dict:
    """Describe the visual change. Deliberately never returns a 'repaired' verdict."""
    a, b = decode(before), decode(after)
    size = (512, 512)
    ga, gb = (cv2.cvtColor(cv2.resize(i, size, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for i in (a, b))
    matrix, inliers = _homography(ga, gb)
    aligned = matrix is not None and inliers >= 15
    ssim = _ssim(cv2.warpPerspective(ga, matrix, size, borderMode=cv2.BORDER_REPLICATE) if aligned else ga, gb)
    ha, hb = (cv2.calcHist([cv2.cvtColor(i, cv2.COLOR_BGR2HSV)], [0, 1], None, [30, 32], [0, 180, 0, 256]) for i in (a, b))
    hist = float(cv2.compareHist(cv2.normalize(ha, None), cv2.normalize(hb, None), cv2.HISTCMP_CORREL))
    clf, semantic, p_before, p_after = get_classifier(), None, None, None
    if clf:
        ea, eb = clf.embed(a), clf.embed(b)
        semantic = round(float(ea @ eb), 3)
        if category in clf.classify(ea):
            p_before, p_after = clf.classify(ea)[category], clf.classify(eb)[category]
    near_identical = ssim > 0.95 or (int(phash(a), 16) ^ int(phash(b), 16)).bit_count() <= 2 and ssim > 0.85
    if near_identical:
        verdict, text = "LITTLE_OR_NO_CHANGE", "The two photos are almost identical. The same photo may have been uploaded twice."
    elif aligned or (semantic is not None and semantic >= 0.75):
        verdict = "VISIBLE_CHANGE"
        text = "The photos appear related and there is a visible difference between them."
    else:
        verdict = "SCENE_MATCH_UNCERTAIN"
        text = "The photos could not be matched to the same place. They may show different scenes or angles."
    if verdict != "LITTLE_OR_NO_CHANGE" and p_before is not None and p_before >= 0.4:
        text += (" The reported issue is less evident in the after photo." if p_after < p_before * 0.5
                 else " The image model still sees signs of the reported issue in the after photo.")
    return {"assessment": verdict, "explanation": text, "aligned": aligned, "matching_points": inliers,
            "structural_similarity": round(ssim, 3), "colour_similarity": round(hist, 3), "semantic_similarity": semantic,
            "issue_probability_before": p_before, "issue_probability_after": p_after,
            "method": "opencv-orb-ssim" + (f"+{clf.name}" if clf else ""), "requires_human_confirmation": True,
            "disclaimer": "This measures visual change only. It does not prove that the repair succeeded."}
