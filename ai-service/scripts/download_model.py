"""Download the CLIP ViT-B/32 image encoder (about 85 MB) and verify its checksum.

Source: huggingface.co/Xenova/clip-vit-base-patch32 (ONNX export of OpenAI CLIP), pinned revision.
"""
import hashlib
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import config  # noqa: E402

REPO = "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/"
SHA256 = "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299"


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while chunk := f.read(1 << 20):
            h.update(chunk)
    return h.hexdigest()


def main():
    target = config.VISION_MODEL_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and digest(target) == SHA256:
        return print("Model already installed:", target)
    tmp = target.with_suffix(".part")
    with httpx.stream("GET", REPO + "onnx/vision_model_quantized.onnx", follow_redirects=True, timeout=60) as r:
        r.raise_for_status()
        total, done = int(r.headers.get("content-length", 0)), 0
        with tmp.open("wb") as f:
            for chunk in r.iter_bytes(1 << 20):
                f.write(chunk)
                done += len(chunk)
                print(f"\rDownloading {done / 1e6:.0f} / {total / 1e6:.0f} MB", end="")
    if digest(tmp) != SHA256:
        tmp.unlink()
        sys.exit("\nChecksum mismatch. The download was discarded; please try again.")
    tmp.replace(target)
    print("\nModel installed:", target)


if __name__ == "__main__":
    main()
