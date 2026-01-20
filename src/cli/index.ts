#!/usr/bin/env bun
import { Command } from "commander";
import { createInterface } from "readline";
import { readFile } from "fs/promises";
import { TSAIntentClassifier } from "../classifier/index.ts";

const program = new Command();

program
  .name("tsa-classifier")
  .description("TSA Number Request Intent Classifier")
  .version("1.0.0")
  .option("-q, --query <text>", "Classify a single query")
  .option("-f, --file <path>", "Classify queries from a file (one per line)")
  .option("-t, --threshold <number>", "Classification threshold (0-1)", "0.75")
  .option("-d, --detailed", "Show detailed classification results")
  .option("-i, --interactive", "Run in interactive mode");

async function main() {
  program.parse();
  const opts = program.opts();

  const threshold = parseFloat(opts.threshold);
  if (isNaN(threshold) || threshold < 0 || threshold > 1) {
    console.error("Error: Threshold must be a number between 0 and 1");
    process.exit(1);
  }

  const classifier = new TSAIntentClassifier({ threshold });
  await classifier.initialize();

  if (opts.query) {
    // Single query mode
    await classifyQuery(classifier, opts.query, opts.detailed);
  } else if (opts.file) {
    // Batch file mode
    await classifyFile(classifier, opts.file, opts.detailed);
  } else if (opts.interactive) {
    // Interactive mode
    await interactiveMode(classifier, opts.detailed);
  } else {
    // Default to interactive mode
    await interactiveMode(classifier, opts.detailed);
  }
}

async function classifyQuery(
  classifier: TSAIntentClassifier,
  query: string,
  detailed: boolean
): Promise<void> {
  if (detailed) {
    const result = await classifier.classifyDetailed(query);
    console.log("\n--- Classification Result ---");
    console.log(`Query: "${query}"`);
    console.log(`Is Positive: ${result.isPositive}`);
    console.log(`Confidence: ${result.confidence.toFixed(4)}`);
    console.log(`Best Match: "${result.matchedAnchor}"`);
    console.log(`Average Similarity: ${result.avgSimilarity.toFixed(4)}`);
    console.log("\nTop 5 Matches:");
    result.topMatches.forEach((match, i) => {
      console.log(`  ${i + 1}. "${match.phrase}" (${match.score.toFixed(4)})`);
    });
  } else {
    const result = await classifier.classify(query);
    console.log(JSON.stringify(result, null, 2));
  }
}

async function classifyFile(
  classifier: TSAIntentClassifier,
  filePath: string,
  detailed: boolean
): Promise<void> {
  const content = await readFile(filePath, "utf-8");
  const queries = content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));

  console.log(`Processing ${queries.length} queries from ${filePath}\n`);

  const results: Array<{
    query: string;
    isPositive: boolean;
    confidence: number;
    matchedAnchor?: string;
  }> = [];

  for (const query of queries) {
    const result = await classifier.classify(query);
    results.push({
      query,
      isPositive: result.isPositive,
      confidence: result.confidence,
      matchedAnchor: result.matchedAnchor,
    });

    const status = result.isPositive ? "✓ POSITIVE" : "✗ NEGATIVE";
    console.log(
      `${status} (${result.confidence.toFixed(3)}): "${query}"`
    );
  }

  // Summary
  const positives = results.filter((r) => r.isPositive).length;
  const negatives = results.length - positives;
  console.log("\n--- Summary ---");
  console.log(`Total: ${results.length}`);
  console.log(`Positive: ${positives}`);
  console.log(`Negative: ${negatives}`);
}

async function interactiveMode(
  classifier: TSAIntentClassifier,
  detailed: boolean
): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("\n=== TSA Intent Classifier - Interactive Mode ===");
  console.log(`Threshold: ${classifier.getThreshold()}`);
  console.log(`Anchor phrases: ${classifier.getAnchorCount()}`);
  console.log('Type a message to classify, or "quit" to exit.\n');

  const prompt = () => {
    rl.question("> ", async (input) => {
      const query = input.trim();

      if (query.toLowerCase() === "quit" || query.toLowerCase() === "exit") {
        console.log("Goodbye!");
        rl.close();
        return;
      }

      if (query.length === 0) {
        prompt();
        return;
      }

      // Handle threshold change
      if (query.startsWith(":threshold ")) {
        const newThreshold = parseFloat(query.slice(11));
        if (!isNaN(newThreshold) && newThreshold >= 0 && newThreshold <= 1) {
          classifier.setThreshold(newThreshold);
          console.log(`Threshold set to ${newThreshold}`);
        } else {
          console.log("Invalid threshold. Must be between 0 and 1.");
        }
        prompt();
        return;
      }

      await classifyQuery(classifier, query, detailed);
      console.log("");
      prompt();
    });
  };

  prompt();
}

main().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});
