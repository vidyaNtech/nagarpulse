import { IssueCategory } from "./mockData";

// Keyword maps for auto-categorization in English and Kannada
export const CATEGORY_KEYWORDS: Record<IssueCategory, string[]> = {
  pothole: [
    "pothole", "potholes", "road damage", "road broken", "crater", "road pit",
    "ಗುಂಡಿ", "ರಸ್ತೆ ಹಾಳು", "ರಸ್ತೆ ತಗ್ಗು", "ರಸ್ತೆ ಒಡೆದಿದೆ",
  ],
  traffic: [
    "traffic", "jam", "congestion", "signal", "parking", "vehicle", "road block",
    "ಟ್ರಾಫಿಕ್", "ಜಾಮ್", "ನಿಲ್ಲಿಸುವ", "ವಾಹನ", "ದಟ್ಟಣೆ",
  ],
  streetlight: [
    "streetlight", "street light", "lamp", "light", "darkness", "dark", "bulb",
    "ಬೆಳಕು", "ದೀಪ", "ಲ್ಯಾಂಪ್", "ಕತ್ತಲೆ", "ಬೀದಿ ದೀಪ",
  ],
  waste: [
    "garbage", "waste", "trash", "dump", "rubbish", "litter", "sanitation", "bin",
    "ಕಸ", "ತ್ಯಾಜ್ಯ", "ಕಸದ ರಾಶಿ", "ಡಂಪ್", "ಸ್ವಚ್ಛತೆ",
  ],
  drainage: [
    "drain", "drainage", "waterlogging", "flood", "manhole", "sewer", "water overflow",
    "ಒಳಚರಂಡಿ", "ನೀರು ನಿಲ್ಲುವುದು", "ಪ್ರವಾಹ", "ಮ್ಯಾನ್‌ಹೋಲ್", "ಚರಂಡಿ",
  ],
  flyover: [
    "flyover", "bridge", "overpass", "railing", "structural", "pillar",
    "ಫ್ಲೈಓವರ್", "ಸೇತುವೆ", "ರಚನೆ", "ರೇಲಿಂಗ್",
  ],
};

/**
 * Detect the most likely issue category from spoken/typed text.
 * Returns the category with the most keyword hits, or null if no match.
 */
export function detectCategoryFromText(text: string): IssueCategory | null {
  if (!text.trim()) return null;
  const lower = text.toLowerCase();
  let bestCat: IssueCategory | null = null;
  let bestScore = 0;
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS) as [IssueCategory, string[]][]) {
    const score = keywords.reduce((acc, kw) => acc + (lower.includes(kw.toLowerCase()) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; bestCat = cat; }
  }
  return bestScore > 0 ? bestCat : null;
}

/**
 * Build a TTS status readout string for a report.
 * Uses window.speechSynthesis — call only in browser.
 */
export function speakStatus(title: string, status: string, lang: "en" | "kn" | "hi" = "en"): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const texts: Record<string, string> = {
    en: `Your report "${title}" is currently ${status.replace(/_/g, " ")}.`,
    kn: `ನಿಮ್ಮ ವರದಿ "${title}" ಪ್ರಸ್ತುತ ${status.replace(/_/g, " ")} ಸ್ಥಿತಿಯಲ್ಲಿದೆ.`,
    hi: `आपकी रिपोर्ट "${title}" अभी ${status.replace(/_/g, " ")} है।`,
  };
  const utter = new SpeechSynthesisUtterance(texts[lang] ?? texts.en);
  utter.lang = lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
  utter.rate = 0.9;
  window.speechSynthesis.speak(utter);
}
