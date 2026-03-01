/**
 * Vocabulary diversity signal for AI detection.
 * AI text often has lower type-token ratio (unique words / total words) in longer texts,
 * and a lower hapax legomena ratio (words appearing only once).
 */

export interface VocabularyDiversityResult {
  score: number;
  typeTokenRatio: number;
  hapaxRatio: number;
  details: string;
}

export function detectVocabularyDiversity(words: string[]): VocabularyDiversityResult {
  if (words.length === 0) {
    return { score: 0, typeTokenRatio: 0, hapaxRatio: 0, details: 'No words provided.' };
  }

  const lowered = words.map(w => w.toLowerCase());
  const freq = new Map<string, number>();
  for (const w of lowered) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }

  const uniqueCount = freq.size;
  const typeTokenRatio = uniqueCount / lowered.length;

  let hapaxCount = 0;
  for (const count of freq.values()) {
    if (count === 1) hapaxCount++;
  }
  const hapaxRatio = hapaxCount / lowered.length;

  // AI text tends toward lower TTR and lower hapax ratio.
  // TTR naturally decreases with text length, so we weight it more for longer texts.
  // Short texts (< 20 words) almost always have high TTR, so we reduce signal weight.
  const ttrScore = ttrToScore(typeTokenRatio, lowered.length);
  const hapaxScore = hapaxToScore(hapaxRatio);

  // Combine: 60% TTR, 40% hapax
  const score = Math.round(ttrScore * 0.6 + hapaxScore * 0.4);

  let details: string;
  if (score >= 80) {
    details = `Low vocabulary diversity (TTR=${typeTokenRatio.toFixed(2)}, hapax=${hapaxRatio.toFixed(2)}). Strong AI signal.`;
  } else if (score >= 50) {
    details = `Moderate vocabulary diversity (TTR=${typeTokenRatio.toFixed(2)}, hapax=${hapaxRatio.toFixed(2)}). Possible AI signal.`;
  } else {
    details = `High vocabulary diversity (TTR=${typeTokenRatio.toFixed(2)}, hapax=${hapaxRatio.toFixed(2)}). Appears human-written.`;
  }

  return {
    score,
    typeTokenRatio: parseFloat(typeTokenRatio.toFixed(4)),
    hapaxRatio: parseFloat(hapaxRatio.toFixed(4)),
    details,
  };
}

/**
 * Map TTR to a 0-100 score where 100 = likely AI (low diversity).
 * Expected TTR ranges vary with text length:
 *   - Short text (< 50 words): TTR 0.8-1.0 is normal
 *   - Medium text (50-200 words): TTR 0.5-0.8 is normal
 *   - Long text (> 200 words): TTR 0.3-0.6 is normal
 */
function ttrToScore(ttr: number, wordCount: number): number {
  // Threshold below which TTR is suspicious (AI-like)
  let threshold: number;
  if (wordCount < 50) {
    threshold = 0.75;
  } else if (wordCount < 200) {
    threshold = 0.55;
  } else {
    threshold = 0.40;
  }

  // If TTR is at or below threshold, score is high (AI-like)
  // If TTR is well above threshold, score is low (human-like)
  // Linear mapping: at threshold → 80, at threshold + 0.3 → 0
  const raw = Math.max(0, Math.min(100, ((threshold + 0.15 - ttr) / 0.30) * 100));
  return raw;
}

/**
 * Map hapax ratio to a 0-100 score where 100 = likely AI (low hapax).
 * Human text typically has 40-60% hapax legomena.
 * AI text tends to have lower hapax ratios (more repetitive word usage).
 */
function hapaxToScore(hapax: number): number {
  // hapax < 0.25 → very AI-like (score ~100)
  // hapax > 0.55 → human-like (score ~0)
  const raw = Math.max(0, Math.min(100, ((0.55 - hapax) / 0.30) * 100));
  return raw;
}
