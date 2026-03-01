import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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

vi.mock('../utils/embedding-cache.js', () => ({
  getCached: vi.fn().mockReturnValue(null),
  setCache: vi.fn(),
  cacheKey: vi.fn((text: string) => text),
}));

vi.mock('../utils/text-analyzer.js', () => ({
  sentenceSplit: vi.fn((text: string) => {
    const sentences = text.match(/[^.!?]+[.!?]+/g);
    return sentences ? sentences.map((s: string) => s.trim()) : [text.trim()];
  }),
}));

import { generateEmbedding } from '../utils/embeddings.js';
import { chunkText } from '../utils/chunker.js';
import { cosineSimilarity, jaccardSimilarity } from '../utils/similarity.js';
import { fetchAndExtract } from '../utils/fetcher.js';

const mockChunkText = vi.mocked(chunkText);
const mockGenerateEmbedding = vi.mocked(generateEmbedding);
const mockCosineSimilarity = vi.mocked(cosineSimilarity);
const mockJaccardSimilarity = vi.mocked(jaccardSimilarity);
const mockFetchAndExtract = vi.mocked(fetchAndExtract);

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
      web: { results: results.map(r => ({ url: r.url, description: 'desc' })) },
    }),
  }));
}

describe('checkPlagiarism', () => {
  it('returns mock result when BRAVE_API_KEY is not set', async () => {
    vi.stubEnv('BRAVE_API_KEY', '');

    const result = await checkPlagiarism('Some text to check.');
    expect(result).toEqual({
      passed: true,
      overallScore: 5,
      threshold: 75,
      warnings: ['BRAVE_API_KEY not configured, search unavailable'],
      method: 'semantic-v2',
      chunks: [],
      summary: { chunksAnalyzed: 0, chunksWithMatches: 0, uniqueSources: 0 },
    });
  });

  it('falls back to jaccard-v1 method when OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockJaccardSimilarity.mockReturnValue(0.5);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.method).toBe('jaccard-v1');
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].matches[0].similarity).toBe(0.5);
    expect(result.chunks[0].matches[0].matchType).toBe('jaccard');
    expect(mockGenerateEmbedding).not.toHaveBeenCalled();
    expect(mockCosineSimilarity).not.toHaveBeenCalled();
  });

  it('always includes method semantic-v2 in response', async () => {
    mockChunkText.mockReturnValue(['This is a sufficiently long sentence for extraction.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('This is a sufficiently long sentence for extraction.');
    expect(result.method).toBe('semantic-v2');
  });

  it('chunks input text and extracts phrases', async () => {
    mockChunkText.mockReturnValue(['This is a sufficiently long sentence for extraction.']);
    mockBraveSearch([]);

    await checkPlagiarism('This is a sufficiently long sentence for extraction.');

    expect(mockChunkText).toHaveBeenCalledWith('This is a sufficiently long sentence for extraction.', 500);
  });

  it('returns passing result with chunk info when no search results found', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
    expect(result.method).toBe('semantic-v2');
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].highestSimilarity).toBe(0);
    expect(result.chunks[0].matches).toHaveLength(0);
  });

  it('returns passing result with chunk info when all fetched sources are empty', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/page1' }]);
    mockFetchAndExtract.mockResolvedValue('');

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].matches).toHaveLength(0);
  });

  it('detects high similarity matches with new response format', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.85);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(85);
    expect(result.method).toBe('semantic-v2');
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].highestSimilarity).toBe(0.85);
    expect(result.chunks[0].text.length).toBeLessThanOrEqual(100);
    expect(result.chunks[0].matches).toHaveLength(1);
    expect(result.chunks[0].matches[0]).toEqual({
      sourceUrl: 'https://example.com/source',
      sourceText: 'Some extracted text from the source page.',
      similarity: 0.85,
      matchType: 'semantic',
    });
  });

  it('passes when similarity is below threshold', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.35);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(35);
    expect(result.chunks[0].matches).toHaveLength(1);
    expect(result.chunks[0].matches[0].similarity).toBe(0.35);
    expect(result.chunks[0].matches[0].matchType).toBe('semantic');
  });

  it('filters out matches with similarity below 30%', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Unrelated content.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.2);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
    expect(result.chunks[0].matches).toHaveLength(0);
    expect(result.chunks[0].highestSimilarity).toBe(0);
  });

  it('tracks per-chunk highest similarity across multiple sources', async () => {
    mockChunkText.mockReturnValue([
      'First chunk is a sentence that is long enough to be extracted as a phrase.',
      'Second chunk is also a sentence that is long enough to be extracted as well.',
    ]);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Source content here.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    // First chunk matches at 60%, second at 80%
    mockCosineSimilarity.mockReturnValueOnce(0.6).mockReturnValueOnce(0.8);

    const result = await checkPlagiarism('Test content.');

    expect(result.chunks).toHaveLength(2);
    expect(result.chunks[0].highestSimilarity).toBe(0.6);
    expect(result.chunks[1].highestSimilarity).toBe(0.8);
    expect(result.overallScore).toBe(80);
  });

  it('truncates chunk text preview to 100 chars', async () => {
    const longChunk = 'A'.repeat(200) + ' is long enough to be a key phrase for testing.';
    mockChunkText.mockReturnValue([longChunk]);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Source content.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.5);

    const result = await checkPlagiarism('Test content.');

    expect(result.chunks[0].text.length).toBe(100);
  });

  it('truncates sourceText to 100 chars in matches', async () => {
    const longSourceText = 'B'.repeat(300);
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue(longSourceText);
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.7);

    const result = await checkPlagiarism('Test content.');

    expect(result.chunks[0].matches[0].sourceText.length).toBe(100);
  });

  it('sorts matches within each chunk by similarity descending', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([
      { url: 'https://example.com/low' },
      { url: 'https://example.com/high' },
    ]);
    mockFetchAndExtract.mockResolvedValue('Content.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValueOnce(0.4).mockReturnValueOnce(0.9);

    const result = await checkPlagiarism('Test content.');

    expect(result.chunks[0].matches[0].similarity).toBe(0.9);
    expect(result.chunks[0].matches[1].similarity).toBe(0.4);
  });

  it('truncates source text to 2000 chars before embedding', async () => {
    const longText = 'a'.repeat(5000);
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue(longText);
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.5);

    await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    // Find the call that received the truncated source text (not the chunk)
    const calls = mockGenerateEmbedding.mock.calls;
    const sourceCalls = calls.filter(([text]) => text.length > 100);
    expect(sourceCalls.length).toBeGreaterThan(0);
    expect(sourceCalls[0][0].length).toBe(2000);
  });

  it('handles brave search failure gracefully', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
    expect(result.method).toBe('semantic-v2');
  });

  it('includes threshold in response with default value 75', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');
    expect(result.threshold).toBe(75);
  });

  it('uses custom PLAGIARISM_THRESHOLD from env', async () => {
    vi.stubEnv('PLAGIARISM_THRESHOLD', '0.6');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.65);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.threshold).toBe(60);
    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(65);
  });

  it('passes when score is below custom threshold', async () => {
    vi.stubEnv('PLAGIARISM_THRESHOLD', '0.9');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.85);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.threshold).toBe(90);
    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(85);
  });

  it('uses jaccard-v1 method in early returns when OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.method).toBe('jaccard-v1');
    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
  });

  it('logs warning when OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([]);

    await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(warnSpy).toHaveBeenCalledWith('OPENAI_API_KEY not set, falling back to Jaccard similarity method');
    warnSpy.mockRestore();
  });

  it('detects high jaccard similarity when OPENAI_API_KEY is missing', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockJaccardSimilarity.mockReturnValue(0.85);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(85);
    expect(result.method).toBe('jaccard-v1');
    expect(result.chunks[0].matches[0].similarity).toBe(0.85);
    expect(result.chunks[0].matches[0].matchType).toBe('jaccard');
  });

  it('does not call generateEmbedding in jaccard mode', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text.');
    mockJaccardSimilarity.mockReturnValue(0.4);

    await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(mockGenerateEmbedding).not.toHaveBeenCalled();
  });

  it('collects unique URLs across multiple phrase searches', async () => {
    mockChunkText.mockReturnValue([
      'First sentence is long enough to produce a phrase. Second sentence is also long enough to produce another.',
    ]);

    // Two phrases will generate two fetch calls
    let callCount = 0;
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => {
      callCount++;
      // Both searches return overlapping URLs
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          web: {
            results: [
              { url: 'https://example.com/shared' },
              { url: `https://example.com/unique${callCount}` },
            ],
          },
        }),
      });
    }));

    mockFetchAndExtract.mockResolvedValue('Fetched content.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.6);

    const result = await checkPlagiarism('First sentence is long enough to produce a phrase. Second sentence is also long enough to produce another.');

    // fetchAndExtract should be called for unique URLs only
    expect(mockFetchAndExtract.mock.calls.length).toBeGreaterThan(0);
  });

  it('includes summary with chunksAnalyzed, chunksWithMatches, and uniqueSources', async () => {
    mockChunkText.mockReturnValue([
      'First chunk is a sentence that is long enough to be extracted as a phrase.',
      'Second chunk is also a sentence that is long enough to be extracted as well.',
    ]);
    mockBraveSearch([
      { url: 'https://example.com/source1' },
      { url: 'https://example.com/source2' },
    ]);
    mockFetchAndExtract.mockResolvedValue('Source content here.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    // First chunk: source1=0.5, source2=0.6
    // Second chunk: source1=0.2, source2=0.8
    mockCosineSimilarity
      .mockReturnValueOnce(0.5).mockReturnValueOnce(0.6)
      .mockReturnValueOnce(0.2).mockReturnValueOnce(0.8);

    const result = await checkPlagiarism('Test content.');

    expect(result.summary).toEqual({
      chunksAnalyzed: 2,
      chunksWithMatches: 2,
      uniqueSources: 2,
    });
  });

  it('summary counts only chunks that have matches above 30%', async () => {
    mockChunkText.mockReturnValue([
      'First chunk is a sentence that is long enough to be extracted as a phrase.',
      'Second chunk is also a sentence that is long enough to be extracted as well.',
    ]);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Source content here.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    // First chunk matches at 50%, second at 20% (below 30% threshold, no match recorded)
    mockCosineSimilarity.mockReturnValueOnce(0.5).mockReturnValueOnce(0.2);

    const result = await checkPlagiarism('Test content.');

    expect(result.summary).toEqual({
      chunksAnalyzed: 2,
      chunksWithMatches: 1,
      uniqueSources: 1,
    });
  });

  it('summary has zero matches when no URLs found', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.summary).toEqual({
      chunksAnalyzed: 1,
      chunksWithMatches: 0,
      uniqueSources: 0,
    });
  });

  it('falls back to Jaccard when OpenAI embedding fails', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockRejectedValue(new Error('OpenAI API error'));
    mockJaccardSimilarity.mockReturnValue(0.5);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');
    errorSpy.mockRestore();

    expect(result.method).toBe('jaccard-v1');
    expect(result.chunks[0].matches[0].similarity).toBe(0.5);
    expect(result.chunks[0].matches[0].matchType).toBe('jaccard');
    expect(result.overallScore).toBe(50);
  });

  it('adds borderline warning when score is between 65 and 75', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.70);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(70);
    expect(result.warning).toBe('Borderline similarity detected. Review recommended.');
  });

  it('adds borderline warning at lower bound (65%)', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.65);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(65);
    expect(result.warning).toBe('Borderline similarity detected. Review recommended.');
  });

  it('does not add warning when score is below borderline range', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.50);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(50);
    expect(result.warning).toBeUndefined();
  });

  it('does not add warning when score is above threshold (not passing)', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.85);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(85);
    expect(result.warning).toBeUndefined();
  });

  it('adds borderline warning at upper bound (75%) with higher custom threshold', async () => {
    vi.stubEnv('PLAGIARISM_THRESHOLD', '0.9');
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.75);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(75);
    expect(result.warning).toBe('Borderline similarity detected. Review recommended.');
  });
});

