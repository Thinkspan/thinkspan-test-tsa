/**
 * Calculate cosine similarity between two vectors.
 * Assumes vectors are already normalized (which they are from the embedder).
 */
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
  }

  let dotProduct = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
  }

  return dotProduct;
}

export interface MaxSimilarityResult {
  score: number;
  index: number;
}

/**
 * Find the anchor with maximum similarity to the query embedding.
 */
export function maxSimilarity(
  query: Float32Array,
  anchors: Float32Array[]
): MaxSimilarityResult {
  if (anchors.length === 0) {
    throw new Error("No anchor embeddings provided");
  }

  let maxScore = -Infinity;
  let maxIndex = 0;

  for (let i = 0; i < anchors.length; i++) {
    const score = cosineSimilarity(query, anchors[i]);
    if (score > maxScore) {
      maxScore = score;
      maxIndex = i;
    }
  }

  return { score: maxScore, index: maxIndex };
}

/**
 * Calculate average similarity across all anchors.
 * Useful for debugging and analysis.
 */
export function averageSimilarity(
  query: Float32Array,
  anchors: Float32Array[]
): number {
  if (anchors.length === 0) {
    return 0;
  }

  let sum = 0;
  for (const anchor of anchors) {
    sum += cosineSimilarity(query, anchor);
  }

  return sum / anchors.length;
}

/**
 * Get top-k most similar anchors.
 */
export function topKSimilarity(
  query: Float32Array,
  anchors: Float32Array[],
  k: number
): Array<{ score: number; index: number }> {
  const similarities = anchors.map((anchor, index) => ({
    score: cosineSimilarity(query, anchor),
    index,
  }));

  similarities.sort((a, b) => b.score - a.score);

  return similarities.slice(0, k);
}
