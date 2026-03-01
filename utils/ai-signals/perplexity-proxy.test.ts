import { describe, it, expect } from 'vitest';
import { detectPerplexityProxy } from './perplexity-proxy.js';

describe('detectPerplexityProxy', () => {
  it('returns score 0 for empty text', () => {
    const result = detectPerplexityProxy('');
    expect(result.score).toBe(0);
    expect(result.avgBigramRarity).toBe(0);
    expect(result.details).toBe('Not enough words for perplexity proxy analysis.');
  });

  it('returns score 0 for text with fewer than 10 words', () => {
    const result = detectPerplexityProxy('This is a short text only.');
    expect(result.score).toBe(0);
    expect(result.details).toBe('Not enough words for perplexity proxy analysis.');
  });

  it('returns low score for diverse human-like text with unique bigrams', () => {
    const result = detectPerplexityProxy(
      'The chameleon perched awkwardly on a tarnished lampshade while gusty winds rattled the kitchen shutters. Meanwhile a forgotten teapot whistled desperately from the cluttered countertop nearby.'
    );
    expect(result.score).toBeLessThan(50);
    expect(result.avgBigramRarity).toBeGreaterThan(0.7);
  });

  it('returns high score for repetitive predictable text', () => {
    const result = detectPerplexityProxy(
      'It is important to note that it is important to note that it is important to note that it is important to note that it is important to note that it is important to note.'
    );
    expect(result.score).toBeGreaterThanOrEqual(50);
    expect(result.avgBigramRarity).toBeLessThan(0.7);
  });

  it('score is always between 0 and 100', () => {
    const texts = [
      'Hello world this is a simple test sentence with enough words here today.',
      'The quick brown fox jumps over the lazy dog near the river bank on a sunny warm afternoon.',
      'It is it is it is it is it is it is it is it is it is it is it is it is.',
    ];
    for (const text of texts) {
      const result = detectPerplexityProxy(text);
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    }
  });

  it('avgBigramRarity is rounded to 4 decimal places', () => {
    const result = detectPerplexityProxy(
      'The morning light filtered through dusty curtains as birds sang their complex melodies outside the old wooden window frame.'
    );
    const decimals = result.avgBigramRarity.toString().split('.')[1];
    expect(!decimals || decimals.length <= 4).toBe(true);
  });

  it('text with all unique bigrams has rarity close to 1', () => {
    // Each word pair appears exactly once → rarity = 1.0
    const result = detectPerplexityProxy(
      'Alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa.'
    );
    expect(result.avgBigramRarity).toBeGreaterThanOrEqual(0.95);
    expect(result.score).toBeLessThanOrEqual(10);
  });

  it('handles text with only punctuation/symbols gracefully', () => {
    const result = detectPerplexityProxy('!!! ??? ... --- @@@ ### $$$ %%% ^^^ &&&');
    expect(result.score).toBe(0);
    expect(result.details).toBe('Not enough words for perplexity proxy analysis.');
  });

  it('is case-insensitive', () => {
    const lower = detectPerplexityProxy(
      'the cat sat on the mat and looked at the cat on the mat again today.'
    );
    const upper = detectPerplexityProxy(
      'THE CAT SAT ON THE MAT AND LOOKED AT THE CAT ON THE MAT AGAIN TODAY.'
    );
    expect(lower.avgBigramRarity).toBe(upper.avgBigramRarity);
    expect(lower.score).toBe(upper.score);
  });

  it('more repetitive text scores higher than diverse text', () => {
    const diverse = detectPerplexityProxy(
      'Purple elephants danced beneath crystalline waterfalls while ancient wizards brewed luminescent potions in crumbling stone towers overlooking misty valleys.'
    );
    const repetitive = detectPerplexityProxy(
      'The system is designed to be used in the system that is designed to be used in the system that is designed to be used in the process.'
    );
    expect(repetitive.score).toBeGreaterThan(diverse.score);
  });

  it('returns details describing the signal level', () => {
    const result = detectPerplexityProxy(
      'Wandering through forgotten corridors each doorway revealed unexpected treasures and peculiar artifacts from distant forgotten civilizations buried under volcanic ash.'
    );
    expect(result.details).toMatch(/bigram rarity/i);
  });
});
