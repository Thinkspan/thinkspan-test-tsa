import { pipeline, FeatureExtractionPipeline } from "@huggingface/transformers";

const MODEL_ID = "onnx-community/embeddinggemma-300m-ONNX";
const TASK_PREFIX = "task: classification | query: ";

export class Embedder {
  private pipeline: FeatureExtractionPipeline | null = null;
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    console.log("Loading EmbeddingGemma model (this may take a moment on first run)...");

    // @ts-expect-error - transformers.js pipeline function has complex union types
    this.pipeline = await pipeline("feature-extraction", MODEL_ID, {
      dtype: "q8",
      device: "cpu",
    });

    this.initialized = true;
    console.log("Model loaded successfully.");
  }

  async embed(text: string): Promise<Float32Array> {
    if (!this.pipeline) {
      throw new Error("Embedder not initialized. Call initialize() first.");
    }

    const prefixedText = TASK_PREFIX + text;
    const output = await this.pipeline(prefixedText, {
      pooling: "mean",
      normalize: true,
    });

    // Extract the embedding from the tensor output
    const embedding = output.tolist()[0] as number[];
    return new Float32Array(embedding);
  }

  async embedBatch(texts: string[]): Promise<Float32Array[]> {
    if (!this.pipeline) {
      throw new Error("Embedder not initialized. Call initialize() first.");
    }

    const prefixedTexts = texts.map((text) => TASK_PREFIX + text);
    const outputs = await this.pipeline(prefixedTexts, {
      pooling: "mean",
      normalize: true,
    });

    // Extract embeddings from the tensor outputs
    const embeddings = outputs.tolist() as number[][];
    return embeddings.map((emb) => new Float32Array(emb));
  }

  isInitialized(): boolean {
    return this.initialized;
  }
}
