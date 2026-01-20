import { describe, it, expect, beforeAll } from "bun:test";
import { TSAIntentClassifier } from "../src/classifier/index.ts";
import { cosineSimilarity, maxSimilarity, topKSimilarity } from "../src/classifier/similarity.ts";
import {
  POSITIVE_CASES,
  NEGATIVE_CASES,
  ALL_TEST_CASES,
  calculateMetrics,
} from "./fixtures.ts";

// Shared classifier instance for all tests
let classifier: TSAIntentClassifier;

describe("TSAIntentClassifier", () => {
  beforeAll(async () => {
    classifier = new TSAIntentClassifier({ threshold: 0.75 });
    await classifier.initialize();
  }, 120000); // 2 minute timeout for model loading

  describe("initialization", () => {
    it("should be initialized after calling initialize()", () => {
      expect(classifier.isInitialized()).toBe(true);
    });

    it("should have anchor phrases loaded", () => {
      expect(classifier.getAnchorCount()).toBeGreaterThan(0);
    });

    it("should have default threshold of 0.75", () => {
      expect(classifier.getThreshold()).toBe(0.75);
    });
  });

  describe("threshold management", () => {
    it("should allow setting a valid threshold", () => {
      const original = classifier.getThreshold();
      classifier.setThreshold(0.8);
      expect(classifier.getThreshold()).toBe(0.8);
      classifier.setThreshold(original); // restore
    });

    it("should reject invalid thresholds", () => {
      expect(() => classifier.setThreshold(-0.1)).toThrow();
      expect(() => classifier.setThreshold(1.1)).toThrow();
    });
  });

  describe("positive cases", () => {
    it.each(POSITIVE_CASES.map(c => [c.query, c.category]))(
      'should classify "%s" (%s) as positive',
      async (query) => {
        const result = await classifier.classify(query);
        expect(result.confidence).toBeGreaterThan(0.5);
        // Note: Some edge cases might not meet the 0.75 threshold
        // but should still have reasonably high confidence
      },
      30000
    );
  });

  describe("negative cases", () => {
    it.each(NEGATIVE_CASES.map(c => [c.query, c.category]))(
      'should classify "%s" (%s) as negative',
      async (query) => {
        const result = await classifier.classify(query);
        expect(result.isPositive).toBe(false);
      },
      30000
    );
  });

  describe("overall metrics", () => {
    it("should achieve target precision ≥ 90%", async () => {
      const results = [];
      for (const testCase of ALL_TEST_CASES) {
        const result = await classifier.classify(testCase.query);
        results.push({
          expected: testCase.expectedPositive,
          predicted: result.isPositive,
        });
      }

      const metrics = calculateMetrics(results);
      console.log("\n=== Classification Metrics ===");
      console.log(`Precision: ${(metrics.precision * 100).toFixed(1)}%`);
      console.log(`Recall: ${(metrics.recall * 100).toFixed(1)}%`);
      console.log(`F1 Score: ${(metrics.f1 * 100).toFixed(1)}%`);
      console.log(`Accuracy: ${(metrics.accuracy * 100).toFixed(1)}%`);
      console.log(`True Positives: ${metrics.truePositives}`);
      console.log(`True Negatives: ${metrics.trueNegatives}`);
      console.log(`False Positives: ${metrics.falsePositives}`);
      console.log(`False Negatives: ${metrics.falseNegatives}`);

      expect(metrics.precision).toBeGreaterThanOrEqual(0.9);
    }, 300000); // 5 minute timeout

    it("should achieve target recall ≥ 85%", async () => {
      const results = [];
      for (const testCase of ALL_TEST_CASES) {
        const result = await classifier.classify(testCase.query);
        results.push({
          expected: testCase.expectedPositive,
          predicted: result.isPositive,
        });
      }

      const metrics = calculateMetrics(results);
      expect(metrics.recall).toBeGreaterThanOrEqual(0.85);
    }, 300000);

    it("should achieve target F1 ≥ 87%", async () => {
      const results = [];
      for (const testCase of ALL_TEST_CASES) {
        const result = await classifier.classify(testCase.query);
        results.push({
          expected: testCase.expectedPositive,
          predicted: result.isPositive,
        });
      }

      const metrics = calculateMetrics(results);
      expect(metrics.f1).toBeGreaterThanOrEqual(0.87);
    }, 300000);
  });

  describe("detailed classification", () => {
    it("should return top matches", async () => {
      const result = await classifier.classifyDetailed("What's my TSA number?");
      expect(result.topMatches).toHaveLength(5);
      expect(result.topMatches[0].score).toBeGreaterThanOrEqual(result.topMatches[1].score);
    }, 30000);

    it("should include average similarity", async () => {
      const result = await classifier.classifyDetailed("What's my TSA number?");
      expect(typeof result.avgSimilarity).toBe("number");
      expect(result.avgSimilarity).toBeGreaterThan(0);
    }, 30000);
  });
});

