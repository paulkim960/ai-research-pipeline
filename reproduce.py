"""Rank fictional headlines using the relative next-token scores of Yes and No."""

import argparse
import hashlib
import json
import math
from pathlib import Path

import llama_cpp

HERE = Path(__file__).resolve().parent
MODEL = "Qwen2.5-0.5B-Instruct Q4_K_M"
SHA = "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path, help="Path to the pinned GGUF weights")
    parser.add_argument("--output", type=Path, default=Path("rerun.json"))
    args = parser.parse_args()
    digest = hashlib.sha256()
    with args.model.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != SHA:
        parser.error("Expected the pinned Qwen Q4_K_M weights")
    model = llama_cpp.Llama(model_path=str(args.model), n_ctx=512, n_threads=4, logits_all=True,
                            n_gpu_layers=0, seed=42, verbose=False)
    inputs = (HERE / DATA).read_bytes()
    record = {
        "model": MODEL,
        "sha256": SHA,
        "llama_cpp_python": llama_cpp.__version__,
        "input_sha256": hashlib.sha256(inputs).hexdigest(),
        "prompt": PROMPT,
        **predict(model, json.loads(inputs)),
    }
    args.output.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n",
                           encoding="utf-8")


DATA = "articles.json"
PROMPT = """Is this headline relevant to digital asset markets or AI computing infrastructure?
Include crypto, Bitcoin funds, stablecoins, data center power and AI chips.
Exclude unrelated sports, entertainment and local events. Answer Yes or No."""


def predict(model, rows):
    def tokens(text):
        return model.tokenize(text.encode("utf-8"), add_bos=False, special=True)

    yes, no = tokens("Yes"), tokens("No")
    if len(yes) != 1 or len(no) != 1:
        raise ValueError("Expected one token per answer")
    scores, margins = {}, {}
    for row in rows:
        text = (f"<|im_start|>system\n{PROMPT}<|im_end|>\n"
                f"<|im_start|>user\n{row['title']}<|im_end|>\n"
                "<|im_start|>assistant\n")
        model.reset()
        model.eval(tokens(text))
        logits = model.scores[model.n_tokens - 1]
        # A display scale, not a calibrated probability. No final label is sampled.
        margin = float(logits[yes[0]]) - float(logits[no[0]])
        scores[row["id"]] = round(100 / (1 + math.exp(-margin / 2)))
        margins[row["id"]] = round(margin, 5)
    return {"scores": scores, "yes_minus_no_logits": margins}


if __name__ == "__main__":
    main()
