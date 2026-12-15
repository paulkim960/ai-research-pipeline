# AI Research Pipeline

**[Explore the selection](https://paulkim960.github.io/ai-research-pipeline/)** · [Read the Korean briefing](https://paulkim960.github.io/ai-research-pipeline/#brief) · [Inspect the model scores](scores.json)

A power delay at an AI campus sounds relevant to an infrastructure briefing. Why did it disappear? Replay a local language model’s scores on 12 fictional headlines, change two editorial rules and trace each Korean item to its English source.

[![Twelve fictional headlines become nine unique stories, six meet the threshold, and three enter the briefing.](docs/preview.jpg)](https://paulkim960.github.io/ai-research-pipeline/)

<details>
<summary>View the mobile layout</summary>

<img src="docs/mobile.jpg" width="320" alt="Selection steps and a Korean briefing in a single column on a phone.">

</details>

## Follow the missing story

Choose **Low score** in the headline filter and open **N11**. The model gave it 55 points. Choose **All decisions** again and look on the second page as you change the rules.

| Minimum score | Stories per publisher | N11 | Briefing size |
| ---: | ---: | --- | ---: |
| 65 | 1 | Falls below the cutoff | 3 |
| 55 | 1 | Passes the cutoff, but N02 already takes the Grid Post slot | 3 |
| 55 | 2 | Joins the briefing | 6 |

More than one rule can hide a useful story. Lowering the threshold alone leaves the brief unchanged. A very low threshold also lets unrelated local news through.

## From headlines to a Korean briefing

1. **Load.** The [sample feed](articles.json) contains 12 fictional records from four invented publishers, in arrival order. Each has an ID, headline, timestamp in Korea Standard Time and a prewritten Korean summary.
2. **Deduplicate.** Within each publisher, keep the first instance of a title after folding case, normalizing whitespace and trimming final sentence punctuation. Different publishers may cover the same event. The matcher does not infer semantic similarity.
3. **Filter and rank.** Keep unique stories at or above the minimum score. Rank by descending score and break ties by arrival order. Apply the publisher limit in that order.
4. **Assemble.** Select the corresponding Korean summaries. Click an item to inspect its original headline and rank. Copy the brief or download it as Markdown with the source list.

[![Korean briefing and the English headline behind the selected item, with its score and final rank.](docs/brief.jpg)](https://paulkim960.github.io/ai-research-pipeline/#brief)

## What the model does

[Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) scored each unmodified English headline locally. The [script](reproduce.py) asks whether it is relevant to digital asset markets or AI computing infrastructure. It compares the next-token logits for `Yes` and `No` without sampling an answer. The display scale is `round(100 / (1 + exp(-(Yes - No) / 2)))`, where Yes and No stand for those two logits.

The scores are uncalibrated. A period at the end of the headline changes the score from 75 on N02 to 71 on N07. Both appear in the saved results, but only N02 enters selection. The model does not verify facts or translate the articles. The browser replays the stored scores and runs the [selection rules](select.mjs) locally. There is no live news feed or external AI request.

## Replay four RSS feeds offline

With Node.js 18+ and Python 3 available as `python3`, run either command from the repository root.

```sh
node replay.mjs
node replay.mjs 55 2 > morning-brief.md
```

The first command prints the default three-item briefing. The second saves six items with a 55-point minimum and two stories per publisher. The [RSS reader](rss.py) merges [four fictional feeds](feeds/) by publication time. The [CLI](replay.mjs) checks every record against the browser snapshot and verifies its checksum against the saved scoring run before applying the same selection and export functions. This replay uses local files only.

## Run locally

From the repository root, use Python 3 to serve the static files and Node.js 18 or later to run the tests. No additional dependencies are needed for either step.

```sh
node --test select.test.mjs replay.test.mjs
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8000/). The tests cover the feed checksum, score calculation, matching, ranking, export and all 404 combinations of threshold and publisher limit in the interface.

## Reproduce the scores

This optional step needs a Python environment with llama-cpp-python. Installation may require a C++ toolchain. Run from the project directory with the pinned Q4_K_M weights.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install llama-cpp-python==0.3.38
curl -fL 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf' -o qwen.gguf
python reproduce.py qwen.gguf --output rerun.json
diff -u scores.json rerun.json
```

The script checks the model SHA-256 before loading it. The output includes the input checksum, prompt, model version, logit margins and scores. Different builds and hardware can produce small numerical differences. The demo continues to use the original `scores.json`.
