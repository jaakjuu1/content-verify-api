/**
 * GPTZero AI signal for AI detection.
 * Calls GPTZero's API to get AI-generated probability when GPTZERO_API_KEY is set.
 * Returns available: false when the API key is not configured.
 */

export interface GPTZeroResult {
  available: boolean;
  score?: number;
  details?: string;
}

export async function checkGPTZero(text: string): Promise<GPTZeroResult> {
  const apiKey = process.env.GPTZERO_API_KEY;
  if (!apiKey) {
    return { available: false };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch('https://api.gptzero.me/v2/predict/text', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({ document: text }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        available: true,
        details: `GPTZero API error: ${response.status} ${response.statusText}`,
      };
    }

    const data = await response.json() as {
      documents?: Array<{ completely_generated_prob?: number }>;
    };

    const prob = data.documents?.[0]?.completely_generated_prob;
    if (prob === undefined) {
      return {
        available: true,
        details: 'GPTZero response missing completely_generated_prob.',
      };
    }

    const score = Math.round(prob * 100);

    return {
      available: true,
      score,
      details: `GPTZero completely_generated_prob: ${prob.toFixed(4)} (score ${score}/100).`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      available: true,
      details: `GPTZero API request failed: ${message}`,
    };
  }
}
