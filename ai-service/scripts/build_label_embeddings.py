"""Maintainers only: rebuild app/label_embeddings.json after editing IMAGE_PROMPTS.

Needs text_model_quantized.onnx and tokenizer.json from the same Hugging Face repository:
    python scripts/build_label_embeddings.py <folder containing both files>
"""
import json
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import config  # noqa: E402
from app.categories import IMAGE_PROMPTS  # noqa: E402

folder = Path(sys.argv[1])
tok = Tokenizer.from_file(str(folder / "tokenizer.json"))
text = ort.InferenceSession(str(folder / "text_model_quantized.onnx"))
labels = {}
for code, prompts in IMAGE_PROMPTS.items():
    vecs = []
    for p in prompts:
        e = text.run(None, {"input_ids": np.array([tok.encode(p).ids], np.int64)})[0][0]
        vecs.append(e / np.linalg.norm(e))
    mean = np.mean(vecs, axis=0)
    labels[code] = [round(float(v), 6) for v in mean / np.linalg.norm(mean)]
config.LABEL_EMBEDDINGS_PATH.write_text(json.dumps({"model": "clip-vit-b32", "labels": labels}), encoding="utf-8")
print("Wrote", config.LABEL_EMBEDDINGS_PATH)
