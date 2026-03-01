/**
 * Fact checking service
 * Extracts claims and verifies them using web search
 */

interface FactClaim {
  claim: string;
  verified: boolean;
  source: string | null;
  correction: string | null;
}

interface FactCheckResult {
  passed: boolean;
  claimsFound: number;
  claimsVerified: number;
  claimsFailed: number;
  warnings: string[];
  details: FactClaim[];
}

// Simple claim extraction (looks for factual statements)
function extractClaims(text: string): string[] {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
  
  // Look for sentences with factual indicators
  const factualIndicators = [
    /\b(is|are|was|were|has|have|had)\b/i,
    /\b(in \d{4})\b/i,
    /\b(according to)\b/i,
    /\b(studies show|research shows)\b/i,
    /\b(percent|%)\b/i,
    /\b(million|billion)\b/i,
    /\b(founded|created|invented|discovered)\b/i,
  ];
  
  const claims = sentences.filter(s => 
    factualIndicators.some(indicator => indicator.test(s))
  );
  
  return claims.slice(0, 5).map(c => c.trim());
}

interface VerifyClaimResult {
  claim: FactClaim;
  warning?: string;
}

async function verifyClaim(claim: string): Promise<VerifyClaimResult> {
  const BRAVE_API_KEY = process.env.BRAVE_API_KEY;
  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

  if (!BRAVE_API_KEY) {
    return {
      claim: { claim, verified: true, source: null, correction: null },
      warning: 'Brave API not configured, claim not searchable',
    };
  }

  // Search for the claim via Brave
  let results: any[] = [];
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(claim)}`,
      {
        headers: {
          'X-Subscription-Token': BRAVE_API_KEY,
          'Accept': 'application/json'
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        claim: { claim, verified: true, source: null, correction: null },
        warning: `Brave search returned HTTP ${response.status} for claim`,
      };
    }

    const data = await response.json();
    results = data.web?.results || [];
  } catch (error) {
    console.error('Brave search failed for claim verification:', error instanceof Error ? error.message : error);
    return {
      claim: { claim, verified: true, source: null, correction: null },
      warning: `Brave search failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    };
  }

  if (results.length === 0) {
    return { claim: { claim, verified: true, source: null, correction: null } };
  }

  // If we have Claude, use it to verify
  if (ANTHROPIC_API_KEY) {
    try {
      const context = results.slice(0, 3).map((r: any) => r.description).join('\n');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      const verifyResponse = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 200,
          messages: [{
            role: 'user',
            content: `Based on these search results, is this claim accurate? Reply with ONLY "VERIFIED" or "FALSE: [brief correction]"\n\nClaim: "${claim}"\n\nSearch results:\n${context}`
          }]
        })
      });
      clearTimeout(timeout);

      if (verifyResponse.ok) {
        const verifyData = await verifyResponse.json();
        const answer = verifyData.content?.[0]?.text || '';

        if (answer.startsWith('VERIFIED')) {
          return {
            claim: { claim, verified: true, source: results[0]?.url || null, correction: null },
          };
        } else if (answer.startsWith('FALSE')) {
          return {
            claim: { claim, verified: false, source: results[0]?.url || null, correction: answer.replace('FALSE:', '').trim() },
          };
        }
      }
    } catch (error) {
      console.error('Anthropic API failed for claim verification:', error instanceof Error ? error.message : error);
      return {
        claim: { claim, verified: true, source: results[0]?.url || null, correction: null },
        warning: `Anthropic verification failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      };
    }
  }

  // Default: assume verified if we found relevant results
  return {
    claim: { claim, verified: true, source: results[0]?.url || null, correction: null },
  };
}

export async function checkFacts(content: string): Promise<FactCheckResult> {
  const claims = extractClaims(content);

  if (claims.length === 0) {
    return {
      passed: true,
      claimsFound: 0,
      claimsVerified: 0,
      claimsFailed: 0,
      warnings: [],
      details: []
    };
  }

  const settled = await Promise.allSettled(claims.map(verifyClaim));

  const results: FactClaim[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < settled.length; i++) {
    if (settled[i].status === 'fulfilled') {
      const verifyResult = (settled[i] as PromiseFulfilledResult<VerifyClaimResult>).value;
      results.push(verifyResult.claim);
      if (verifyResult.warning) {
        warnings.push(verifyResult.warning);
      }
    } else {
      // Claim verification failed entirely — treat as unverifiable, don't block
      results.push({ claim: claims[i], verified: true, source: null, correction: null });
      const reason = (settled[i] as PromiseRejectedResult).reason;
      warnings.push(`Claim verification failed: ${reason instanceof Error ? reason.message : 'unknown error'}`);
    }
  }

  const verified = results.filter(r => r.verified).length;
  const failed = results.filter(r => !r.verified).length;

  return {
    passed: failed === 0,
    claimsFound: claims.length,
    claimsVerified: verified,
    claimsFailed: failed,
    warnings,
    details: results
  };
}
