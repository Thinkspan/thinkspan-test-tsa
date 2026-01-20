import { CrossEncoderClassifier } from "../src/cross-encoder/index.ts";
import { POSITIVE_CASES, NEGATIVE_CASES, calculateMetrics } from "../tests/fixtures.ts";

const classifier = new CrossEncoderClassifier();
const THRESHOLD = classifier.getThreshold();
await classifier.initialize();

console.log(`\n=== TESTING WITH THRESHOLD ${THRESHOLD} ===\n`);

console.log("=== FALSE NEGATIVES (positive wrongly rejected) ===\n");
let fn = 0;
for (const tc of POSITIVE_CASES) {
  const result = await classifier.classify(tc.query);
  if (!result.isPositive) {
    fn++;
    console.log(`  ${result.margin.toFixed(2).padStart(6)} | ${tc.query}`);
    if (result.bestPositiveHypothesis) {
      console.log(`       + ${result.bestPositiveHypothesis}`);
    }
    if (result.bestNegativeHypothesis) {
      console.log(`       - ${result.bestNegativeHypothesis}`);
    }
  }
}
console.log(`\nTotal FN: ${fn}\n`);

console.log("=== FALSE POSITIVES (negative wrongly accepted) ===\n");
let fp = 0;
for (const tc of NEGATIVE_CASES) {
  const result = await classifier.classify(tc.query);
  if (result.isPositive) {
    fp++;
    console.log(`  ${result.margin.toFixed(2).padStart(6)} | ${tc.query}`);
    if (result.bestPositiveHypothesis) {
      console.log(`       + ${result.bestPositiveHypothesis}`);
    }
    if (result.bestNegativeHypothesis) {
      console.log(`       - ${result.bestNegativeHypothesis}`);
    }
  }
}
console.log(`\nTotal FP: ${fp}\n`);

// Calculate full metrics
const results: { expected: boolean; predicted: boolean }[] = [];
for (const tc of POSITIVE_CASES) {
  const r = await classifier.classify(tc.query);
  results.push({ expected: true, predicted: r.isPositive });
}
for (const tc of NEGATIVE_CASES) {
  const r = await classifier.classify(tc.query);
  results.push({ expected: false, predicted: r.isPositive });
}

const metrics = calculateMetrics(results);
console.log("=== METRICS ===");
console.log(`Precision: ${(metrics.precision * 100).toFixed(1)}%`);
console.log(`Recall:    ${(metrics.recall * 100).toFixed(1)}%`);
console.log(`F1:        ${(metrics.f1 * 100).toFixed(1)}%`);
