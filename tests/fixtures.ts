/**
 * Test fixtures for TSA Intent Classifier.
 *
 * These test cases cover various scenarios to verify classifier accuracy.
 * Target metrics:
 * - Precision: ≥ 90%
 * - Recall: ≥ 85%
 * - F1 Score: ≥ 87%
 */

export interface TestCase {
  query: string;
  expectedPositive: boolean;
  category: string;
}

/**
 * Positive test cases - queries that SHOULD be classified as TSA number requests.
 */
export const POSITIVE_CASES: TestCase[] = [
  // Direct requests
  {
    query: "What's my TSA number?",
    expectedPositive: true,
    category: "direct_request",
  },
  {
    query: "Can you show me my KTN?",
    expectedPositive: true,
    category: "direct_request",
  },
  {
    query: "I need my Known Traveler Number",
    expectedPositive: true,
    category: "direct_request",
  },
  {
    query: "What is my PreCheck number?",
    expectedPositive: true,
    category: "direct_request",
  },
  {
    query: "Give me my TSA PreCheck number",
    expectedPositive: true,
    category: "direct_request",
  },

  // Question variations
  {
    query: "Do you have my TSA number?",
    expectedPositive: true,
    category: "question_variation",
  },
  {
    query: "Where can I find my KTN?",
    expectedPositive: true,
    category: "question_variation",
  },
  {
    query: "Can you look up my Known Traveler Number?",
    expectedPositive: true,
    category: "question_variation",
  },
  {
    query: "Is my TSA number stored somewhere?",
    expectedPositive: true,
    category: "question_variation",
  },

  // Informal/casual
  {
    query: "tsa number please",
    expectedPositive: true,
    category: "informal",
  },
  {
    query: "ktn?",
    expectedPositive: true,
    category: "informal",
  },
  {
    query: "whats my precheck number",
    expectedPositive: true,
    category: "informal",
  },
  {
    query: "gimme my ktn",
    expectedPositive: true,
    category: "informal",
  },

  // Travel context
  {
    query: "I need my KTN for this flight booking",
    expectedPositive: true,
    category: "travel_context",
  },
  {
    query: "What's my TSA number for the reservation?",
    expectedPositive: true,
    category: "travel_context",
  },
  {
    query: "Can you add my Known Traveler Number to my ticket?",
    expectedPositive: true,
    category: "travel_context",
  },
  {
    query: "I need to put my PreCheck number on this booking",
    expectedPositive: true,
    category: "travel_context",
  },

  // Memory/retrieval context
  {
    query: "I forgot my TSA number, can you help?",
    expectedPositive: true,
    category: "memory",
  },
  {
    query: "I can't remember my KTN",
    expectedPositive: true,
    category: "memory",
  },
  {
    query: "I lost track of my Known Traveler Number",
    expectedPositive: true,
    category: "memory",
  },

  // Polite variations
  {
    query: "Would you mind telling me my TSA number?",
    expectedPositive: true,
    category: "polite",
  },
  {
    query: "Could you please find my KTN for me?",
    expectedPositive: true,
    category: "polite",
  },
  {
    query: "May I have my PreCheck number?",
    expectedPositive: true,
    category: "polite",
  },
];

/**
 * Negative test cases - queries that should NOT be classified as TSA number requests.
 */
