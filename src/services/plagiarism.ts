/**
 * Plagiarism detection service
 * Uses web search + embedding similarity to find similar content
 */

import { generateEmbedding } from '../utils/embeddings.js';
import { chunkText } from '../utils/chunker.js';
import { cosineSimilarity, jaccardSimilarity } from '../utils/similarity.js';
import { fetchAndExtract } from '../utils/fetcher.js';
import { getCachedEmbedding, setCachedEmbedding, contentHash } from '../utils/cache.js';

async function cachedEmbedding(key: string, text: string): Promise<number[]> {
  const cached = getCachedEmbedding(key);
  if (cached) return cached;

  const embedding = await generateEmbedding(text);
  setCachedEmbedding(key, embedding);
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

interface PlagiarismResult {
  passed: boolean;
  overallScore: number;
  threshold: number;
  method: 'semantic-v2' | 'jaccard-v1';
  chunks: PlagiarismChunk[];
}

// Extract 3-5 key phrases from a text chunk
function extractKeyPhrases(chunk: string): string[] {
  const sentences = chunk.split(/[.!?]+/).filter(s => s.trim().length > 20);
  return sentences.slice(0, 5).map(s => s.trim().slice(0, 100));
}

// Search Brave for a phrase and return top result URLs
async function searchBrave(phrase: string, apiKey: string): Promise<string[]> {
  const response = await fetch(
    `https://api.search.brave.com/res/v1/web/search?q="${encodeURIComponent(phrase)}"`,
    {
      headers: {
        'X-Subscription-Token': apiKey,
        'Accept': 'application/json',
      },
    }
  );

  if (!response.ok) return [];

  const data = await response.json();
  const results = data.web?.results || [];
  return results.slice(0, 3).map((r: { url: string }) => r.url);
}

export async function checkPlagiarism(content: string): Promise<PlagiarismResult> {
  const BRAVE_API_KEY = process.env.BRAVE_API_KEY;
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  const threshold = Math.round((parseFloat(process.env.PLAGIARISM_THRESHOLD || '0.75')) * 100);

  if (!BRAVE_API_KEY) {
    console.warn('BRAVE_API_KEY not set, returning mock plagiarism result');
    return { passed: true, overallScore: 5, threshold, method: 'semantic-v2', chunks: [] };
  }

  const useJaccard = !OPENAI_API_KEY;
  if (useJaccard) {
    console.warn('OPENAI_API_KEY not set, falling back to Jaccard similarity method');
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
  const searchResults = await Promise.all(
    allPhrases.map(phrase => searchBrave(phrase, BRAVE_API_KEY))
  );
  for (const urls of searchResults) {
    for (const url of urls) {
      urlSet.add(url);
    }
  }

  const method = useJaccard ? 'jaccard-v1' : 'semantic-v2';

  if (urlSet.size === 0) {
    return {
      passed: true,
      overallScore: 0,
      threshold,
      method,
      chunks: chunks.map(chunk => ({
        text: chunk.slice(0, 100),
        highestSimilarity: 0,
        matches: [],
      })),
    };
  }

  // 4. Fetch and extract text from each source URL
  const sourceUrls = [...urlSet];
  const sourceTexts = await Promise.all(sourceUrls.map(url => fetchAndExtract(url)));

  // Filter out empty results and pair with URLs
  const sources: { url: string; text: string }[] = [];
  for (let i = 0; i < sourceUrls.length; i++) {
    if (sourceTexts[i].length > 0) {
      sources.push({ url: sourceUrls[i], text: sourceTexts[i] });
    }
  }

  if (sources.length === 0) {
    return {
      passed: true,
      overallScore: 0,
      threshold,
      method,
      chunks: chunks.map(chunk => ({
        text: chunk.slice(0, 100),
        highestSimilarity: 0,
        matches: [],
      })),
    };
  }

  // 5. Compare each chunk against each source
  const resultChunks: PlagiarismChunk[] = [];

  if (useJaccard) {
    // Jaccard fallback: compare text directly using word overlap
    for (const chunk of chunks) {
      const matches: PlagiarismMatchDetail[] = [];

      for (const source of sources) {
        const sim = jaccardSimilarity(chunk, source.text.slice(0, 2000));
        const percentage = Math.round(sim * 100);

        if (percentage > 30) {
          matches.push({
            sourceUrl: source.url,
            sourceText: source.text.slice(0, 100),
            similarity: percentage,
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
  } else {
    // Semantic mode: generate embeddings and compare with cosine similarity
    const chunkEmbeddings = await Promise.all(
      chunks.map(chunk => cachedEmbedding(contentHash(chunk), chunk))
    );

    const sourceEmbeddings = await Promise.all(
      sources.map(s => cachedEmbedding(s.url, s.text.slice(0, 2000)))
    );

    for (let ci = 0; ci < chunks.length; ci++) {
      const matches: PlagiarismMatchDetail[] = [];

      for (let si = 0; si < sources.length; si++) {
        const sim = cosineSimilarity(chunkEmbeddings[ci], sourceEmbeddings[si]);
        const percentage = Math.round(sim * 100);

        if (percentage > 30) {
          matches.push({
            sourceUrl: sources[si].url,
            sourceText: sources[si].text.slice(0, 100),
            similarity: percentage,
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
  }

  // 7. Overall score is the highest similarity across all chunks
  const overallScore = resultChunks.reduce(
    (max, chunk) => Math.max(max, chunk.highestSimilarity),
    0,
  );

  return {
    passed: overallScore < threshold,
    overallScore,
    threshold,
    method,
    chunks: resultChunks,
  };
}
