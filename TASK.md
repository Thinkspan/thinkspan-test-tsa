# TSA Number Request Intent Classifier — Technical Requirements

## Objective

Build a lightweight binary classifier that detects when a user is **explicitly requesting their TSA/KTN number**, as opposed to generally discussing TSA-related topics.

## Problem Statement

Users interact with our system via natural language. We need to identify a specific intent: the user asking for their personal TSA PreCheck number (also called Known Traveler Number / KTN). This classifier must run on edge devices with strict latency and size constraints.

The key challenge is **semantic precision** — we must distinguish between:

| Input | Classification |
|-------|----------------|
| "What's my TSA number?" | ✅ POSITIVE |
| "Can you look up my KTN?" | ✅ POSITIVE |
| "I need my Known Traveler Number for this booking" | ✅ POSITIVE |
| "Where can I find my PreCheck number?" | ✅ POSITIVE |
| "TSA PreCheck makes travel so much easier" | ❌ NEGATIVE |
| "How does TSA screening work?" | ❌ NEGATIVE |
| "My TSA number is 123456789" | ❌ NEGATIVE (user is *providing*, not requesting) |
| "What is a Known Traveler Number?" | ❌ NEGATIVE (asking for definition, not their own) |

## Functional Requirements

1. **Input:** Single user message (string, typically 5-50 tokens)
2. **Output:** Binary classification (positive = user is requesting their TSA/KTN number)
3. **Confidence score:** Return similarity score (0-1) alongside the binary decision
4. **Threshold configurability:** Allow runtime adjustment of classification threshold

## Target Platforms

| Environment | Purpose |
|-------------|---------|
| macOS (Apple Silicon) | Development, prototyping, testing |
| iOS | Production deployment |
| Android | Production deployment |

## Technical Constraints

| Constraint | Requirement |
|------------|-------------|
| Model size | ≤ 200MB (quantized) |
| Inference latency | ≤ 50ms on mobile device |
| Runtime | CoreML (iOS), ONNX Runtime (Android), MLX (macOS dev) |
| Quantization | INT8 or mixed-precision (INT4/INT8) |
| Dependencies | Native ML frameworks only; no Python at inference time |

## Recommended Approach

**Few-shot embedding similarity using Google EmbeddingGemma**

This approach requires no fine-tuning. Instead, we pre-compute embeddings for a curated set of "anchor" phrases representing the target intent, then classify at runtime via cosine similarity.

### Model: EmbeddingGemma-300M

| Spec | Value |
|------|-------|
| Parameters | 308M |
| Embedding dimensions | 768 (truncatable to 256 via MRL) |
| Context length | 2048 tokens |
| Quantized size | ~200MB (INT4/INT8 mixed) |
| Languages | 100+ (English primary for this use case) |
| License | Gemma open license (commercial OK) |
| Source | `google/embeddinggemma-300m` on Hugging Face |

### Why EmbeddingGemma

- **Purpose-built for edge:** Google designed it explicitly for on-device deployment
- **Best-in-class for size:** Highest-ranking open embedding model under 500M params on MTEB
- **Matryoshka Representation Learning (MRL):** Can truncate embeddings from 768 → 512 → 256 → 128 dims to trade accuracy for storage/speed
- **Native ecosystem support:** Already integrated with CoreML, MLX, llama.cpp, LiteRT

### Classification Logic

```
1. Pre-compute embeddings for N anchor phrases (done once, ship with app)
2. At runtime:
   a. Embed user message
   b. Compute max cosine similarity against anchor set
   c. If max_similarity > threshold → POSITIVE
   d. Return (classification, confidence_score)
```

### Anchor Phrase Strategy

Curate 20-50 canonical positive examples covering:
- Direct requests: "What's my TSA number?", "Show me my KTN"
- Indirect requests: "I need my Known Traveler Number", "Where can I find my PreCheck number?"
- Variations: typos, abbreviations, conversational phrasing

Optionally include negative anchors for hard cases (e.g., "My TSA number is...") and use a dual-threshold approach.

## Deliverables

### 1. Model Artifacts

- EmbeddingGemma converted to target formats:
  - CoreML package (.mlpackage) for iOS
  - ONNX model for Android
  - MLX weights for macOS development
- Quantization config (INT4/INT8 mixed precision recommended)
- Tokenizer files

### 2. Anchor Phrase Set

- Curated list of 20-50 positive anchor phrases
- Pre-computed embeddings for each anchor (768-dim or truncated)
- Stored as binary blob or JSON for shipping with app

### 3. Inference Module

- **iOS:** Swift wrapper using CoreML
- **Android:** Kotlin wrapper using ONNX Runtime
- **macOS:** Python reference implementation using MLX (for dev/testing)

Each wrapper should expose:
```
func classifyIntent(userMessage: String) -> (isPositive: Bool, confidence: Float)
```

### 4. Evaluation Report

- Accuracy metrics on held-out test set (precision, recall, F1)
- Latency benchmarks on target devices:
  - iPhone 14/15 (A16/A17 chip)
  - Pixel 7/8 (Tensor G2/G3)
  - MacBook M1/M2/M3
- Model size breakdown by platform
- Threshold tuning analysis (ROC curve, precision-recall curve)
- Error analysis with failure cases

### 5. Test Harness

- macOS CLI tool for rapid iteration on anchor phrases
- Test suite with positive/negative examples
- Script to regenerate anchor embeddings when phrases are updated

## Success Criteria

| Metric | Target |
|--------|--------|
| Precision | ≥ 90% |
| Recall | ≥ 85% |
| F1 Score | ≥ 87% |
| Inference latency (iPhone 14) | ≤ 50ms |
| Inference latency (Pixel 7) | ≤ 75ms |
| App size impact | ≤ 250MB |

Note: Accuracy targets are lower than fine-tuned approach. If these are not met, escalate to fine-tuning path (see Fallback section).

## Fallback: Fine-Tuning Path

If few-shot similarity does not meet accuracy targets:

1. Generate synthetic training data (500+ positive, 1500+ negative examples)
2. Fine-tune EmbeddingGemma or switch to smaller model (e.g., `snowflake-arctic-embed-xs` at 22MB)
3. Re-evaluate latency/accuracy tradeoffs

## Development Phases

### Phase 1: macOS Prototype (1-2 days)
- Set up MLX environment
- Load EmbeddingGemma, verify inference works
- Implement cosine similarity classification
- Curate initial anchor phrases
- Benchmark accuracy on manual test cases

### Phase 2: Anchor Tuning (1-2 days)
- Expand anchor phrase set based on error analysis
- Tune similarity threshold
- Document edge cases and failure modes

### Phase 3: Mobile Deployment (2-3 days)
- Convert model to CoreML and ONNX
- Implement native wrappers (Swift/Kotlin)
- Benchmark latency on physical devices
- Optimize if needed (dimension truncation, batching)

### Phase 4: Integration & Testing (1-2 days)
- Integrate with host application
- End-to-end testing
- Final evaluation report

**Estimated total: 5-9 days**

## Resources

- EmbeddingGemma model: https://huggingface.co/google/embeddinggemma-300m
- Google announcement: https://developers.googleblog.com/en/introducing-embeddinggemma/
- MLX (macOS): https://github.com/ml-explore/mlx
- CoreML Tools: https://coremltools.readme.io/
- ONNX Runtime Mobile: https://onnxruntime.ai/docs/tutorials/mobile/
