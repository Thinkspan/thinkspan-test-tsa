import { TSAIntentClassifier } from "../src/classifier/index.ts";
import { POSITIVE_CASES, NEGATIVE_CASES } from "../tests/fixtures.ts";

const classifier = new TSAIntentClassifier();
await classifier.initialize();

const THRESHOLD = 0.85;

console.log(`\n=== ANALYSIS AT THRESHOLD ${THRESHOLD} ===\n`);

console.log("FALSE NEGATIVES (positive cases wrongly rejected):\n");
for (const tc of POSITIVE_CASES) {
  const result = await classifier.classify(tc.query);
  if (result.confidence < THRESHOLD) {
    console.log(`  ${result.confidence.toFixed(3)} | ${tc.query}`);
    console.log(`           matched: "${result.matchedAnchor}"`);
  }
}

console.log("\nFALSE POSITIVES (negative cases wrongly accepted):\n");
for (const tc of NEGATIVE_CASES) {
  const result = await classifier.classify(tc.query);
  if (result.confidence >= THRESHOLD) {
    console.log(`  ${result.confidence.toFixed(3)} | ${tc.query} [${tc.category}]`);
    console.log(`           matched: "${result.matchedAnchor}"`);
  }
}
