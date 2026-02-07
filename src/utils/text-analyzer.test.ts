import { describe, it, expect } from 'vitest';
import { tokenize, sentenceSplit, getStats } from './text-analyzer.js';

describe('tokenize', () => {
  it('returns empty array for empty string', () => {
    expect(tokenize('')).toEqual([]);
  });

  it('returns empty array for whitespace-only string', () => {
    expect(tokenize('   \n\t  ')).toEqual([]);
  });

  it('splits simple sentence into words', () => {
    expect(tokenize('Hello world')).toEqual(['Hello', 'world']);
  });

  it('ignores punctuation', () => {
    expect(tokenize('Hello, world!')).toEqual(['Hello', 'world']);
  });

  it('handles multiple spaces between words', () => {
    expect(tokenize('one   two    three')).toEqual(['one', 'two', 'three']);
  });

  it('handles contractions', () => {
    expect(tokenize("don't can't")).toEqual(["don't", "can't"]);
  });

  it('handles numbers', () => {
    expect(tokenize('There are 42 items')).toEqual(['There', 'are', '42', 'items']);
  });

  it('returns empty array for null-ish input', () => {
    expect(tokenize(null as unknown as string)).toEqual([]);
    expect(tokenize(undefined as unknown as string)).toEqual([]);
  });
});

describe('sentenceSplit', () => {
  it('returns empty array for empty string', () => {
    expect(sentenceSplit('')).toEqual([]);
  });

  it('returns empty array for whitespace-only string', () => {
    expect(sentenceSplit('   ')).toEqual([]);
  });

  it('splits text by periods', () => {
    const result = sentenceSplit('First sentence. Second sentence.');
    expect(result).toEqual(['First sentence.', 'Second sentence.']);
  });

  it('splits text by question marks', () => {
    const result = sentenceSplit('What is this? I wonder.');
    expect(result).toEqual(['What is this?', 'I wonder.']);
  });

  it('splits text by exclamation marks', () => {
    const result = sentenceSplit('Wow! Amazing! Great.');
    expect(result).toEqual(['Wow!', 'Amazing!', 'Great.']);
  });

  it('handles mixed punctuation', () => {
    const result = sentenceSplit('Really? Yes! Okay.');
    expect(result).toEqual(['Really?', 'Yes!', 'Okay.']);
  });

  it('returns whole text as one sentence when no punctuation', () => {
    expect(sentenceSplit('No punctuation here')).toEqual(['No punctuation here']);
  });

  it('returns empty array for null-ish input', () => {
    expect(sentenceSplit(null as unknown as string)).toEqual([]);
  });
});

describe('getStats', () => {
  it('returns zeros for empty text', () => {
    expect(getStats('')).toEqual({
      wordCount: 0,
      sentenceCount: 0,
      avgSentenceLength: 0,
      uniqueWords: 0,
    });
  });

  it('computes correct stats for simple text', () => {
    const stats = getStats('The cat sat. The dog ran.');
    expect(stats.wordCount).toBe(6);
    expect(stats.sentenceCount).toBe(2);
    expect(stats.avgSentenceLength).toBe(3);
    expect(stats.uniqueWords).toBe(5); // the, cat, sat, dog, ran
  });

  it('counts unique words case-insensitively', () => {
    const stats = getStats('Hello hello HELLO.');
    expect(stats.wordCount).toBe(3);
    expect(stats.uniqueWords).toBe(1);
  });

  it('handles text with no sentence punctuation', () => {
    const stats = getStats('just some words');
    expect(stats.wordCount).toBe(3);
    expect(stats.sentenceCount).toBe(1);
    expect(stats.avgSentenceLength).toBe(3);
    expect(stats.uniqueWords).toBe(3);
  });

  it('handles single word', () => {
    const stats = getStats('Hello.');
    expect(stats.wordCount).toBe(1);
    expect(stats.sentenceCount).toBe(1);
    expect(stats.avgSentenceLength).toBe(1);
    expect(stats.uniqueWords).toBe(1);
  });
});
