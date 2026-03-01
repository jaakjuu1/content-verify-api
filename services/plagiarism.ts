/**
 * Plagiarism detection service v2
 * Uses web search + embedding similarity to find similar content.
 * Falls back to Jaccard word-overlap when OPENAI_API_KEY is not set.
 */

import { generateEmbedding } from '../utils/embeddings.js';
import { chunkText } from '../utils/chunker.js';
import { cosineSimilarity, jaccardSimilarity } from '../utils/similarity.js';
import { fetchAndExtract } from '../utils/fetcher.js';
import { getCached, setCache, cacheKey } from '../utils/embedding-cache.js';
import { sentenceSplit } from '../utils/text-analyzer.js';

async function cachedEmbedding(key: string, text: string): Promise<number[]> {
  const cached = getCached(key);
  if (cached) return cached;

  const embedding = await generateEmbedding(text);
  setCache(key, embedding);
  return embedding;
}

interface PlagiarismMatchDetail {
  sourceUrl: string;
  sourceText: string;
  similarity: number;
  matchType: 'semantic' | 'jaccard';
}

interface PlagiarismChunk {
  text: string;
  highestSimilarity: number;
  matches: PlagiarismMatchDetail[];
}

interface PlagiarismSummary {
  chunksAnalyzed: number;
  chunksWithMatches: number;
  uniqueSources: number;
}

interface PlagiarismResult {
  passed: boolean;
  overallScore: number;
  threshold: number;
  warning?: string;
  warnings: string[];
  method: 'semantic-v2' | 'jaccard-v1';
  chunks: PlagiarismChunk[];
  summary: PlagiarismSummary;
}

/**
 * Extract key phrases from text using sentence splitting.
 * Returns up to 5 sentences of at least 20 chars, truncated to 100 chars each.
 */
function extractKeyPhrases(text: string): string[] {
  const sentences = sentenceSplit(text);
  return sentences
    .filter(s => s.trim().length > 20)
    .slice(0, 5)
    .map(s => s.trim().slice(0, 100));
}

/**
 * Search Brave for a phrase and return top 5 result URLs.
 */
