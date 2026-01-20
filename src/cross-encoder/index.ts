import {
  AutoTokenizer,
  AutoModelForSequenceClassification,
  type PreTrainedTokenizer,
  type PreTrainedModel,
} from "@huggingface/transformers";

const MODEL_ID = "Xenova/nli-deberta-v3-xsmall";
const DEFAULT_THRESHOLD = 0.1;

// NLI hypotheses for asking for TSA/KTN.
const POSITIVE_HYPOTHESES = [
  "The user is asking for their TSA number.",
  "The user is asking for their KTN (Known Traveler Number).",
  "The user wants to find their TSA PreCheck number.",
  "The user needs their KTN for a booking.",
  "The user is asking where to find their TSA number.",
  "The user wants to retrieve their Known Traveler Number.",
  "The user forgot their KTN and wants it.",
];

// NLI hypotheses for non-request intents.
const NEGATIVE_HYPOTHESES = [
  "The user is providing their TSA number.",
  "The user is stating their KTN.",
  "The user is asking what TSA PreCheck is.",
  "The user is asking how to apply for TSA PreCheck.",
  "The user is asking how to get a Known Traveler Number.",
  "The user is asking for a confirmation number.",
  "The user is asking for their passport number.",
  "The user is talking about TSA screening or policies.",
];

export interface CrossEncoderResult {
  isPositive: boolean;
  confidence: number;
  maxPositiveScore: number;
  maxNegativeScore: number;
  margin: number;
  bestPositiveHypothesis?: string;
  bestNegativeHypothesis?: string;
}

export interface CrossEncoderOptions {
  threshold?: number;
  modelId?: string;
}

type LabelIndices = {
  entailment: number;
  contradiction: number;
  neutral: number;
};

type HypothesisScore = {
  hypothesis: string;
  entailment: number;
  contradiction: number;
  neutral: number;
  score: number;
};

export class CrossEncoderClassifier {
  private tokenizer: PreTrainedTokenizer | null = null;
  private model: PreTrainedModel | null = null;
  private threshold: number;
  private modelId: string;
  private labelIndices: LabelIndices | null = null;
  private initialized = false;

  constructor(options: CrossEncoderOptions | number = {}) {
    if (typeof options === "number") {
      this.threshold = options;
      this.modelId = MODEL_ID;
    } else {
      this.threshold = options.threshold ?? DEFAULT_THRESHOLD;
      this.modelId = options.modelId ?? MODEL_ID;
    }
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    console.log(`Loading ${this.modelId}...`);
    this.tokenizer = await AutoTokenizer.from_pretrained(this.modelId);
    // @ts-expect-error - transformers.js typing
    this.model = await AutoModelForSequenceClassification.from_pretrained(this.modelId, {
      dtype: "q8",
    });
    this.labelIndices = this.resolveLabelIndices();
    this.initialized = true;
    console.log("Cross-encoder loaded.");
  }

  private resolveLabelIndices(): LabelIndices {
    const fallback: LabelIndices = { contradiction: 0, neutral: 1, entailment: 2 };
    const config = (this.model as { config?: Record<string, unknown> })?.config ?? {};
    const label2id = config.label2id as Record<string, number> | undefined;
    const id2label = config.id2label as Record<string, string> | undefined;
    const indices: Partial<LabelIndices> = {};

    const normalize = (label: string) =>
      label.toLowerCase().replace(/[^a-z]/g, "");

    const applyLabel = (label: string, index: number) => {
      const normalized = normalize(label);
      if (normalized.includes("entailment")) indices.entailment = index;
      if (normalized.includes("contradiction")) indices.contradiction = index;
      if (normalized.includes("neutral")) indices.neutral = index;
    };

    if (label2id) {
      for (const [label, index] of Object.entries(label2id)) {
        if (typeof index === "number") {
          applyLabel(label, index);
        }
      }
    }

    if (id2label) {
      for (const [id, label] of Object.entries(id2label)) {
        const index = Number(id);
        if (!Number.isNaN(index)) {
          applyLabel(label, index);
        }
      }
    }

    if (
      indices.entailment === undefined ||
      indices.contradiction === undefined ||
      indices.neutral === undefined
    ) {
      return fallback;
    }

    return indices as LabelIndices;
  }

  private softmax(logits: number[]): number[] {
    const maxLogit = Math.max(...logits);
    const expValues = logits.map((value) => Math.exp(value - maxLogit));
    const sum = expValues.reduce((acc, value) => acc + value, 0);
    return expValues.map((value) => value / sum);
  }

  private formatPremise(message: string): string {
    const trimmed = message.trim();
    return `The user says: "${trimmed}"`;
  }

  private async scoreHypothesis(
    message: string,
    hypothesis: string
  ): Promise<HypothesisScore> {
    const premise = this.formatPremise(message);
    const inputs = await this.tokenizer!(premise, {
      text_pair: hypothesis,
      padding: true,
      truncation: true,
      return_tensors: "pt",
    });
    // @ts-expect-error - transformers.js typing
    const outputs = await this.model!(inputs);
    const logits = Array.from(outputs.logits.data as Iterable<number>);
    const probabilities = this.softmax(logits);
    const indices = this.labelIndices!;
    const entailment = probabilities[indices.entailment] ?? 0;
    const contradiction = probabilities[indices.contradiction] ?? 0;
    const neutral = probabilities[indices.neutral] ?? 0;

    return {
      hypothesis,
      entailment,
      contradiction,
      neutral,
      score: entailment - contradiction,
    };
  }

  private async bestScore(
    message: string,
    hypotheses: string[]
  ): Promise<HypothesisScore> {
    let best: HypothesisScore | null = null;

    for (const hypothesis of hypotheses) {
      const score = await this.scoreHypothesis(message, hypothesis);
      if (!best || score.score > best.score) {
        best = score;
      }
    }

    return best!;
  }

  async classify(message: string): Promise<CrossEncoderResult> {
    if (!this.initialized) {
      throw new Error("Call initialize() first");
    }

    const bestPositive = await this.bestScore(message, POSITIVE_HYPOTHESES);
    const bestNegative = await this.bestScore(message, NEGATIVE_HYPOTHESES);
    const margin = bestPositive.score - bestNegative.score;

    return {
      isPositive: margin >= this.threshold,
      confidence: 1 / (1 + Math.exp(-margin)), // sigmoid
      maxPositiveScore: bestPositive.score,
      maxNegativeScore: bestNegative.score,
      margin,
      bestPositiveHypothesis: bestPositive.hypothesis,
      bestNegativeHypothesis: bestNegative.hypothesis,
    };
  }

  setThreshold(t: number) {
    this.threshold = t;
  }

  getThreshold() {
    return this.threshold;
  }
}
