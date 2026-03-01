/**
 * ContentVerify API — Node.js/TypeScript Client Example
 *
 * Usage:
 *   npx tsx examples/node-client.ts
 *
 * This demonstrates the X402 payment flow:
 * 1. Send request without payment → get 402 with pricing
 * 2. Sign payment (stubbed here — use @coinbase/x402 in production)
 * 3. Resend with X-Payment header → get result
 */

const API_BASE = process.env.API_URL || 'https://verify.jaakkola.xyz';

// -- Helpers --

async function request(path: string, body: Record<string, unknown>, paymentHeader?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (paymentHeader) {
    headers['X-Payment'] = paymentHeader;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = await res.json();
  return { status: res.status, data };
}

// -- Main --

async function main() {
  console.log('ContentVerify API — Node.js Client Example\n');
  console.log(`API: ${API_BASE}\n`);

  // Step 1: Health check
  console.log('--- Health Check ---');
  const healthRes = await fetch(`${API_BASE}/health`);
  const health = await healthRes.json();
  console.log(JSON.stringify(health, null, 2));

  // Step 2: Send request without payment (get pricing)
  console.log('\n--- Request without payment (402) ---');
  const { status, data: paymentInfo } = await request('/verify/ai-detection', {
    content: 'The quick brown fox jumps over the lazy dog.',
  });
  console.log(`Status: ${status}`);
  console.log('Payment info:', JSON.stringify(paymentInfo.accepts?.[0], null, 2));

  // Step 3: Send request with payment header
  // In production, you would sign an actual USDC payment here.
  // For testnet, any non-empty header is accepted.
  console.log('\n--- Request with payment ---');
  const { status: paidStatus, data: result } = await request(
    '/verify/ai-detection',
    { content: 'The quick brown fox jumps over the lazy dog.' },
    'testnet-payment-stub'
  );
  console.log(`Status: ${paidStatus}`);
  console.log('Result:', JSON.stringify(result, null, 2));

  // Step 4: Try plagiarism check
  console.log('\n--- Plagiarism Check ---');
  const { data: plagiarism } = await request(
    '/verify/plagiarism',
    { content: 'Original content that should not be plagiarized from any source on the internet.' },
    'testnet-payment-stub'
  );
  console.log('Plagiarism result:', JSON.stringify(plagiarism, null, 2));

  // Step 5: Try fact check
  console.log('\n--- Fact Check ---');
  const { data: facts } = await request(
    '/verify/facts',
    { content: 'The Eiffel Tower was built in 1889 and is located in Paris, France.' },
    'testnet-payment-stub'
  );
  console.log('Fact check result:', JSON.stringify(facts, null, 2));
}

main().catch(console.error);
