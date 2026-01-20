import { Embedder } from "./embedder.ts";
import { maxSimilarity, topKSimilarity } from "./similarity.ts";
import { ANCHOR_PHRASES } from "../anchors/phrases.ts";
import { NEGATIVE_ANCHOR_PHRASES } from "../anchors/negative-phrases.ts";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const EMBEDDINGS_PATH = join(__dirname, "../anchors/embeddings.json");

const DEFAULT_THRESHOLD = 0.75;
const DEFAULT_NEGATIVE_MARGIN = 0;

export interface ClassificationResult {
  isPositive: boolean;
  confidence: number;
  matchedAnchor?: string;
  matchedIndex?: number;
}

export interface ClassifierOptions {
  threshold?: number;
  negativeMargin?: number;
  useNegativeAnchors?: boolean;
  negativeAnchors?: string[];
  enableRules?: boolean;
}

export interface DetailedClassificationResult extends ClassificationResult {
  topMatches: Array<{
    phrase: string;
    score: number;
  }>;
  avgSimilarity: number;
  maxNegativeSimilarity?: number;
  matchedNegativeAnchor?: string;
  matchedNegativeIndex?: number;
}

export class TSAIntentClassifier {
  private embedder: Embedder;
  private anchorEmbeddings: Float32Array[] = [];
  private negativeAnchorEmbeddings: Float32Array[] = [];
  private threshold: number;
  private negativeMargin: number;
  private useNegativeAnchors: boolean;
  private negativeAnchors: string[];
  private enableRules: boolean;
  private initialized = false;

