import en from "./en";
import hi from "./hi";
import te from "./te";

/** Only these three languages are supported. Codes match the backend /api/languages. */
export const LANGUAGES = [
  { code: "en", native: "English", english: "English" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "te", native: "తెలుగు", english: "Telugu" },
];

export const DICTIONARIES = { en, hi, te };