async function searchBrave(phrase: string, apiKey: string): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q="${encodeURIComponent(phrase)}"`,
      {
        headers: {
          'X-Subscription-Token': apiKey,
          'Accept': 'application/json',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!response.ok) return [];

    const data = await response.json();
    const results = data.web?.results || [];
    return results.slice(0, 5).map((r: { url: string }) => r.url);
  } catch (error) {
    console.error('Brave search error:', error instanceof Error ? error.message : error);
    return [];
  }
}

function buildSummary(chunks: PlagiarismChunk[]): PlagiarismSummary {
  const allSourceUrls = new Set<string>();
  let chunksWithMatches = 0;

  for (const chunk of chunks) {
    if (chunk.matches.length > 0) {
      chunksWithMatches++;
    }
    for (const match of chunk.matches) {
      allSourceUrls.add(match.sourceUrl);
    }
  }

  return {
    chunksAnalyzed: chunks.length,
    chunksWithMatches,
    uniqueSources: allSourceUrls.size,
  };
}

export async function checkPlagiarism(content: string): Promise<PlagiarismResult> {
  const BRAVE_API_KEY = process.env.BRAVE_API_KEY;
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  const threshold = Math.round((parseFloat(process.env.PLAGIARISM_THRESHOLD || '0.75')) * 100);
  const warnings: string[] = [];

  if (!BRAVE_API_KEY) {
    console.warn('BRAVE_API_KEY not set, returning mock plagiarism result');
    return {
      passed: true,
      overallScore: 5,
      threshold,
      warnings: ['BRAVE_API_KEY not configured, search unavailable'],
      method: 'semantic-v2',
      chunks: [],
      summary: { chunksAnalyzed: 0, chunksWithMatches: 0, uniqueSources: 0 },
    };
  }

  const useJaccard = !OPENAI_API_KEY;
  if (useJaccard) {
    console.warn('OPENAI_API_KEY not set, falling back to Jaccard similarity method');
    warnings.push('OpenAI unavailable, using Jaccard similarity fallback');
  }

  // 1. Chunk the input text
  const chunks = chunkText(content, 500);

  // 2. Extract key phrases from each chunk
  const allPhrases: string[] = [];
  for (const chunk of chunks) {
    allPhrases.push(...extractKeyPhrases(chunk));
  }

  // 3. Search Brave for each phrase and collect unique URLs
  const urlSet = new Set<string>();
  let braveFailures = 0;
  const searchResults = await Promise.allSettled(
    allPhrases.map(phrase => searchBrave(phrase, BRAVE_API_KEY))
  );
  for (const res of searchResults) {
    if (res.status === 'fulfilled') {
      for (const url of res.value) {
        urlSet.add(url);
      }
    } else {
      braveFailures++;
    }
  }
  if (braveFailures > 0) {
    warnings.push(`Brave search failed for ${braveFailures}/${searchResults.length} queries`);
  }

  const method = useJaccard ? 'jaccard-v1' : 'semantic-v2';

  if (urlSet.size === 0) {
    const emptyChunks = chunks.map(chunk => ({
      text: chunk.slice(0, 100),
      highestSimilarity: 0,
      matches: [],
    }));
    return {
      passed: true,
      overallScore: 0,
      threshold,
      warnings,
      method,
      chunks: emptyChunks,
      summary: buildSummary(emptyChunks),
    };
  }

  // 4. Fetch and extract text from each source URL (skip timed-out sources)
  const sourceUrls = [...urlSet];
  const sourceTextResults = await Promise.allSettled(sourceUrls.map(url => fetchAndExtract(url)));

  // Filter out failed/empty results and pair with URLs
  const sources: { url: string; text: string }[] = [];
  let fetchFailures = 0;
  for (let i = 0; i < sourceUrls.length; i++) {
    const result = sourceTextResults[i];
    if (result.status === 'fulfilled' && result.value.length > 0) {
      sources.push({ url: sourceUrls[i], text: result.value });
    } else {
      fetchFailures++;
    }
  }
  if (fetchFailures > 0) {
    warnings.push(`Failed to fetch ${fetchFailures}/${sourceUrls.length} source URLs`);
  }

  if (sources.length === 0) {
    const emptyChunks = chunks.map(chunk => ({
      text: chunk.slice(0, 100),
      highestSimilarity: 0,
      matches: [],
    }));
    return {
      passed: true,
      overallScore: 0,
      threshold,
      warnings,
      method,
      chunks: emptyChunks,
      summary: buildSummary(emptyChunks),
    };
  }

  // 5-6. Compare each chunk against each source
  let resultChunks: PlagiarismChunk[] = [];
  let actualMethod: 'semantic-v2' | 'jaccard-v1' = method;

  if (useJaccard) {
    resultChunks = compareWithJaccard(chunks, sources);
  } else {
    // Semantic mode: try embeddings, fall back to Jaccard on OpenAI failure
    try {
      const chunkEmbeddings = await Promise.all(
        chunks.map(chunk => cachedEmbedding(cacheKey(chunk), chunk))
      );

      const sourceEmbeddings = await Promise.all(
        sources.map(s => cachedEmbedding(cacheKey(s.url), s.text.slice(0, 2000)))
      );

      for (let ci = 0; ci < chunks.length; ci++) {
        const matches: PlagiarismMatchDetail[] = [];

        for (let si = 0; si < sources.length; si++) {
          const sim = cosineSimilarity(chunkEmbeddings[ci], sourceEmbeddings[si]);

          if (sim > 0.3) {
            matches.push({
              sourceUrl: sources[si].url,
              sourceText: sources[si].text.slice(0, 100),
              similarity: Math.round(sim * 100) / 100,
              matchType: 'semantic',
            });
          }
        }

        matches.sort((a, b) => b.similarity - a.similarity);

        resultChunks.push({
          text: chunks[ci].slice(0, 100),
          highestSimilarity: matches.length > 0 ? matches[0].similarity : 0,
          matches,
        });
      }
    } catch (error) {
      console.error('OpenAI embedding failed, falling back to Jaccard:', error instanceof Error ? error.message : error);
      actualMethod = 'jaccard-v1';
      warnings.push(`OpenAI embedding failed: ${error instanceof Error ? error.message : 'unknown error'}, fell back to Jaccard`);
      resultChunks = compareWithJaccard(chunks, sources);
    }
  }

  // 7. Aggregate results
  const maxSimilarity = resultChunks.reduce(
    (max, chunk) => Math.max(max, chunk.highestSimilarity),
    0,
  );
  const overallScore = Math.round(maxSimilarity * 100);
  const passed = overallScore < threshold;

  const result: PlagiarismResult = {
    passed,
    overallScore,
    threshold,
    warnings,
    method: actualMethod,
    chunks: resultChunks,
    summary: buildSummary(resultChunks),
  };

  // Borderline warning: score between 65-75% (just below default threshold)
  if (passed && overallScore >= 65 && overallScore <= 75) {
    result.warning = 'Borderline similarity detected. Review recommended.';
  }

  return result;
}

function compareWithJaccard(chunks: string[], sources: { url: string; text: string }[]): PlagiarismChunk[] {
  const resultChunks: PlagiarismChunk[] = [];

  for (const chunk of chunks) {
    const matches: PlagiarismMatchDetail[] = [];

    for (const source of sources) {
      const sim = jaccardSimilarity(chunk, source.text.slice(0, 2000));

      if (sim > 0.3) {
        matches.push({
          sourceUrl: source.url,
          sourceText: source.text.slice(0, 100),
          similarity: Math.round(sim * 100) / 100,
          matchType: 'jaccard',
        });
      }
    }

    matches.sort((a, b) => b.similarity - a.similarity);

    resultChunks.push({
      text: chunk.slice(0, 100),
      highestSimilarity: matches.length > 0 ? matches[0].similarity : 0,
      matches,
    });
  }

  return resultChunks;
}
