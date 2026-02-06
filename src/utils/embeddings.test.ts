import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateEmbedding } from './embeddings.js';

const mockCreate = vi.hoisted(() => vi.fn());

vi.mock('openai', () => {
  return {
    default: vi.fn(function () {
      return { embeddings: { create: mockCreate } };
    }),
  };
});

describe('generateEmbedding', () => {
  const fakeEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];

  beforeEach(() => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    mockCreate.mockReset();
    mockCreate.mockResolvedValue({
      data: [{ embedding: fakeEmbedding }],
    });
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('returns embedding array on success', async () => {
    const result = await generateEmbedding('hello world');
    expect(result).toEqual(fakeEmbedding);
    expect(mockCreate).toHaveBeenCalledWith({
      model: 'text-embedding-3-small',
      input: 'hello world',
    });
  });

  it('passes the OpenAI API key from env', async () => {
    const OpenAI = (await import('openai')).default;
    await generateEmbedding('test');
    expect(OpenAI).toHaveBeenCalledWith({ apiKey: 'test-key' });
  });

  it('throws if text is empty', async () => {
    await expect(generateEmbedding('')).rejects.toThrow('Text must be a non-empty string');
  });

  it('throws if text is only whitespace', async () => {
    await expect(generateEmbedding('   ')).rejects.toThrow('Text must be a non-empty string');
  });

  it('throws if OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    await expect(generateEmbedding('test')).rejects.toThrow('OPENAI_API_KEY environment variable is not set');
  });

  it('retries on server error and succeeds', async () => {
    const serverError = Object.assign(new Error('Server error'), { status: 500 });
    mockCreate.mockRejectedValueOnce(serverError);
    mockCreate.mockResolvedValueOnce({
      data: [{ embedding: fakeEmbedding }],
    });

    const promise = generateEmbedding('retry test');
    await vi.advanceTimersByTimeAsync(1000);
    const result = await promise;

    expect(result).toEqual(fakeEmbedding);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('retries with exponential backoff delays', async () => {
    const serverError = Object.assign(new Error('Server error'), { status: 500 });
    mockCreate.mockRejectedValueOnce(serverError);
    mockCreate.mockRejectedValueOnce(serverError);
    mockCreate.mockResolvedValueOnce({
      data: [{ embedding: fakeEmbedding }],
    });

    const promise = generateEmbedding('backoff test');

    // First retry after 1s
    await vi.advanceTimersByTimeAsync(1000);
    // Second retry after 2s
    await vi.advanceTimersByTimeAsync(2000);

    const result = await promise;
    expect(result).toEqual(fakeEmbedding);
    expect(mockCreate).toHaveBeenCalledTimes(3);
  });

  it('throws after exhausting all retries', async () => {
    const serverError = Object.assign(new Error('Server error'), { status: 500 });
    mockCreate.mockRejectedValueOnce(serverError);
    mockCreate.mockRejectedValueOnce(serverError);
    mockCreate.mockRejectedValueOnce(serverError);

    const promise = generateEmbedding('fail test');
    // Attach rejection handler before advancing timers to avoid unhandled rejection
    const assertion = expect(promise).rejects.toThrow('Failed to generate embedding after 3 retries');
    // Advance past both delays: 1s (attempt 0→1) + 2s (attempt 1→2)
    await vi.advanceTimersByTimeAsync(3000);
    await assertion;
  });

  it('does not retry on 4xx client errors (except 429)', async () => {
    const clientError = Object.assign(new Error('Bad request'), { status: 400 });
    mockCreate.mockRejectedValueOnce(clientError);

    await expect(generateEmbedding('bad request')).rejects.toThrow('Bad request');
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('retries on 429 rate limit errors', async () => {
    const rateLimitError = Object.assign(new Error('Rate limited'), { status: 429 });
    mockCreate.mockRejectedValueOnce(rateLimitError);
    mockCreate.mockResolvedValueOnce({
      data: [{ embedding: fakeEmbedding }],
    });

    const promise = generateEmbedding('rate limited');
    await vi.advanceTimersByTimeAsync(1000);
    const result = await promise;

    expect(result).toEqual(fakeEmbedding);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });
});
