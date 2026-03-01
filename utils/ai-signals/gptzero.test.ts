import { describe, it, expect, vi, beforeEach } from 'vitest';
import { checkGPTZero } from './gptzero.js';

beforeEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('checkGPTZero', () => {
  it('returns available: false when GPTZERO_API_KEY is not set', async () => {
    vi.stubEnv('GPTZERO_API_KEY', '');
    const result = await checkGPTZero('Some text to check.');
    expect(result).toEqual({ available: false });
  });

  it('returns available: false when GPTZERO_API_KEY is undefined', async () => {
    delete process.env.GPTZERO_API_KEY;
    const result = await checkGPTZero('Some text to check.');
    expect(result).toEqual({ available: false });
  });

  it('calls GPTZero API with correct parameters when key is set', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key-123');
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        documents: [{ completely_generated_prob: 0.85 }],
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    await checkGPTZero('Test document text.');

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.gptzero.me/v2/predict/text');
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(options.headers['x-api-key']).toBe('test-key-123');
    expect(JSON.parse(options.body)).toEqual({ document: 'Test document text.' });
  });

  it('returns score from completely_generated_prob', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        documents: [{ completely_generated_prob: 0.72 }],
      }),
    }));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBe(72);
    expect(result.details).toContain('0.7200');
    expect(result.details).toContain('72/100');
  });

  it('returns score 0 for prob 0', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        documents: [{ completely_generated_prob: 0 }],
      }),
    }));

    const result = await checkGPTZero('Human text.');
    expect(result.available).toBe(true);
    expect(result.score).toBe(0);
  });

  it('returns score 100 for prob 1', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        documents: [{ completely_generated_prob: 1.0 }],
      }),
    }));

    const result = await checkGPTZero('AI text.');
    expect(result.available).toBe(true);
    expect(result.score).toBe(100);
  });

  it('handles API error response', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
    }));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBeUndefined();
    expect(result.details).toContain('429');
    expect(result.details).toContain('Too Many Requests');
  });

  it('handles missing completely_generated_prob in response', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ documents: [{}] }),
    }));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBeUndefined();
    expect(result.details).toContain('missing completely_generated_prob');
  });

  it('handles empty documents array', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ documents: [] }),
    }));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBeUndefined();
    expect(result.details).toContain('missing completely_generated_prob');
  });

  it('handles network error', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBeUndefined();
    expect(result.details).toContain('Network error');
  });

  it('handles timeout (abort)', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(
      new DOMException('The operation was aborted', 'AbortError')
    ));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBeUndefined();
    expect(result.details).toContain('aborted');
  });

  it('handles non-Error throw', async () => {
    vi.stubEnv('GPTZERO_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue('string error'));

    const result = await checkGPTZero('Some text.');
    expect(result.available).toBe(true);
    expect(result.score).toBeUndefined();
    expect(result.details).toContain('string error');
  });
});
