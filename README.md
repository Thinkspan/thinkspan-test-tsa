# TSA Number Request Intent Classifier

Detects when a user is **explicitly requesting their TSA PreCheck / Known Traveler Number (KTN)**, not just talking about TSA or providing a number. This is a lightweight intent classifier built around embedding similarity with an optional negative-anchor gate and small rules.

This repo is built to run on-device and keep inference fast and small, while still separating tricky cases like:

- "What's my TSA number?" -> POSITIVE
- "My TSA number is 123456789" -> NEGATIVE (providing, not asking)
- "What does KTN stand for?" -> NEGATIVE (definition)

## Requirements

- Bun (tested with recent versions)
- Network access on first run (model weights downloaded via `@huggingface/transformers`)
- CPU inference by default

## Quick Start

Install dependencies (already present if `node_modules` exists):

```bash
bun install
```

Run the CLI interactively:

```bash
bun src/cli/index.ts
```

Classify a single query:

```bash
bun src/cli/index.ts --query "What's my TSA number?"
```

Generate and save anchor embeddings (faster startup afterward):

```bash
bun scripts/generate-embeddings.ts
```

Run tests:

```bash
bun test
```

## Entry Points

### Library
- `src/index.ts` exports the classifier, embedder, similarity utilities, and anchor sets.
- `src/classifier/index.ts` contains the main `TSAIntentClassifier`.
- `src/classifier/embedder.ts` wraps the EmbeddingGemma ONNX model.
- `src/classifier/similarity.ts` contains cosine similarity helpers.

### CLI
- `src/cli/index.ts` provides a simple CLI with query, file, and interactive modes.

### Scripts
- `scripts/generate-embeddings.ts` pre-computes and saves anchor embeddings to `src/anchors/embeddings.json`.
- `scripts/analyze-scores.ts` evaluates score distributions and thresholds for the bi-encoder.
- `scripts/analyze-threshold.ts` shows false positives/negatives at a fixed threshold.
- `scripts/analyze-cross-encoder-msmarco.ts` evaluates an MS-MARCO cross-encoder prototype reranker (experimental).
- `scripts/test-cross-encoder.ts` quick cross-encoder sanity check (experimental).
- `scripts/test-cross-encoder-full.ts` full cross-encoder evaluation (experimental).

## Core Approach (Bi-Encoder)

The default classifier uses **EmbeddingGemma** embeddings and compares the user message against a set of **positive anchor phrases**.

Baseline logic:

1. Embed the user message.
2. Compute max cosine similarity vs positive anchors.
3. If max similarity >= threshold -> POSITIVE.

### Improved Logic (Negative Anchors + Rules)

To reduce false positives (definitions, applications, or providing a number), the classifier optionally compares against **negative anchor phrases** and applies small rules:

- Compute max similarity vs negative anchors.
- Require `maxPos - maxNeg >= negativeMargin`.
- Reject when the message is **providing/storing a number** (e.g., `"my KTN is 123"`).
- Allow a **booking override** for cases like `"add my KTN to this booking"`.

These additions significantly improved fixture accuracy without changing models.

### Configuration Options

`TSAIntentClassifier` accepts:

- `threshold` (default `0.75`)
- `negativeMargin` (default `0.0`)
- `useNegativeAnchors` (default `true`)
- `negativeAnchors` (override the default negative phrase set)
- `enableRules` (default `true`)

Example:

```ts
import { TSAIntentClassifier } from "./src/classifier/index.ts";

const classifier = new TSAIntentClassifier({
  threshold: 0.75,
  negativeMargin: 0.0,
  useNegativeAnchors: true,
  enableRules: true,
});

await classifier.initialize();
const result = await classifier.classify("What's my TSA number?");
console.log(result);
```

## Anchors

- Positive anchors: `src/anchors/phrases.ts`
- Negative anchors: `src/anchors/negative-phrases.ts`
- Precomputed embeddings (optional): `src/anchors/embeddings.json`

If `embeddings.json` exists, the classifier loads it. Otherwise it computes embeddings at startup.

## CLI Usage

```bash
bun src/cli/index.ts --query "What's my KTN?"
```

Flags:

- `--query <text>` classify a single query
- `--file <path>` classify lines from a file
- `--threshold <number>` override threshold
- `--detailed` show top matches + avg similarity
- `--interactive` run in interactive mode

## Tests

Tests live in `tests/` and use real model inference. Expect longer runtimes on first run due to model downloads.

```bash
bun test
```

## Appendix: Approaches Tried

This project experimented with multiple approaches using the **same model family** (no fine-tuning).

1) **Bi-encoder with positive anchors only**
   - Simple max similarity against positive examples.
   - Works but produces false positives on definitions, applications, and other-number requests.

2) **Bi-encoder with negative anchors + rules (current best)**
   - Adds negative anchors and a small rule layer to reject "providing/storing number" messages.
   - Adds a booking-context override for requests like "add my KTN to this booking".
   - Achieves the strongest results on fixtures without changing models.

3) **Cross-encoder (MS-MARCO)**
   - Prototype reranking with query/passage scoring.
   - Did not outperform the bi-encoder on fixtures; kept as experimental.

4) **Cross-encoder (NLI models)**
   - Tried NLI entailment scoring with hypothesis prompts.
   - Underperformed compared to the bi-encoder.
