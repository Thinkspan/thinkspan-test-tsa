#!/usr/bin/env bun
/**
 * Script to pre-compute and save anchor embeddings.
 *
 * Run with: bun scripts/generate-embeddings.ts
 */

import { writeFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { Embedder } from "../src/classifier/embedder.ts";
import { ANCHOR_PHRASES } from "../src/anchors/phrases.ts";
import { NEGATIVE_ANCHOR_PHRASES } from "../src/anchors/negative-phrases.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = join(__dirname, "../src/anchors/embeddings.json");

async function main() {
  console.log("=== Anchor Embedding Generator ===\n");
  console.log(`Anchor phrases: ${ANCHOR_PHRASES.length}`);
  console.log(`Negative anchor phrases: ${NEGATIVE_ANCHOR_PHRASES.length}`);
  console.log(`Output path: ${OUTPUT_PATH}\n`);

  // Initialize embedder
  const embedder = new Embedder();
  await embedder.initialize();

  // Generate embeddings
  console.log("\nGenerating embeddings for anchor phrases...");
  const startTime = Date.now();

  const embeddings = await embedder.embedBatch(ANCHOR_PHRASES);
  const negativeEmbeddings = await embedder.embedBatch(NEGATIVE_ANCHOR_PHRASES);

  const elapsed = Date.now() - startTime;
  console.log(`Generated ${embeddings.length} embeddings in ${elapsed}ms`);
  console.log(`Average: ${(elapsed / embeddings.length).toFixed(1)}ms per phrase`);

  // Convert to serializable format
  const data = {
    version: "1.0.0",
    model: "onnx-community/embeddinggemma-300m-ONNX",
    quantization: "q8",
    generatedAt: new Date().toISOString(),
    phraseCount: ANCHOR_PHRASES.length,
    negativePhraseCount: NEGATIVE_ANCHOR_PHRASES.length,
    embeddingDimension: embeddings[0].length,
    phrases: ANCHOR_PHRASES,
    negativePhrases: NEGATIVE_ANCHOR_PHRASES,
    embeddings: embeddings.map((emb) => Array.from(emb)),
    negativeEmbeddings: negativeEmbeddings.map((emb) => Array.from(emb)),
  };

  // Save to file
  console.log("\nSaving embeddings to file...");
  await writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2));
  console.log(`Saved to: ${OUTPUT_PATH}`);

  // Print some stats
  console.log("\n=== Embedding Statistics ===");
  console.log(`Dimension: ${embeddings[0].length}`);
  console.log(`Total size: ${(JSON.stringify(data).length / 1024).toFixed(1)} KB`);

  console.log("\nDone!");
}

main().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});
