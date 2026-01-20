import { CrossEncoderClassifier } from "../src/cross-encoder/index.ts";

const classifier = new CrossEncoderClassifier();
await classifier.initialize();

const testCases = [
  // Should be POSITIVE (asking for TSA number)
  "What's my TSA number?",
  "I need my KTN",
  "Can you look up my Known Traveler Number?",

  // Should be NEGATIVE (providing, asking about, etc.)
  "My TSA number is 123456789",
  "What is TSA PreCheck?",
  "How do I get a Known Traveler Number?",
  "Show me my passport number",
];

console.log("\n=== Cross-Encoder Test ===\n");
for (const query of testCases) {
  const result = await classifier.classify(query);
  const label = result.isPositive ? "POS" : "NEG";
  console.log(
    `[${label}] margin=${result.margin.toFixed(2)} conf=${result.confidence.toFixed(2)} | ${query}`
  );
  if (result.bestPositiveHypothesis) {
    console.log(`  + ${result.bestPositiveHypothesis}`);
  }
  if (result.bestNegativeHypothesis) {
    console.log(`  - ${result.bestNegativeHypothesis}`);
  }
}