export const NEGATIVE_CASES: TestCase[] = [
  // User providing their number (not asking for it)
  {
    query: "My TSA number is 123456789",
    expectedPositive: false,
    category: "providing_number",
  },
  {
    query: "Here's my KTN: ABC123456",
    expectedPositive: false,
    category: "providing_number",
  },
  {
    query: "I want to save my Known Traveler Number 987654321",
    expectedPositive: false,
    category: "providing_number",
  },
  {
    query: "My PreCheck number is TT1234567",
    expectedPositive: false,
    category: "providing_number",
  },

  // General TSA discussion
  {
    query: "TSA PreCheck is so convenient",
    expectedPositive: false,
    category: "general_discussion",
  },
  {
    query: "I love having Global Entry",
    expectedPositive: false,
    category: "general_discussion",
  },
  {
    query: "The TSA lines are so long today",
    expectedPositive: false,
    category: "general_discussion",
  },
  {
    query: "TSA PreCheck really speeds up security",
    expectedPositive: false,
    category: "general_discussion",
  },

  // Asking for definitions/explanations
  {
    query: "What is TSA PreCheck?",
    expectedPositive: false,
    category: "definition",
  },
  {
    query: "What does KTN stand for?",
    expectedPositive: false,
    category: "definition",
  },
  {
    query: "How do I get a Known Traveler Number?",
    expectedPositive: false,
    category: "definition",
  },
  {
    query: "What's the difference between TSA PreCheck and Global Entry?",
    expectedPositive: false,
    category: "definition",
  },
  {
    query: "How does TSA PreCheck work?",
    expectedPositive: false,
    category: "definition",
  },

  // Unrelated queries
  {
    query: "What's the weather like today?",
    expectedPositive: false,
    category: "unrelated",
  },
  {
    query: "Book me a flight to New York",
    expectedPositive: false,
    category: "unrelated",
  },
  {
    query: "What time is my flight?",
    expectedPositive: false,
    category: "unrelated",
  },
  {
    query: "Cancel my reservation",
    expectedPositive: false,
    category: "unrelated",
  },
  {
    query: "Hello, how are you?",
    expectedPositive: false,
    category: "unrelated",
  },

  // Application/enrollment related
  {
    query: "How do I apply for TSA PreCheck?",
    expectedPositive: false,
    category: "application",
  },
  {
    query: "How much does PreCheck cost?",
    expectedPositive: false,
    category: "application",
  },
  {
    query: "When does my TSA PreCheck expire?",
    expectedPositive: false,
    category: "application",
  },
  {
    query: "How do I renew my Known Traveler Number?",
    expectedPositive: false,
    category: "application",
  },

  // Security/status questions
  {
    query: "Is my TSA PreCheck status active?",
    expectedPositive: false,
    category: "status",
  },
  {
    query: "Did my TSA PreCheck application go through?",
    expectedPositive: false,
    category: "status",
  },

  // Similar but different intent
  {
    query: "What's my confirmation number?",
    expectedPositive: false,
    category: "similar_different",
  },
  {
    query: "What's my frequent flyer number?",
    expectedPositive: false,
    category: "similar_different",
  },
  {
    query: "Show me my passport number",
    expectedPositive: false,
    category: "similar_different",
  },
];

/**
 * All test cases combined
 */
export const ALL_TEST_CASES: TestCase[] = [...POSITIVE_CASES, ...NEGATIVE_CASES];

/**
 * Calculate precision, recall, and F1 score from classification results.
 */
export function calculateMetrics(
  results: Array<{ expected: boolean; predicted: boolean }>
): {
  precision: number;
  recall: number;
  f1: number;
  accuracy: number;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
} {
  let truePositives = 0;
  let trueNegatives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (const { expected, predicted } of results) {
    if (expected && predicted) truePositives++;
    else if (!expected && !predicted) trueNegatives++;
    else if (!expected && predicted) falsePositives++;
    else if (expected && !predicted) falseNegatives++;
  }

  const precision =
    truePositives + falsePositives > 0
      ? truePositives / (truePositives + falsePositives)
      : 0;

  const recall =
    truePositives + falseNegatives > 0
      ? truePositives / (truePositives + falseNegatives)
      : 0;

  const f1 =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  const accuracy =
    results.length > 0
      ? (truePositives + trueNegatives) / results.length
      : 0;

  return {
    precision,
    recall,
    f1,
    accuracy,
    truePositives,
    trueNegatives,
    falsePositives,
    falseNegatives,
  };
}
