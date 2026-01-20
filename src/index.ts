// Main library entry point
export {
  TSAIntentClassifier,
  type ClassificationResult,
  type ClassifierOptions,
  type DetailedClassificationResult,
} from "./classifier/index.ts";

export { Embedder } from "./classifier/embedder.ts";

export {
  cosineSimilarity,
  maxSimilarity,
  averageSimilarity,
  topKSimilarity,
  type MaxSimilarityResult,
} from "./classifier/similarity.ts";

export { ANCHOR_PHRASES } from "./anchors/phrases.ts";
export { NEGATIVE_ANCHOR_PHRASES } from "./anchors/negative-phrases.ts";
