import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { checkPlagiarism } from './plagiarism.js';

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
});