  constructor(options: ClassifierOptions = {}) {
    this.embedder = new Embedder();
    this.threshold = options.threshold ?? DEFAULT_THRESHOLD;
    this.negativeMargin = options.negativeMargin ?? DEFAULT_NEGATIVE_MARGIN;
    this.useNegativeAnchors = options.useNegativeAnchors ?? true;
    this.negativeAnchors = options.negativeAnchors ?? NEGATIVE_ANCHOR_PHRASES;
    this.enableRules = options.enableRules ?? true;
  }

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    await this.embedder.initialize();
    await this.loadAnchorEmbeddings();
    this.initialized = true;
  }

  private async loadAnchorEmbeddings(): Promise<void> {
    // Try to load pre-computed embeddings first
    if (existsSync(EMBEDDINGS_PATH)) {
      console.log("Loading pre-computed anchor embeddings...");
      const data = await readFile(EMBEDDINGS_PATH, "utf-8");
      const parsed = JSON.parse(data) as {
        embeddings: number[][];
        negativeEmbeddings?: number[][];
      };
      this.anchorEmbeddings = parsed.embeddings.map(
        (emb) => new Float32Array(emb)
      );
      console.log(`Loaded ${this.anchorEmbeddings.length} anchor embeddings.`);
      if (this.useNegativeAnchors) {
        if (parsed.negativeEmbeddings?.length) {
          this.negativeAnchorEmbeddings = parsed.negativeEmbeddings.map(
            (emb) => new Float32Array(emb)
          );
          console.log(
            `Loaded ${this.negativeAnchorEmbeddings.length} negative anchor embeddings.`
          );
        } else {
          this.negativeAnchorEmbeddings = await this.embedder.embedBatch(
            this.negativeAnchors
          );
          console.log(
            `Generated ${this.negativeAnchorEmbeddings.length} negative anchor embeddings.`
          );
        }
      }
    } else {
      // Generate embeddings on the fly
      console.log("Pre-computed embeddings not found. Generating anchor embeddings...");
      this.anchorEmbeddings = await this.embedder.embedBatch(ANCHOR_PHRASES);
      console.log(`Generated ${this.anchorEmbeddings.length} anchor embeddings.`);
      if (this.useNegativeAnchors) {
        this.negativeAnchorEmbeddings = await this.embedder.embedBatch(
          this.negativeAnchors
        );
        console.log(
          `Generated ${this.negativeAnchorEmbeddings.length} negative anchor embeddings.`
        );
      }
    }
  }

  private hasBookingContext(message: string): boolean {
    return /\b(booking|reservation|ticket|flight)\b/i.test(message);
  }

  private isProvidingNumber(message: string): boolean {
    const lower = message.toLowerCase();
    const hasDigits = /\d{3,}/.test(lower);
    const hasIdentifier = /\b(ktn|tsa|known traveler|precheck)\b/.test(lower);
    if (!hasIdentifier) {
      return false;
    }

    if (hasDigits && (/\b(is)\b/.test(lower) || /:/.test(lower) || /=/.test(lower))) {
      return true;
    }

    if (hasDigits && /\b(save|store|add|keep)\b/.test(lower)) {
      return true;
    }

    if (/\b(save|store|add|keep)\b/.test(lower) && !this.hasBookingContext(message)) {
      return true;
    }

    return false;
  }

  private bookingOverride(message: string): boolean {
    const lower = message.toLowerCase();
    const hasTrip = /\b(booking|reservation|ticket|flight)\b/.test(lower);
    const hasPossessive = /\b(my|me|mine)\b/.test(lower);
    return hasTrip && hasPossessive;
  }

  private evaluate(
    message: string,
    queryEmbedding: Float32Array
  ): {
    isPositive: boolean;
    positive: { score: number; index: number };
    negative?: { score: number; index: number };
  } {
    const positive = maxSimilarity(queryEmbedding, this.anchorEmbeddings);
    let isPositive = positive.score >= this.threshold;
    let negative: { score: number; index: number } | undefined;

    if (this.useNegativeAnchors && this.negativeAnchorEmbeddings.length > 0) {
      negative = maxSimilarity(queryEmbedding, this.negativeAnchorEmbeddings);
      if (isPositive) {
        isPositive = positive.score - negative.score >= this.negativeMargin;
      }

      if (!isPositive && this.enableRules && this.bookingOverride(message)) {
        isPositive = positive.score >= this.threshold;
      }
    }

    if (this.enableRules && this.isProvidingNumber(message)) {
      isPositive = false;
    }

    return { isPositive, positive, negative };
  }

  async classify(message: string): Promise<ClassificationResult> {
    if (!this.initialized) {
      throw new Error("Classifier not initialized. Call initialize() first.");
    }

    const queryEmbedding = await this.embedder.embed(message);
    const evaluation = this.evaluate(message, queryEmbedding);
    const { score, index } = evaluation.positive;

    return {
      isPositive: evaluation.isPositive,
      confidence: score,
      matchedAnchor: ANCHOR_PHRASES[index],
      matchedIndex: index,
    };
  }

  async classifyDetailed(message: string): Promise<DetailedClassificationResult> {
    if (!this.initialized) {
      throw new Error("Classifier not initialized. Call initialize() first.");
    }

    const queryEmbedding = await this.embedder.embed(message);
    const evaluation = this.evaluate(message, queryEmbedding);
    const topK = topKSimilarity(queryEmbedding, this.anchorEmbeddings, 5);

    const topMatches = topK.map(({ score, index }) => ({
      phrase: ANCHOR_PHRASES[index],
      score,
    }));

    // Calculate average similarity
    let totalSimilarity = 0;
    for (const anchor of this.anchorEmbeddings) {
      let dotProduct = 0;
      for (let i = 0; i < queryEmbedding.length; i++) {
        dotProduct += queryEmbedding[i] * anchor[i];
      }
      totalSimilarity += dotProduct;
    }
    const avgSimilarity = totalSimilarity / this.anchorEmbeddings.length;

    const bestMatch = topK[0];
    const negativeMatch = evaluation.negative;

    return {
      isPositive: evaluation.isPositive,
      confidence: bestMatch.score,
      matchedAnchor: ANCHOR_PHRASES[bestMatch.index],
      matchedIndex: bestMatch.index,
      topMatches,
      avgSimilarity,
      maxNegativeSimilarity: negativeMatch?.score,
      matchedNegativeAnchor: negativeMatch
        ? this.negativeAnchors[negativeMatch.index]
        : undefined,
      matchedNegativeIndex: negativeMatch?.index,
    };
  }

  setThreshold(threshold: number): void {
    if (threshold < 0 || threshold > 1) {
      throw new Error("Threshold must be between 0 and 1");
    }
    this.threshold = threshold;
  }

  getThreshold(): number {
    return this.threshold;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getAnchorPhrases(): string[] {
    return [...ANCHOR_PHRASES];
  }

  getAnchorCount(): number {
    return this.anchorEmbeddings.length;
  }
}
