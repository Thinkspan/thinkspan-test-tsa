/**
 * Curated anchor phrases for TSA number request intent classification.
 * These cover various ways users might ask for their TSA PreCheck / Known Traveler Number.
 */
export const ANCHOR_PHRASES: string[] = [
  // Direct requests - TSA number
  "What's my TSA number?",
  "What is my TSA number?",
  "Show me my TSA number",
  "Give me my TSA number",
  "I need my TSA number",
  "Can you get my TSA number?",
  "Find my TSA number",
  "Look up my TSA number",
  "Tell me my TSA number",

  // Direct requests - KTN
  "What's my KTN?",
  "What is my KTN?",
  "Show me my KTN",
  "I need my KTN",
  "Can you find my KTN?",
  "Get my KTN",
  "Look up my KTN",

  // Direct requests - Known Traveler Number
  "What's my Known Traveler Number?",
  "What is my Known Traveler Number?",
  "I need my Known Traveler Number",
  "Show me my Known Traveler Number",
  "Find my Known Traveler Number",
  "Can you get my Known Traveler Number?",

  // Direct requests - PreCheck number
  "What's my PreCheck number?",
  "What is my TSA PreCheck number?",
  "I need my PreCheck number",
  "Show me my TSA PreCheck number",
  "Find my PreCheck number",

  // Indirect / conversational
  "Where can I find my TSA number?",
  "Where is my KTN?",
  "Do you have my TSA number?",
  "Can you help me find my KTN?",
  "I forgot my TSA number",
  "I can't remember my KTN",
  "I lost my Known Traveler Number",

  // Travel context
  "I need my KTN for this booking",
  "What's my TSA number for the reservation?",
  "Need my PreCheck number for my flight",
  "Can you add my KTN to the booking?",
  "I need to add my TSA number to my ticket",
  "What KTN should I use for this trip?",

  // Casual / informal
  "tsa number please",
  "ktn please",
  "precheck number",
  "my tsa precheck number please",
  "can you get my ktn",
  "whats my ktn",
  "gimme my tsa number",

  // Question variations
  "Do you know my TSA number?",
  "Do you have my Known Traveler Number on file?",
  "Is my KTN stored somewhere?",
  "Can you retrieve my TSA number?",
  "Would you be able to find my KTN?",
];
