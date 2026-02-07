import { describe, it, expect } from 'vitest';
import { detectTransitionOveruse } from './transitions.js';

describe('detectTransitionOveruse', () => {
  it('returns score 0 for empty text', () => {
    const result = detectTransitionOveruse('');
    expect(result.score).toBe(0);
    expect(result.transitionCount).toBe(0);
    expect(result.transitionRate).toBe(0);
    expect(result.flaggedWords).toEqual([]);
    expect(result.details).toBe('Not enough words for transition analysis.');
  });

  it('returns score 0 for text with fewer than 10 words', () => {
    const result = detectTransitionOveruse('However this is short text only.');
    expect(result.score).toBe(0);
    expect(result.details).toBe('Not enough words for transition analysis.');
  });

  it('returns low score for natural text with few transitions', () => {
    const result = detectTransitionOveruse(
      'The cat sat on the mat and looked around the room. It was a quiet afternoon with nothing much happening. The sun came through the window and made patterns on the floor.'
    );
    expect(result.score).toBeLessThan(50);
    expect(result.transitionRate).toBeLessThan(0.03);
  });

  it('returns high score for text overloaded with transition words', () => {
    const result = detectTransitionOveruse(
      'However the results were clear. Furthermore the data supports this claim. Moreover the evidence is compelling. Additionally we found new patterns. Consequently the model performs well. Therefore we can conclude this works. Nevertheless some concerns remain. Subsequently we tested again. Accordingly the system was updated. Ultimately the approach proved effective.'
    );
    expect(result.score).toBeGreaterThanOrEqual(50);
    expect(result.transitionCount).toBeGreaterThanOrEqual(8);
    expect(result.flaggedWords.length).toBeGreaterThanOrEqual(5);
  });

  it('detects specific transition words', () => {
    const result = detectTransitionOveruse(
      'However the first point is valid. Furthermore the second point adds clarity. Moreover the third point reinforces the argument presented here today in this document.'
    );
    expect(result.flaggedWords).toContain('however');
    expect(result.flaggedWords).toContain('furthermore');
    expect(result.flaggedWords).toContain('moreover');
  });

  it('flaggedWords are deduplicated', () => {
    const result = detectTransitionOveruse(
      'However the results show improvement. However the costs remain high. However we should proceed with caution in our planning and execution of the project goals.'
    );
    const uniqueCount = new Set(result.flaggedWords).size;
    expect(uniqueCount).toBe(result.flaggedWords.length);
    expect(result.transitionCount).toBe(3);
  });

  it('score is always between 0 and 100', () => {
    const texts = [
      'Hello world this is a simple test sentence with enough words here.',
      'However therefore furthermore additionally moreover consequently nevertheless nonetheless accordingly subsequently.',
      'The quick brown fox jumps over the lazy dog near the river bank on a sunny warm afternoon.',
    ];
    for (const text of texts) {
      const result = detectTransitionOveruse(text);
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    }
  });

  it('transitionRate is rounded to 4 decimal places', () => {
    const result = detectTransitionOveruse(
      'However this text has some transition words. Furthermore it tests decimal rounding to four places in the output.'
    );
    const decimals = result.transitionRate.toString().split('.')[1];
    expect(!decimals || decimals.length <= 4).toBe(true);
  });

  it('is case-insensitive when detecting transition words', () => {
    const result = detectTransitionOveruse(
      'HOWEVER the results were positive. FURTHERMORE the data was clear and convincing to the entire research team.'
    );
    expect(result.flaggedWords).toContain('however');
    expect(result.flaggedWords).toContain('furthermore');
    expect(result.transitionCount).toBe(2);
  });

  it('returns zero transitions for text with no transition words', () => {
    const result = detectTransitionOveruse(
      'The dog ran across the park and played with the ball. It was a good day for everyone at the park.'
    );
    expect(result.transitionCount).toBe(0);
    expect(result.transitionRate).toBe(0);
    expect(result.flaggedWords).toEqual([]);
    expect(result.score).toBe(0);
  });

  it('handles text with only punctuation/symbols gracefully', () => {
    const result = detectTransitionOveruse('!!! ??? ... --- @@@ ### $$$ %%% ^^^ &&&');
    expect(result.score).toBe(0);
    expect(result.details).toBe('Not enough words for transition analysis.');
  });
});
