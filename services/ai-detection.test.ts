import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { detectAI } from './ai-detection.js';

// Mock GPTZero to avoid external API calls
vi.mock('../utils/ai-signals/gptzero.js', () => ({
  checkGPTZero: vi.fn().mockResolvedValue({ available: false }),
}));

describe('detectAI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the expected response shape', async () => {
    const result = await detectAI('This is a simple test sentence.');
    expect(result).toHaveProperty('passed');
    expect(result).toHaveProperty('overallScore');
    expect(result).toHaveProperty('threshold');
    expect(result).toHaveProperty('confidence');
    expect(result).toHaveProperty('method');
    expect(result).toHaveProperty('signals');
    expect(typeof result.passed).toBe('boolean');
    expect(typeof result.overallScore).toBe('number');
    expect(typeof result.threshold).toBe('number');
    expect(['low', 'medium', 'high']).toContain(result.confidence);
    expect(result.method).toBe('multi-signal-v2');
  });

  it('returns passed=true when overallScore < 50', async () => {
    // Human-like text with varied sentence lengths, informal language, diverse vocabulary
    const humanText = `
      So yesterday I was walking down the street, right? And this random dog just came up to me.
      Honestly it was kinda weird. Like, who lets their dog run around without a leash?
      But then the little guy sat down and looked at me with those big puppy eyes.
      I couldn't help it — I pet him. He was so fluffy and soft.
      Anyway, the owner eventually showed up, super apologetic.
      Turns out the dog's name was Biscuit. Adorable, honestly.
      We chatted for a bit and they told me Biscuit does this all the time.
      Apparently he's an escape artist. Figures. Dogs are wild, man.
    `;
    const result = await detectAI(humanText);
    if (result.overallScore < 50) {
      expect(result.passed).toBe(true);
    }
  });

  it('returns passed=false when overallScore >= 50', async () => {
    // AI-like text: uniform sentences, repetitive structure, formal transitions
    const aiText = `
      Artificial intelligence is a transformative technology. It is important to note that AI has many applications. Furthermore, AI is used in healthcare. Additionally, AI is used in finance. Moreover, AI is used in education. Consequently, AI is changing the world. Nevertheless, AI raises ethical concerns. Furthermore, AI requires careful regulation. Additionally, AI must be developed responsibly. Moreover, AI should benefit all of humanity. Consequently, we must work together. Furthermore, collaboration is essential. Additionally, transparency is important. Moreover, accountability is necessary. Consequently, we need clear guidelines. Furthermore, these guidelines should be comprehensive. Additionally, they should be enforceable. Moreover, they should be fair. Consequently, everyone should participate. Furthermore, public input is valuable.
    `;
    const result = await detectAI(aiText);
    if (result.overallScore >= 50) {
      expect(result.passed).toBe(false);
    }
  });

  it('includes all local signal results in signals object', async () => {
    const text = 'The quick brown fox jumps over the lazy dog. This sentence is different in length and structure. Short one. Here is another sentence that varies quite a bit from the others in terms of how many words it uses. Variety is key. Some sentences are long and winding and use many different kinds of words while others are terse. Writing naturally involves switching things up.';
    const result = await detectAI(text);

    expect(result.signals).toHaveProperty('sentenceVariance');
    expect(result.signals).toHaveProperty('vocabularyDiversity');
    expect(result.signals).toHaveProperty('burstiness');
    expect(result.signals).toHaveProperty('repetition');
    expect(result.signals).toHaveProperty('transitions');
    expect(result.signals).toHaveProperty('perplexityProxy');
    expect(result.signals).toHaveProperty('gptzero');
  });

  it('overallScore is between 0 and 100', async () => {
    const result = await detectAI('This is a reasonably long piece of text that should be analyzed. It contains multiple sentences with varying lengths. Some short. Others are quite a bit longer and more complex in their structure. We want to make sure the score falls in range.');
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
  });

  it('handles empty text gracefully', async () => {
    const result = await detectAI('');
    expect(result).toHaveProperty('passed');
    expect(result).toHaveProperty('overallScore');
    expect(result.method).toBe('multi-signal-v2');
  });

  it('handles very short text', async () => {
    const result = await detectAI('Hello.');
    expect(result).toHaveProperty('passed');
    expect(result).toHaveProperty('overallScore');
    expect(result.method).toBe('multi-signal-v2');
  });

  it('includes gptzero signal when API returns a score', async () => {
    const { checkGPTZero } = await import('../utils/ai-signals/gptzero.js');
    const mockedCheckGPTZero = vi.mocked(checkGPTZero);
    mockedCheckGPTZero.mockResolvedValueOnce({
      available: true,
      score: 85,
      details: 'GPTZero completely_generated_prob: 0.8500 (score 85/100).',
    });

    const text = 'This is a test sentence for GPTZero integration. It needs to be long enough for all signals to run properly. Additional sentences help build the analysis. More variety in the text is always better for comprehensive testing.';
    const result = await detectAI(text);

    const gptzeroSignal = result.signals.gptzero as { available: boolean; score?: number };
    expect(gptzeroSignal.available).toBe(true);
    expect(gptzeroSignal.score).toBe(85);
  });

  it('gracefully handles gptzero unavailable', async () => {
    const { checkGPTZero } = await import('../utils/ai-signals/gptzero.js');
    const mockedCheckGPTZero = vi.mocked(checkGPTZero);
    mockedCheckGPTZero.mockResolvedValueOnce({ available: false });

    const text = 'Testing with GPTZero unavailable. Multiple sentences for analysis. This should still produce valid results from other signals.';
    const result = await detectAI(text);

    const gptzeroSignal = result.signals.gptzero as { available: boolean };
    expect(gptzeroSignal.available).toBe(false);
    expect(result.method).toBe('multi-signal-v2');
  });

  it('includes threshold defaulting to 50 in the response', async () => {
    const result = await detectAI('This is a test sentence.');
    expect(result.threshold).toBe(50);
  });

  it('passed reflects threshold comparison (score < threshold)', async () => {
    const result = await detectAI('This is a test sentence.');
    expect(result.passed).toBe(result.overallScore < result.threshold);
  });
});

