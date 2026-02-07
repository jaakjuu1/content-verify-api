import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { checkPlagiarism } from './plagiarism.js';
import { detectAI } from './ai-detection.js';

// Mock all utility modules
vi.mock('../utils/embeddings.js', () => ({
  generateEmbedding: vi.fn(),
}));

vi.mock('../utils/chunker.js', () => ({
  chunkText: vi.fn(),
}));

vi.mock('../utils/similarity.js', () => ({
  cosineSimilarity: vi.fn(),
  jaccardSimilarity: vi.fn(),
}));

vi.mock('../utils/fetcher.js', () => ({
  fetchAndExtract: vi.fn(),
}));

vi.mock('../utils/cache.js', () => ({
  getCachedEmbedding: vi.fn().mockReturnValue(null),
  setCachedEmbedding: vi.fn(),
  contentHash: vi.fn((text: string) => text),
}));

vi.mock('../utils/ai-signals/gptzero.js', () => ({
  checkGPTZero: vi.fn().mockResolvedValue({ available: false }),
}));

import { chunkText } from '../utils/chunker.js';
import { generateEmbedding } from '../utils/embeddings.js';
import { cosineSimilarity } from '../utils/similarity.js';
import { fetchAndExtract } from '../utils/fetcher.js';

const mockChunkText = vi.mocked(chunkText);
const mockGenerateEmbedding = vi.mocked(generateEmbedding);
const mockCosineSimilarity = vi.mocked(cosineSimilarity);
const mockFetchAndExtract = vi.mocked(fetchAndExtract);

const readme = readFileSync(resolve(import.meta.dirname, '../../README.md'), 'utf-8');

