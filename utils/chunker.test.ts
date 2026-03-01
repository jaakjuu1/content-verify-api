import { describe, it, expect } from 'vitest';
import { chunkText } from './chunker.js';

describe('chunkText', () => {
  it('returns empty array for empty string', () => {
    expect(chunkText('')).toEqual([]);
  });

  it('returns empty array for whitespace-only string', () => {
    expect(chunkText('   ')).toEqual([]);
  });

  it('returns single chunk when text is shorter than maxChars', () => {
    const text = 'Short sentence.';
    expect(chunkText(text, 500)).toEqual([text]);
  });

  it('returns single chunk when text equals maxChars', () => {
    const text = 'A'.repeat(500);
    expect(chunkText(text, 500)).toEqual([text]);
  });

  it('splits at sentence boundaries', () => {
    const s1 = 'First sentence. ';
    const s2 = 'Second sentence. ';
    const s3 = 'Third sentence. ';
    const text = s1 + s2 + s3;
    // maxChars small enough to force split after first two sentences
    const chunks = chunkText(text, 35);
    expect(chunks.length).toBeGreaterThan(1);
    // Each chunk should end at or near a sentence boundary
    expect(chunks[0]).toContain('sentence.');
  });

  it('creates overlapping chunks (~50 chars overlap)', () => {
    const sentences = Array.from({ length: 10 }, (_, i) => `Sentence number ${i + 1} is here. `);
    const text = sentences.join('');
    const chunks = chunkText(text, 100);

    expect(chunks.length).toBeGreaterThan(1);

    // Verify overlap: the end of chunk N should appear at the start of chunk N+1
    for (let i = 0; i < chunks.length - 1; i++) {
      const endOfCurrent = chunks[i].slice(-30);
      expect(chunks[i + 1]).toContain(endOfCurrent);
    }
  });

  it('handles text with exclamation marks and question marks', () => {
    const text = 'What is this? It is amazing! Really truly great. Yes indeed. ';
    const chunks = chunkText(text, 30);
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('falls back to hard splits when no sentence boundaries exist', () => {
    const text = 'a'.repeat(200);
    const chunks = chunkText(text, 80);
    expect(chunks.length).toBeGreaterThan(1);
    // Hard splits should still produce overlap
    expect(chunks[0].length).toBe(80);
    // Second chunk starts with overlap from end of first
    const overlapRegion = chunks[0].slice(-50);
    expect(chunks[1].startsWith(overlapRegion)).toBe(true);
  });

  it('uses default maxChars of 500', () => {
    const sentences = Array.from({ length: 30 }, (_, i) => `This is test sentence ${i}. `);
    const text = sentences.join('');
    const chunks = chunkText(text);
    // With default 500 chars, long text should be split
    expect(chunks.length).toBeGreaterThan(1);
    // First chunk should be <= 500 chars (may exceed slightly due to sentence grouping)
    // but the function groups full sentences, so we just check it's reasonable
    for (const chunk of chunks.slice(0, -1)) {
      // Chunks (except last) should be in the ballpark of maxChars + overlap
      expect(chunk.length).toBeLessThan(600);
    }
  });

  it('preserves all original text content across chunks', () => {
    const text = 'Alpha sentence. Beta sentence. Gamma sentence. Delta sentence. ';
    const chunks = chunkText(text, 35);
    // The first chunk + non-overlapping parts of subsequent chunks should cover all text
    // At minimum, every sentence must appear in at least one chunk
    for (const sentence of ['Alpha sentence.', 'Beta sentence.', 'Gamma sentence.', 'Delta sentence.']) {
      const found = chunks.some(chunk => chunk.includes(sentence));
      expect(found).toBe(true);
    }
  });
});
