/**
 * Curated negative anchor phrases for TSA number request intent classification.
 * These capture common non-request intents (definitions, applications, other numbers).
 */
export const NEGATIVE_ANCHOR_PHRASES: string[] = [
  // Providing/storing numbers (paraphrased)
  "Here is my TSA number to save: 123456789",
  "KTN ABC123456 is my number",
  "Please add my Known Traveler Number to my account",
  "My PreCheck number: TT1234567",
  "Store this KTN on my profile",

  // Definitions / expansions
  "Explain what TSA PreCheck is",
  "What does the abbreviation KTN mean?",
  "Tell me what a Known Traveler Number is",
  "What is KTN used for?",

  // Applying / obtaining / renewal / status
  "Where can I apply for TSA PreCheck?",
  "How can I get a KTN?",
  "What is the process to get a Known Traveler Number?",
  "How do I renew my KTN?",
  "When does PreCheck expire?",
  "Is my TSA PreCheck active?",

  // Other numbers
  "What is my confirmation code?",
  "I need my passport number",
  "What's my frequent flyer ID?",
  "What's my Global Entry number?",

  // General TSA or unrelated
  "TSA PreCheck speeds up security",
  "How does TSA screening work?",
  "Book me a flight to New York",
];
