import { IssueCategory } from "./mockData";

export const CATEGORY_KEYWORDS: Record<IssueCategory, string[]> = {
  pothole: [
    // English
    "pothole", "potholes", "road damage", "road broken", "crater", "road pit", "road crack",
    // Kannada
    "ಗುಂಡಿ", "ರಸ್ತೆ ಹಾಳು", "ರಸ್ತೆ ತಗ್ಗು", "ರಸ್ತೆ ಒಡೆದಿದೆ",
    // Hindi
    "गड्ढा", "सड़क टूटी", "सड़क खराब", "गड्ढे", "रोड टूटी",
  ],
  traffic: [
    "traffic", "jam", "congestion", "signal", "parking", "vehicle", "road block", "gridlock",
    "ಟ್ರಾಫಿಕ್", "ಜಾಮ್", "ನಿಲ್ಲಿಸುವ", "ವಾಹನ", "ದಟ್ಟಣೆ",
    "ट्रैफिक", "जाम", "भीड़", "वाहन", "यातायात", "सड़क जाम",
  ],
  streetlight: [
    "streetlight", "street light", "lamp", "light", "darkness", "dark", "bulb", "no light", "broken light",
    "ಬೆಳಕು", "ದೀಪ", "ಲ್ಯಾಂಪ್", "ಕತ್ತಲೆ", "ಬೀದಿ ದೀಪ",
    "बत्ती", "लाइट", "स्ट्रीट लाइट", "अँधेरा", "लैंप", "बल्ब",
  ],
  waste: [
    "garbage", "waste", "trash", "dump", "rubbish", "litter", "sanitation", "bin", "overflowing", "smell",
    "ಕಸ", "ತ್ಯಾಜ್ಯ", "ಕಸದ ರಾಶಿ", "ಡಂಪ್", "ಸ್ವಚ್ಛತೆ",
    "कचरा", "गंदगी", "कूड़ा", "कूड़ेदान", "बदबू", "सफाई",
  ],
  drainage: [
    "drain", "drainage", "waterlogging", "flood", "manhole", "sewer", "water overflow", "blocked drain",
    "ಒಳಚರಂಡಿ", "ನೀರು ನಿಲ್ಲುವುದು", "ಪ್ರವಾಹ", "ಮ್ಯಾನ್‌ಹೋಲ್", "ಚರಂಡಿ",
    "नाली", "जल भराव", "सीवर", "बाढ़", "मैनहोल", "नाला",
  ],
  flyover: [
    "flyover", "bridge", "overpass", "railing", "structural", "pillar", "crack in bridge",
    "ಫ್ಲೈಓವರ್", "ಸೇತುವೆ", "ರಚನೆ", "ರೇಲಿಂಗ್",
    "फ्लाईओवर", "पुल", "ब्रिज", "रेलिंग", "ओवरपास",
  ],
};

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

export function speakStatus(title: string, status: string, lang: "en" | "kn" | "hi" = "en"): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const statusLabel = status.replace(/_/g, " ");
  const texts: Record<string, string> = {
    en: `Your report "${title}" is currently ${statusLabel}.`,
    kn: `ನಿಮ್ಮ ವರದಿ "${title}" ಪ್ರಸ್ತುತ ${statusLabel} ಸ್ಥಿತಿಯಲ್ಲಿದೆ.`,
    hi: `आपकी रिपोर्ट "${title}" अभी ${statusLabel} है।`,
  };
  const utter = new SpeechSynthesisUtterance(texts[lang] ?? texts.en);
  utter.lang = lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
  utter.rate = 0.9;
  window.speechSynthesis.speak(utter);
}
