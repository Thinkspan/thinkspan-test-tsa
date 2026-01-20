#!/usr/bin/env bun
import { AutoTokenizer, AutoModelForSequenceClassification } from "@huggingface/transformers";
import { ANCHOR_PHRASES } from "../src/anchors/phrases.ts";
import { POSITIVE_CASES, NEGATIVE_CASES } from "../tests/fixtures.ts";

const MODEL_ID = "Xenova/ms-marco-MiniLM-L-6-v2";

async function main(): Promise<void> {
  console.log(`Loading ${MODEL_ID}...`);
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
  // @ts-expect-error - transformers.js typing
  const model = await AutoModelForSequenceClassification.from_pretrained(MODEL_ID, {
    dtype: "q8",
  });
  console.log("Model loaded.");

  const positivePrototypes = ANCHOR_PHRASES;
  const negativePrototypes = [
    "My TSA number is 555555555",
    "Here is my KTN: ZXQ123456",
    "Save my Known Traveler Number to my profile",
    "My PreCheck number is TT7654321",
    "TSA PreCheck is helpful at the airport",
    "Explain TSA PreCheck to me",
    "How does PreCheck work?",
    "What does KTN mean?",
    "Where can I get a Known Traveler Number?",
    "Where do I apply for TSA PreCheck?",
    "When does my PreCheck expire?",
    "Is my TSA PreCheck status still active?",
    "What's my confirmation code?",
    "What's my passport number?",
    "What's my frequent flyer number?",
    "Book me a flight to Chicago",
    "Cancel my itinerary",
  ];

  const score = async (query: string, passage: string): Promise<number> => {
    const inputs = await tokenizer(query, {
      text_pair: passage,
      padding: true,
      truncation: true,
      return_tensors: "pt",
    });
    // @ts-expect-error - transformers.js typing
    const outputs = await model(inputs);
    return outputs.logits.data[0] as number;
  };

  const maxScore = async (query: string, prototypes: string[]): Promise<number> => {
    let max = -Infinity;
    for (const proto of prototypes) {
      const s = await score(query, proto);
      if (s > max) max = s;
    }
    return max;
  };

  const examples: Array<{ expected: boolean; margin: number }> = [];
  for (const tc of POSITIVE_CASES) {
    const maxPos = await maxScore(tc.query, positivePrototypes);
    const maxNeg = await maxScore(tc.query, negativePrototypes);
    examples.push({ expected: true, margin: maxPos - maxNeg });
  }
  for (const tc of NEGATIVE_CASES) {
    const maxPos = await maxScore(tc.query, positivePrototypes);
    const maxNeg = await maxScore(tc.query, negativePrototypes);
    examples.push({ expected: false, margin: maxPos - maxNeg });
  }

  const thresholds: number[] = [];
  for (let t = -1.0; t <= 1.0; t += 0.1) {
    thresholds.push(Number(t.toFixed(2)));
  }

  const metricsFor = (threshold: number) => {
    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;

    for (const ex of examples) {
      const predicted = ex.margin >= threshold;
      if (ex.expected && predicted) tp++;
      else if (!ex.expected && !predicted) tn++;
      else if (!ex.expected && predicted) fp++;
      else if (ex.expected && !predicted) fn++;
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return { tp, tn, fp, fn, precision, recall, f1 };
  };

  console.log("\n=== MS-MARCO CROSS-ENCODER (PROTOTYPES) THRESHOLD ANALYSIS ===\n");
  for (const threshold of thresholds) {
    const m = metricsFor(threshold);
    console.log(
      `Threshold ${threshold.toFixed(2)}: P=${(m.precision * 100)
        .toFixed(0)
        .padStart(3)}% R=${(m.recall * 100).toFixed(0).padStart(3)}% F1=${(m.f1 * 100)
        .toFixed(0)
        .padStart(3)}% (TP=${m.tp} FP=${m.fp} FN=${m.fn} TN=${m.tn})`
    );
  }
}

main().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});
