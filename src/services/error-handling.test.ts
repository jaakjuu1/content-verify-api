import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---- Plagiarism error handling tests ----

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

import { checkPlagiarism } from './plagiarism.js';
import { checkFacts } from './fact-check.js';
import { humanizeContent } from './humanizer.js';
import { generateEmbedding } from '../utils/embeddings.js';
import { chunkText } from '../utils/chunker.js';
import { cosineSimilarity, jaccardSimilarity } from '../utils/similarity.js';
import { fetchAndExtract } from '../utils/fetcher.js';

const mockChunkText = vi.mocked(chunkText);
const mockGenerateEmbedding = vi.mocked(generateEmbedding);
const mockJaccardSimilarity = vi.mocked(jaccardSimilarity);
const mockFetchAndExtract = vi.mocked(fetchAndExtract);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.stubEnv('BRAVE_API_KEY', 'test-brave-key');
  vi.stubEnv('OPENAI_API_KEY', 'test-openai-key');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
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

describe('plagiarism: OpenAI failure falls back to Jaccard', () => {
  it('falls back to jaccard-v1 when OpenAI embedding throws', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockRejectedValue(new Error('OpenAI API rate limit exceeded'));
    mockJaccardSimilarity.mockReturnValue(0.5);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.method).toBe('jaccard-v1');
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].matches[0].matchType).toBe('jaccard');
    expect(errorSpy).toHaveBeenCalledWith(
      'OpenAI embedding failed, falling back to Jaccard:',
      'OpenAI API rate limit exceeded'
    );
    errorSpy.mockRestore();
  });

  it('still produces valid scores after OpenAI fallback', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/source' }]);
    mockFetchAndExtract.mockResolvedValue('Some extracted text from the source page.');
    mockGenerateEmbedding.mockRejectedValue(new Error('Connection timeout'));
    mockJaccardSimilarity.mockReturnValue(0.85);

    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.overallScore).toBe(85);
    expect(result.passed).toBe(false);
  });
});

describe('plagiarism: Brave search failure returns partial results', () => {
  it('returns zero-score result when Brave search times out', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);

    // Simulate fetch that rejects (timeout/abort)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
    expect(result.chunks).toHaveLength(1);
  });
});

describe('plagiarism: fetchAndExtract failure handled gracefully', () => {
  it('skips failed source fetches and continues with successful ones', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);

    // Two search results
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        web: { results: [
          { url: 'https://example.com/good' },
          { url: 'https://example.com/bad' },
        ]},
      }),
    }));

    // First source succeeds, second rejects
    mockFetchAndExtract
      .mockResolvedValueOnce('Good source content.')
      .mockRejectedValueOnce(new Error('Fetch timeout'));

    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    vi.mocked(cosineSimilarity).mockReturnValue(0.5);

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    // Should still have results from the successful source
    expect(result.chunks).toHaveLength(1);
    expect(result.overallScore).toBe(50);
  });

  it('returns zero score when all fetches fail', async () => {
    mockChunkText.mockReturnValue(['This is a sentence that is long enough to be a key phrase for testing.']);
    mockBraveSearch([{ url: 'https://example.com/fail1' }, { url: 'https://example.com/fail2' }]);
    mockFetchAndExtract.mockRejectedValue(new Error('Network error'));

    const result = await checkPlagiarism('This is a sentence that is long enough to be a key phrase for testing.');

    expect(result.passed).toBe(true);
    expect(result.overallScore).toBe(0);
  });
});

describe('fact-check: Brave failure returns partial results', () => {
  it('returns claims as verified when Brave search fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network timeout')));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await checkFacts('The Earth was discovered in 1492. The population is 8 billion.');

    expect(result.passed).toBe(true);
    // Claims should still be extracted and returned as verified (graceful fallback)
    for (const claim of result.details) {
      expect(claim.verified).toBe(true);
      expect(claim.source).toBeNull();
    }
  });
});

describe('fact-check: Anthropic failure returns partial results', () => {
  it('returns claim with source but no AI verification when Anthropic fails', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-anthropic-key');

    let callCount = 0;
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      callCount++;
      if (typeof url === 'string' && url.includes('brave')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            web: { results: [{ url: 'https://example.com/source', description: 'A fact check source' }] },
          }),
        });
      }
      // Anthropic call fails
      return Promise.reject(new Error('Anthropic service unavailable'));
    }));

    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await checkFacts('The Earth was discovered in 1492.');

    expect(result.passed).toBe(true);
    // Should still get partial results with source URL from Brave
    if (result.details.length > 0) {
      expect(result.details[0].verified).toBe(true);
    }
  });
});

describe('humanizer: Anthropic failure returns original content', () => {
  it('returns original content when Anthropic API throws', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-anthropic-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('API timeout')));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const content = 'This is some AI-generated content that needs humanizing.';
    const result = await humanizeContent(content, 'casual');

    expect(result.humanizedContent).toBe(content);
    expect(result.passed).toBe(false);
  });

  it('returns original content when Anthropic API returns non-ok', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-anthropic-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      text: () => Promise.resolve('Internal Server Error'),
    }));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const content = 'This is some AI-generated content that needs humanizing.';
    const result = await humanizeContent(content, 'casual');

    expect(result.humanizedContent).toBe(content);
    expect(result.passed).toBe(false);
  });
});