describe('detectAI signal failure handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('excludes failed signal from aggregation and stays on multi-signal-v2', async () => {
    const burstiness = await import('../utils/ai-signals/burstiness.js');
    vi.spyOn(burstiness, 'detectBurstiness').mockImplementation(() => {
      throw new Error('burstiness exploded');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const text = 'This is a test sentence for signal exclusion. It has multiple sentences. Testing the graceful path.';
    const result = await detectAI(text);

    expect(result.method).toBe('multi-signal-v2');
    expect(result.failedSignals).toContain('burstiness');
    expect(result).toHaveProperty('overallScore');
    expect(result).toHaveProperty('threshold');
    expect(result.passed).toBe(result.overallScore < result.threshold);
  });

  it('includes error details in signals for failed signal', async () => {
    const repetition = await import('../utils/ai-signals/repetition.js');
    vi.spyOn(repetition, 'detectRepetition').mockImplementation(() => {
      throw new Error('repetition failed');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const text = 'Testing error details in signals. Multiple sentences needed. Here is another one.';
    const result = await detectAI(text);

    expect(result.method).toBe('multi-signal-v2');
    expect(result.failedSignals).toContain('repetition');
    const repSignal = result.signals.repetition as { error: string };
    expect(repSignal.error).toContain('repetition failed');
  });

  it('logs a warning when a signal fails', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const transitions = await import('../utils/ai-signals/transitions.js');
    vi.spyOn(transitions, 'detectTransitionOveruse').mockImplementation(() => {
      throw new Error('transitions broke');
    });

    const text = 'Test text for warning log. Another sentence. And one more for good measure.';
    await detectAI(text);

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('excluded from aggregation')
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('transitions')
    );
  });

  it('still uses multi-signal-v2 when gptzero fails', async () => {
    const { checkGPTZero } = await import('../utils/ai-signals/gptzero.js');
    const mockedCheckGPTZero = vi.mocked(checkGPTZero);
    mockedCheckGPTZero.mockRejectedValueOnce(new Error('gptzero API down'));

    const text = 'GPTZero failure should not break detection. Multiple sentences for analysis. This remains v2.';
    const result = await detectAI(text);

    expect(result.method).toBe('multi-signal-v2');
    // GPTZero failures don't appear in failedSignals (it's handled separately)
    expect(result.failedSignals).toBeUndefined();
  });

  it('returns score 0 when all signals fail', async () => {
    const sv = await import('../utils/ai-signals/sentence-variance.js');
    const vd = await import('../utils/ai-signals/vocabulary-diversity.js');
    const bu = await import('../utils/ai-signals/burstiness.js');
    const rep = await import('../utils/ai-signals/repetition.js');
    const tr = await import('../utils/ai-signals/transitions.js');
    const pp = await import('../utils/ai-signals/perplexity-proxy.js');

    vi.spyOn(sv, 'detectSentenceVariance').mockImplementation(() => { throw new Error('fail'); });
    vi.spyOn(vd, 'detectVocabularyDiversity').mockImplementation(() => { throw new Error('fail'); });
    vi.spyOn(bu, 'detectBurstiness').mockImplementation(() => { throw new Error('fail'); });
    vi.spyOn(rep, 'detectRepetition').mockImplementation(() => { throw new Error('fail'); });
    vi.spyOn(tr, 'detectTransitionOveruse').mockImplementation(() => { throw new Error('fail'); });
    vi.spyOn(pp, 'detectPerplexityProxy').mockImplementation(() => { throw new Error('fail'); });

    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await detectAI('Some test text. Another sentence.');

    expect(result.method).toBe('multi-signal-v2');
    expect(result.overallScore).toBe(0);
    expect(result.passed).toBe(true);
    expect(result.confidence).toBe('low');
    expect(result.failedSignals).toHaveLength(6);
  });

  it('aggregates only successful signals when one fails', async () => {
    const bu = await import('../utils/ai-signals/burstiness.js');
    vi.spyOn(bu, 'detectBurstiness').mockImplementation(() => { throw new Error('fail'); });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const text = 'The quick brown fox jumped over the lazy dog. This sentence is very different. Short. Here is another long one that varies significantly from the others in many ways.';
    const result = await detectAI(text);

    expect(result.method).toBe('multi-signal-v2');
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
    expect(result.failedSignals).toEqual(['burstiness']);
    // Successful signals should still have their scores
    expect(result.signals.sentenceVariance).toHaveProperty('score');
    expect(result.signals.vocabularyDiversity).toHaveProperty('score');
  });

  it('does not include failedSignals when no signals fail', async () => {
    const text = 'This is a test sentence with enough content. Multiple sentences here. And one more for coverage.';
    const result = await detectAI(text);

    expect(result.failedSignals).toBeUndefined();
  });
});

