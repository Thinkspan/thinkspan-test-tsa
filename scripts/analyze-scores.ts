import { TSAIntentClassifier } from "../src/classifier/index.ts";
import { POSITIVE_CASES, NEGATIVE_CASES } from "../tests/fixtures.ts";

const classifier = new TSAIntentClassifier();
await classifier.initialize();

console.log("\n=== POSITIVE CASES (should be high scores) ===\n");
const posScores: number[] = [];
for (const tc of POSITIVE_CASES) {
  const result = await classifier.classify(tc.query);
  posScores.push(result.confidence);
  console.log(`${result.confidence.toFixed(3)} | ${tc.query}`);
}

console.log("\n=== NEGATIVE CASES (should be low scores) ===\n");
const negScores: number[] = [];
for (const tc of NEGATIVE_CASES) {
  const result = await classifier.classify(tc.query);
  negScores.push(result.confidence);
  const marker = result.confidence >= 0.75 ? "FP" : "OK";
  console.log(`${result.confidence.toFixed(3)} [${marker}] | ${tc.query}`);
}

console.log("\n=== SCORE DISTRIBUTION ===\n");
const posMin = Math.min(...posScores).toFixed(3);
const posMax = Math.max(...posScores).toFixed(3);
const posAvg = (posScores.reduce((a, b) => a + b) / posScores.length).toFixed(3);
const negMin = Math.min(...negScores).toFixed(3);
const negMax = Math.max(...negScores).toFixed(3);
const negAvg = (negScores.reduce((a, b) => a + b) / negScores.length).toFixed(3);

console.log(`Positive scores: min=${posMin}, max=${posMax}, avg=${posAvg}`);
console.log(`Negative scores: min=${negMin}, max=${negMax}, avg=${negAvg}`);

// Find optimal threshold
console.log("\n=== THRESHOLD ANALYSIS ===\n");
for (const threshold of [0.70, 0.75, 0.80, 0.85, 0.90, 0.95]) {
  const tp = posScores.filter((s) => s >= threshold).length;
  const fn = posScores.filter((s) => s < threshold).length;
  const fp = negScores.filter((s) => s >= threshold).length;
  const tn = negScores.filter((s) => s < threshold).length;
  const precision = tp / (tp + fp) || 0;
  const recall = tp / (tp + fn) || 0;
  const f1 = (2 * precision * recall) / (precision + recall) || 0;
  console.log(
    `Threshold ${threshold.toFixed(2)}: P=${(precision * 100).toFixed(0).padStart(3)}% R=${(recall * 100).toFixed(0).padStart(3)}% F1=${(f1 * 100).toFixed(0).padStart(3)}% (TP=${tp} FP=${fp} FN=${fn} TN=${tn})`
  );
}