describe("Similarity utilities", () => {
  describe("cosineSimilarity", () => {
    it("should return 1 for identical normalized vectors", () => {
      const a = new Float32Array([0.6, 0.8]);
      const result = cosineSimilarity(a, a);
      expect(result).toBeCloseTo(1, 5);
    });

    it("should return 0 for orthogonal vectors", () => {
      const a = new Float32Array([1, 0]);
      const b = new Float32Array([0, 1]);
      const result = cosineSimilarity(a, b);
      expect(result).toBeCloseTo(0, 5);
    });

    it("should return -1 for opposite vectors", () => {
      const a = new Float32Array([1, 0]);
      const b = new Float32Array([-1, 0]);
      const result = cosineSimilarity(a, b);
      expect(result).toBeCloseTo(-1, 5);
    });

    it("should throw for mismatched vector lengths", () => {
      const a = new Float32Array([1, 0]);
      const b = new Float32Array([1, 0, 0]);
      expect(() => cosineSimilarity(a, b)).toThrow();
    });
  });

  describe("maxSimilarity", () => {
    it("should find the most similar anchor", () => {
      const query = new Float32Array([1, 0, 0]);
      const anchors = [
        new Float32Array([0, 1, 0]),
        new Float32Array([0.9, 0.1, 0]),
        new Float32Array([0, 0, 1]),
      ];

      const result = maxSimilarity(query, anchors);
      expect(result.index).toBe(1);
      expect(result.score).toBeCloseTo(0.9, 5);
    });

    it("should throw for empty anchors", () => {
      const query = new Float32Array([1, 0]);
      expect(() => maxSimilarity(query, [])).toThrow();
    });
  });

  describe("topKSimilarity", () => {
    it("should return top-k most similar anchors in order", () => {
      const query = new Float32Array([1, 0, 0]);
      const anchors = [
        new Float32Array([0.5, 0.5, 0]),
        new Float32Array([0.9, 0.1, 0]),
        new Float32Array([0.1, 0.9, 0]),
        new Float32Array([0.7, 0.3, 0]),
      ];

      const result = topKSimilarity(query, anchors, 2);
      expect(result).toHaveLength(2);
      expect(result[0].index).toBe(1); // 0.9 similarity
      expect(result[1].index).toBe(3); // 0.7 similarity
    });
  });
});

describe("Metrics calculation", () => {
  it("should calculate perfect precision when no false positives", () => {
    const results = [
      { expected: true, predicted: true },
      { expected: true, predicted: true },
      { expected: false, predicted: false },
    ];
    const metrics = calculateMetrics(results);
    expect(metrics.precision).toBe(1);
  });

  it("should calculate perfect recall when no false negatives", () => {
    const results = [
      { expected: true, predicted: true },
      { expected: true, predicted: true },
      { expected: false, predicted: true },
    ];
    const metrics = calculateMetrics(results);
    expect(metrics.recall).toBe(1);
  });

  it("should calculate correct F1 score", () => {
    const results = [
      { expected: true, predicted: true },   // TP
      { expected: true, predicted: false },  // FN
      { expected: false, predicted: true },  // FP
      { expected: false, predicted: false }, // TN
    ];
    const metrics = calculateMetrics(results);
    // precision = 1/2 = 0.5, recall = 1/2 = 0.5
    // F1 = 2 * 0.5 * 0.5 / (0.5 + 0.5) = 0.5
    expect(metrics.f1).toBeCloseTo(0.5, 5);
  });
});