describe('detectAI with custom AI_DETECTION_THRESHOLD', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses AI_DETECTION_THRESHOLD from env', async () => {
    vi.stubEnv('AI_DETECTION_THRESHOLD', '80');
    vi.resetModules();

    vi.doMock('../utils/ai-signals/gptzero.js', () => ({
      checkGPTZero: vi.fn().mockResolvedValue({ available: false }),
    }));

    const { detectAI: detectAICustom } = await import('./ai-detection.js');
    const result = await detectAICustom('This is a test sentence.');
    expect(result.threshold).toBe(80);
  });

  it('clamps threshold to 0-100 range', async () => {
    vi.stubEnv('AI_DETECTION_THRESHOLD', '150');
    vi.resetModules();

    vi.doMock('../utils/ai-signals/gptzero.js', () => ({
      checkGPTZero: vi.fn().mockResolvedValue({ available: false }),
    }));

    const { detectAI: detectAICustom } = await import('./ai-detection.js');
    const result = await detectAICustom('This is a test sentence.');
    expect(result.threshold).toBe(100);
  });

  it('defaults to 50 when env is not a number', async () => {
    vi.stubEnv('AI_DETECTION_THRESHOLD', 'invalid');
    vi.resetModules();

    vi.doMock('../utils/ai-signals/gptzero.js', () => ({
      checkGPTZero: vi.fn().mockResolvedValue({ available: false }),
    }));

    const { detectAI: detectAICustom } = await import('./ai-detection.js');
    const result = await detectAICustom('This is a test sentence.');
    expect(result.threshold).toBe(50);
  });
});