describe('README documentation accuracy', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.stubEnv('BRAVE_API_KEY', 'test-brave-key');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai-key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function mockBraveSearch(results: { url: string }[]) {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        web: { results: results.map(r => ({ url: r.url })) },
      }),
    }));
  }

  it('documents the v2 response format fields matching actual output', async () => {
    mockChunkText.mockReturnValue(['Test chunk long enough for phrase extraction here.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Source text content here.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.42);

    const result = await checkPlagiarism('Test chunk long enough for phrase extraction here.');

    // Verify every field from the README response example exists in actual output
    expect(result).toHaveProperty('passed');
    expect(result).toHaveProperty('overallScore');
    expect(result).toHaveProperty('threshold');
    expect(result).toHaveProperty('method');
    expect(result).toHaveProperty('chunks');

    expect(typeof result.passed).toBe('boolean');
    expect(typeof result.overallScore).toBe('number');
    expect(typeof result.threshold).toBe('number');
    expect(typeof result.method).toBe('string');
    expect(Array.isArray(result.chunks)).toBe(true);

    const chunk = result.chunks[0];
    expect(chunk).toHaveProperty('text');
    expect(chunk).toHaveProperty('highestSimilarity');
    expect(chunk).toHaveProperty('matches');

    const match = chunk.matches[0];
    expect(match).toHaveProperty('sourceUrl');
    expect(match).toHaveProperty('sourceText');
    expect(match).toHaveProperty('similarity');
    expect(match).toHaveProperty('matchType');
  });

  it('documents semantic-v2 as the method when OPENAI_API_KEY is set', async () => {
    mockChunkText.mockReturnValue(['Chunk text long enough for extraction testing here.']);
    mockBraveSearch([{ url: 'https://example.com' }]);
    mockFetchAndExtract.mockResolvedValue('Source.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2]);
    mockCosineSimilarity.mockReturnValue(0.5);

    const result = await checkPlagiarism('Chunk text long enough for extraction testing here.');
    expect(result.method).toBe('semantic-v2');
  });

  it('documents jaccard-v1 fallback when OPENAI_API_KEY is missing', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    mockChunkText.mockReturnValue(['Chunk text long enough for extraction testing here.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('Chunk text long enough for extraction testing here.');
    expect(result.method).toBe('jaccard-v1');
  });

  it('documents default threshold of 75', async () => {
    mockChunkText.mockReturnValue(['Chunk text long enough for extraction testing here.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('Chunk text long enough for extraction testing here.');
    expect(result.threshold).toBe(75);
  });

  describe('README content checks', () => {
    it('documents OPENAI_API_KEY in environment variables table', () => {
      expect(readme).toContain('OPENAI_API_KEY');
    });

    it('documents PLAGIARISM_THRESHOLD in environment variables table', () => {
      expect(readme).toContain('PLAGIARISM_THRESHOLD');
    });

    it('documents the semantic-v2 method', () => {
      expect(readme).toContain('semantic-v2');
    });

    it('documents the jaccard-v1 fallback', () => {
      expect(readme).toContain('jaccard-v1');
      expect(readme).toContain('OPENAI_API_KEY');
    });

    it('documents cost estimate per check', () => {
      expect(readme).toContain('$0.003-0.005');
    });

    it('documents the v2 response fields in the example', () => {
      expect(readme).toContain('"overallScore"');
      expect(readme).toContain('"threshold"');
      expect(readme).toContain('"method"');
      expect(readme).toContain('"chunks"');
      expect(readme).toContain('"highestSimilarity"');
      expect(readme).toContain('"sourceUrl"');
      expect(readme).toContain('"sourceText"');
      expect(readme).toContain('"matchType"');
    });

    it('describes semantic similarity with embeddings', () => {
      expect(readme).toContain('text-embedding-3-small');
      expect(readme).toContain('cosine similarity');
    });

    it('mentions embedding cache TTL', () => {
      expect(readme).toContain('1-hour TTL');
    });
  });

  describe('AI detection README content checks', () => {
    it('documents multi-signal-v2 as the method', () => {
      expect(readme).toContain('multi-signal-v2');
    });

    it('documents all 7 signal names in the signals table', () => {
      expect(readme).toContain('sentenceVariance');
      expect(readme).toContain('burstiness');
      expect(readme).toContain('vocabularyDiversity');
      expect(readme).toContain('repetition');
      expect(readme).toContain('transitions');
      expect(readme).toContain('perplexityProxy');
      expect(readme).toContain('gptzero');
    });

    it('documents signal weights matching the aggregator defaults', () => {
      expect(readme).toContain('0.20');
      expect(readme).toContain('0.15');
      expect(readme).toContain('0.10');
    });

    it('documents GPTZERO_API_KEY in environment variables table', () => {
      expect(readme).toContain('GPTZERO_API_KEY');
    });

    it('documents AI_DETECTION_THRESHOLD in environment variables table', () => {
      expect(readme).toContain('AI_DETECTION_THRESHOLD');
    });

    it('documents default threshold of 50 for AI detection', () => {
      expect(readme).toContain('default: 50');
    });

    it('documents confidence levels', () => {
      expect(readme).toContain('"confidence"');
    });

    it('documents the AI detection v2 response fields in the example', () => {
      expect(readme).toContain('"overallScore"');
      expect(readme).toContain('"threshold"');
      expect(readme).toContain('"method"');
      expect(readme).toContain('"signals"');
      expect(readme).toContain('"confidence"');
    });

    it('documents failedSignals behavior', () => {
      expect(readme).toContain('failedSignals');
    });
  });

  describe('AI detection response format matches actual output', () => {
    it('actual detectAI output has all fields documented in README', async () => {
      const text = 'The quick brown fox jumps over the lazy dog. This sentence is different in length and structure. Short one. Here is another sentence that varies quite a bit from the others. Variety is key. Some sentences are long and winding while others are terse. Writing naturally involves switching things up.';
      const result = await detectAI(text);

      // Verify every top-level field from the README response example
      expect(result).toHaveProperty('passed');
      expect(result).toHaveProperty('overallScore');
      expect(result).toHaveProperty('threshold');
      expect(result).toHaveProperty('confidence');
      expect(result).toHaveProperty('method');
      expect(result).toHaveProperty('signals');

      expect(result.method).toBe('multi-signal-v2');
      expect(typeof result.passed).toBe('boolean');
      expect(typeof result.overallScore).toBe('number');
      expect(typeof result.threshold).toBe('number');
      expect(['low', 'medium', 'high']).toContain(result.confidence);

      // Verify signal sub-objects exist as documented
      expect(result.signals).toHaveProperty('sentenceVariance');
      expect(result.signals).toHaveProperty('vocabularyDiversity');
      expect(result.signals).toHaveProperty('burstiness');
      expect(result.signals).toHaveProperty('repetition');
      expect(result.signals).toHaveProperty('transitions');
      expect(result.signals).toHaveProperty('perplexityProxy');
      expect(result.signals).toHaveProperty('gptzero');
    });

    it('actual signal results contain the fields shown in README example', async () => {
      const text = 'The quick brown fox jumps over the lazy dog. This sentence is different in length and structure. Short one. Here is another sentence that varies quite a bit from the others. Variety is key. Some sentences are long and winding while others are terse. Writing naturally involves switching things up.';
      const result = await detectAI(text);

      const sv = result.signals.sentenceVariance as Record<string, unknown>;
      expect(sv).toHaveProperty('score');
      expect(sv).toHaveProperty('stdDev');

      const vd = result.signals.vocabularyDiversity as Record<string, unknown>;
      expect(vd).toHaveProperty('score');
      expect(vd).toHaveProperty('typeTokenRatio');
      expect(vd).toHaveProperty('hapaxRatio');

      const bu = result.signals.burstiness as Record<string, unknown>;
      expect(bu).toHaveProperty('score');
      expect(bu).toHaveProperty('variance');

      const rep = result.signals.repetition as Record<string, unknown>;
      expect(rep).toHaveProperty('score');
      expect(rep).toHaveProperty('repeatedPhrases');
      expect(rep).toHaveProperty('repetitionRate');

      const tr = result.signals.transitions as Record<string, unknown>;
      expect(tr).toHaveProperty('score');
      expect(tr).toHaveProperty('transitionCount');
      expect(tr).toHaveProperty('transitionRate');

      const pp = result.signals.perplexityProxy as Record<string, unknown>;
      expect(pp).toHaveProperty('score');
      expect(pp).toHaveProperty('avgBigramRarity');
    });
  });
});