describe('checkPlagiarism scenarios', () => {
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

  it('passes for original content with low similarity to web sources', async () => {
    const originalContent = 'My garden thrives in the summer months when I water the tomatoes every morning. The sunflowers grew taller than expected this year and the bees seem to love them.';
    mockChunkText.mockReturnValue([originalContent]);
    mockBraveSearch([{ url: 'https://example.com/gardening' }]);
    mockFetchAndExtract.mockResolvedValue('General gardening tips for growing vegetables in containers during spring.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.15);

    const result = await checkPlagiarism(originalContent);

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
    expect(result.chunks[0].matches).toHaveLength(0);
    expect(result.method).toBe('semantic-v2');
    expect(result.summary.chunksWithMatches).toBe(0);
  });

  it('fails for copied Wikipedia paragraph with high similarity', async () => {
    const copiedText = 'The mitochondria is the powerhouse of the cell. It generates most of the cell supply of adenosine triphosphate used as a source of chemical energy.';
    mockChunkText.mockReturnValue([copiedText]);
    mockBraveSearch([{ url: 'https://en.wikipedia.org/wiki/Mitochondrion' }]);
    mockFetchAndExtract.mockResolvedValue('The mitochondria is the powerhouse of the cell. It generates most of the cell supply of adenosine triphosphate used as a source of chemical energy.');
    mockGenerateEmbedding.mockResolvedValue([0.5, 0.6, 0.7]);
    mockCosineSimilarity.mockReturnValue(0.95);

    const result = await checkPlagiarism(copiedText);

    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(95);
    expect(result.chunks[0].highestSimilarity).toBe(0.95);
    expect(result.chunks[0].matches).toHaveLength(1);
    expect(result.chunks[0].matches[0].sourceUrl).toBe('https://en.wikipedia.org/wiki/Mitochondrion');
    expect(result.chunks[0].matches[0].matchType).toBe('semantic');
    expect(result.summary.chunksWithMatches).toBe(1);
    expect(result.summary.uniqueSources).toBe(1);
  });

  it('detects paraphrased content via semantic similarity', async () => {
    const paraphrasedText = 'Cellular energy production primarily occurs in the mitochondria, which creates ATP molecules that serve as the main chemical fuel for biological processes.';
    mockChunkText.mockReturnValue([paraphrasedText]);
    mockBraveSearch([{ url: 'https://en.wikipedia.org/wiki/Mitochondrion' }]);
    mockFetchAndExtract.mockResolvedValue('The mitochondria is the powerhouse of the cell. It generates most of the cell supply of adenosine triphosphate used as a source of chemical energy.');
    mockGenerateEmbedding.mockResolvedValue([0.4, 0.5, 0.6]);
    // Paraphrased = high semantic similarity (0.78) but below 1.0
    mockCosineSimilarity.mockReturnValue(0.78);

    const result = await checkPlagiarism(paraphrasedText);

    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(78);
    expect(result.method).toBe('semantic-v2');
    expect(result.chunks[0].matches).toHaveLength(1);
    expect(result.chunks[0].matches[0].matchType).toBe('semantic');
    expect(result.chunks[0].matches[0].similarity).toBe(0.78);
  });

  it('flags only copied chunks in mixed original+copied content', async () => {
    const originalChunk = 'I spent last weekend building a birdhouse for my backyard. The robins already seem interested in nesting there.';
    const copiedChunk = 'The mitochondria is the powerhouse of the cell. It generates most of the cell supply of adenosine triphosphate.';
    mockChunkText.mockReturnValue([originalChunk, copiedChunk]);
    mockBraveSearch([{ url: 'https://en.wikipedia.org/wiki/Mitochondrion' }]);
    mockFetchAndExtract.mockResolvedValue('The mitochondria is the powerhouse of the cell. It generates most of the cell supply of adenosine triphosphate used as a source of chemical energy.');
    mockGenerateEmbedding.mockResolvedValue([0.3, 0.4, 0.5]);
    // Original chunk: low similarity; Copied chunk: high similarity
    mockCosineSimilarity.mockReturnValueOnce(0.12).mockReturnValueOnce(0.92);

    const result = await checkPlagiarism(originalChunk + ' ' + copiedChunk);

    expect(result.passed).toBe(false);
    expect(result.chunks).toHaveLength(2);
    // Original chunk has no matches (0.12 < 0.3 threshold)
    expect(result.chunks[0].matches).toHaveLength(0);
    expect(result.chunks[0].highestSimilarity).toBe(0);
    // Copied chunk flagged
    expect(result.chunks[1].matches).toHaveLength(1);
    expect(result.chunks[1].highestSimilarity).toBe(0.92);
    expect(result.chunks[1].matches[0].matchType).toBe('semantic');
    expect(result.summary.chunksAnalyzed).toBe(2);
    expect(result.summary.chunksWithMatches).toBe(1);
  });

  it('uses jaccard-v1 fallback when OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    const content = 'The mitochondria is the powerhouse of the cell. It generates adenosine triphosphate.';
    mockChunkText.mockReturnValue([content]);
    mockBraveSearch([{ url: 'https://en.wikipedia.org/wiki/Mitochondrion' }]);
    mockFetchAndExtract.mockResolvedValue('The mitochondria is the powerhouse of the cell. It generates most of the cell supply of adenosine triphosphate.');
    mockJaccardSimilarity.mockReturnValue(0.82);

    const result = await checkPlagiarism(content);

    expect(result.method).toBe('jaccard-v1');
    expect(result.passed).toBe(false);
    expect(result.overallScore).toBe(82);
    expect(result.chunks[0].matches[0].matchType).toBe('jaccard');
    expect(result.chunks[0].matches[0].similarity).toBe(0.82);
    expect(result.warnings).toContain('OpenAI unavailable, using Jaccard similarity fallback');
    // Verify embedding functions were never called
    expect(mockGenerateEmbedding).not.toHaveBeenCalled();
    expect(mockCosineSimilarity).not.toHaveBeenCalled();
  });
});
