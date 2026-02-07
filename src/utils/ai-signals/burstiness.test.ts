import { describe, it, expect } from 'vitest';
import { detectBurstiness } from './burstiness.js';

describe('detectBurstiness', () => {
  it('returns score 0 for empty array', () => {
    const result = detectBurstiness([]);
    expect(result.score).toBe(0);
    expect(result.variance).toBe(0);
    expect(result.details).toBe('No sentences provided.');
  });

  it('returns score 0 when not enough sentences', () => {
    const sentences = ['One.', 'Two.', 'Three.', 'Four.'];
    const result = detectBurstiness(sentences);
    expect(result.score).toBe(0);
    expect(result.variance).toBe(0);
    expect(result.details).toBe('Not enough sentences for burstiness analysis.');
  });

  it('returns score 0 for exactly less than 2 windows worth', () => {
    const sentences = Array(9).fill('The cat sat on the mat.');
    const result = detectBurstiness(sentences);
    expect(result.score).toBe(0);
    expect(result.details).toContain('Not enough sentences');
  });

  it('returns high score for uniform complexity', () => {
    const sentences = Array(15).fill('The cat sat on the mat.');
    const result = detectBurstiness(sentences);
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.variance).toBeLessThan(5);
    expect(result.details).toContain('Strong AI signal');
  });

  it('returns low score for bursty text with varied complexity', () => {
    const sentences = [
      'Go.',
      'Stop.',
      'Why?',
      'No.',
      'Run!',
      'The extraordinarily sophisticated quantum mechanical analysis of superconducting materials revealed unprecedented electromagnetic properties.',
      'Furthermore the multidisciplinary computational neuroscience research established comprehensive methodological frameworks.',
      'The internationally recognized paleontological archaeological excavation unearthed remarkably well-preserved specimens.',
      'Subsequently the interdepartmental biogeochemical investigation demonstrated significantly elevated concentrations.',
      'The comprehensively documented astrophysical observations confirmed theoretical predictions about gravitational phenomena.',
    ];
    const result = detectBurstiness(sentences);
    expect(result.score).toBeLessThan(50);
    expect(result.details).toContain('human-written');
  });

  it('score is always between 0 and 100', () => {
    const uniform = Array(15).fill('The cat sat on the mat.');
    const varied = [
      'Go.', 'Stop.', 'Why?', 'No.', 'Run!',
      'The extraordinarily sophisticated quantum mechanical analysis revealed unprecedented properties.',
      'Furthermore the multidisciplinary computational neuroscience research established comprehensive frameworks.',
      'The internationally recognized paleontological archaeological excavation unearthed specimens.',
      'Subsequently the interdepartmental biogeochemical investigation demonstrated elevated concentrations.',
      'The comprehensively documented astrophysical observations confirmed theoretical predictions.',
    ];
    const uniformResult = detectBurstiness(uniform);
    const variedResult = detectBurstiness(varied);
    expect(uniformResult.score).toBeGreaterThanOrEqual(0);
    expect(uniformResult.score).toBeLessThanOrEqual(100);
    expect(variedResult.score).toBeGreaterThanOrEqual(0);
    expect(variedResult.score).toBeLessThanOrEqual(100);
  });

  it('variance is rounded to 2 decimal places', () => {
    const sentences = Array(12).fill('The cat sat on the mat.');
    sentences[0] = 'Go.';
    const result = detectBurstiness(sentences);
    const decimals = result.variance.toString().split('.')[1];
    expect(!decimals || decimals.length <= 2).toBe(true);
  });

  it('handles sentences with no words', () => {
    const sentences = Array(10).fill('!!!');
    const result = detectBurstiness(sentences);
    expect(result.score).toBe(100);
    expect(result.variance).toBe(0);
  });
});
