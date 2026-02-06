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
}));

vi.mock('../utils/fetcher.js', () => ({
  fetchAndExtract: vi.fn(),
}));

import { generateEmbedding } from '../utils/embeddings.js';
import { chunkText } from '../utils/chunker.js';
import { cosineSimilarity } from '../utils/similarity.js';
import { fetchAndExtract } from '../utils/fetcher.js';

const mockChunkText = vi.mocked(chunkText);
const mockGenerateEmbedding = vi.mocked(generateEmbedding);
const mockCosineSimilarity = vi.mocked(cosineSimilarity);
const mockFetchAndExtract = vi.mocked(fetchAndExtract);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.stubEnv('BRAVE_API_KEY', 'test-brave-key');
  vi.stubEnv('OPENAI_API_KEY', 'test-openai-key');
});

afterEach(() => {
  vi.unstubAllEnvs();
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
    expect(result).toEqual({ passed: true, score: 5, matches: [] });
  });

  it('returns mock result when OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');

    const result = await checkPlagiarism('Some text to check.');
    expect(result).toEqual({ passed: true, score: 5, matches: [] });
  });

  it('chunks input text and extracts phrases', async () => {
    mockChunkText.mockReturnValue(['This is a sufficiently long sentence for extraction.']);
    mockBraveSearch([]);

    await checkPlagiarism('This is a sufficiently long sentence for extraction.');

    expect(mockChunkText).toHaveBeenCalledWith('This is a sufficiently long sentence for extraction.', 500);
  });

  it('returns passing result when no search results found', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([]);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result).toEqual({ passed: true, score: 0, matches: [] });
  });

  it('returns passing result when all fetched sources are empty', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/page1' }]);
    mockFetchAndExtract.mockResolvedValue('');

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result).toEqual({ passed: true, score: 0, matches: [] });
  });

  it('detects high similarity matches', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.85);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(false);
    expect(result.score).toBe(85);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].sourceUrl).toBe('https://example.com/source');
    expect(result.matches[0].similarity).toBe(85);
  });

  it('passes when similarity is below threshold', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.35);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.score).toBe(35);
    expect(result.matches).toHaveLength(1);
  });

  it('filters out matches with similarity below 30%', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Unrelated content.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.2);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.score).toBe(0);
    expect(result.matches).toHaveLength(0);
  });

  it('deduplicates matches by URL keeping highest similarity', async () => {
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

    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].similarity).toBe(80);
    expect(result.score).toBe(80);
  });

  it('limits matches to 10 results', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);

    // Create 15 unique URLs
    const urls = Array.from({ length: 15 }, (_, i) => ({ url: `https://example.com/page${i}` }));
    mockBraveSearch(urls);
    mockFetchAndExtract.mockResolvedValue('Content from source.');
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockCosineSimilarity.mockReturnValue(0.6);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.matches.length).toBeLessThanOrEqual(10);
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

    expect(result).toEqual({ passed: true, score: 0, matches: [] });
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
});
