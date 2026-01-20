import { Embedder } from "./embedder.ts";
import { maxSimilarity, topKSimilarity } from "./similarity.ts";
import { ANCHOR_PHRASES } from "../anchors/phrases.ts";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const EMBEDDINGS_PATH = join(__dirname, "../anchors/embeddings.json");

const DEFAULT_THRESHOLD = 0.75;

export interface ClassificationResult {
  isPositive: boolean;
  confidence: number;
  matchedAnchor?: string;
  matchedIndex?: number;
}

export interface ClassifierOptions {
  threshold?: number;
}

export interface DetailedClassificationResult extends ClassificationResult {
  topMatches: Array<{
    phrase: string;
    score: number;
  }>;
  avgSimilarity: number;
}

export class TSAIntentClassifier {
  private embedder: Embedder;
  private anchorEmbeddings: Float32Array[] = [];
  private threshold: number;
  private initialized = false;

  constructor(options: ClassifierOptions = {}) {
    this.embedder = new Embedder();
    this.threshold = options.threshold ?? DEFAULT_THRESHOLD;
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
      const parsed = JSON.parse(data) as { embeddings: number[][] };
      this.anchorEmbeddings = parsed.embeddings.map(
        (emb) => new Float32Array(emb)
      );
      console.log(`Loaded ${this.anchorEmbeddings.length} anchor embeddings.`);
    } else {
      // Generate embeddings on the fly
      console.log("Pre-computed embeddings not found. Generating anchor embeddings...");
      this.anchorEmbeddings = await this.embedder.embedBatch(ANCHOR_PHRASES);
      console.log(`Generated ${this.anchorEmbeddings.length} anchor embeddings.`);
    }
  }

  async classify(message: string): Promise<ClassificationResult> {
    if (!this.initialized) {
      throw new Error("Classifier not initialized. Call initialize() first.");
    }

    const queryEmbedding = await this.embedder.embed(message);
    const { score, index } = maxSimilarity(queryEmbedding, this.anchorEmbeddings);

    return {
      isPositive: score >= this.threshold,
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

    return {
      isPositive: bestMatch.score >= this.threshold,
      confidence: bestMatch.score,
      matchedAnchor: ANCHOR_PHRASES[bestMatch.index],
      matchedIndex: bestMatch.index,
      topMatches,
      avgSimilarity,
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
