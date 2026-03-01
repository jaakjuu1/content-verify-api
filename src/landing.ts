/**
 * Landing page HTML — dark theme, Tailwind CDN, developer-focused.
 * Served at GET /
 */

export const landingHTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ContentVerify API — X402 Content Verification</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { background: #0a0a0a; }
    .glow { text-shadow: 0 0 20px rgba(0, 255, 136, 0.3); }
    pre { scrollbar-width: thin; scrollbar-color: #333 transparent; }
    pre::-webkit-scrollbar { height: 6px; }
    pre::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }
  </style>
</head>
<body class="text-gray-100 min-h-screen">
  <div class="max-w-4xl mx-auto px-6 py-12">

    <!-- Header -->
    <header class="mb-16">
      <h1 class="text-4xl font-bold text-emerald-400 glow mb-4">ContentVerify API</h1>
      <p class="text-xl text-gray-400 max-w-2xl">
        X402-powered content verification for AI agents.
        Pay per check with USDC on Base. No API keys, no subscriptions.
      </p>
      <div class="flex gap-4 mt-6">
        <a href="/docs" class="bg-emerald-500 hover:bg-emerald-600 text-black font-semibold px-5 py-2 rounded-lg transition">
          API Docs
        </a>
        <a href="/health" class="border border-gray-600 hover:border-gray-400 text-gray-300 px-5 py-2 rounded-lg transition">
          Health Check
        </a>
        <a href="/.well-known/mcp.json" class="border border-gray-600 hover:border-gray-400 text-gray-300 px-5 py-2 rounded-lg transition">
          MCP Manifest
        </a>
      </div>
    </header>

    <!-- Pricing Table -->
    <section class="mb-16">
      <h2 class="text-2xl font-semibold text-white mb-6">Endpoints & Pricing</h2>
      <div class="grid gap-3">
        <div class="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div>
            <code class="text-emerald-400 text-sm">POST /verify/plagiarism</code>
            <p class="text-gray-400 text-sm mt-1">Check content against web sources using semantic similarity</p>
          </div>
          <span class="text-emerald-400 font-mono font-bold whitespace-nowrap ml-4">0.01 USDC</span>
        </div>
        <div class="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div>
            <code class="text-emerald-400 text-sm">POST /verify/ai-detection</code>
            <p class="text-gray-400 text-sm mt-1">Detect AI-generated content with 6+ statistical signals</p>
          </div>
          <span class="text-emerald-400 font-mono font-bold whitespace-nowrap ml-4">0.02 USDC</span>
        </div>
        <div class="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div>
            <code class="text-emerald-400 text-sm">POST /verify/facts</code>
            <p class="text-gray-400 text-sm mt-1">Extract and verify factual claims with source attribution</p>
          </div>
          <span class="text-emerald-400 font-mono font-bold whitespace-nowrap ml-4">0.03 USDC</span>
        </div>
        <div class="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div>
            <code class="text-emerald-400 text-sm">POST /verify/full</code>
            <p class="text-gray-400 text-sm mt-1">All checks combined (plagiarism + AI + facts) in parallel</p>
          </div>
          <span class="text-emerald-400 font-mono font-bold whitespace-nowrap ml-4">0.05 USDC</span>
        </div>
        <div class="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
          <div>
            <code class="text-emerald-400 text-sm">POST /humanize</code>
            <p class="text-gray-400 text-sm mt-1">Rewrite AI content to pass detection (casual / formal / academic)</p>
          </div>
          <span class="text-emerald-400 font-mono font-bold whitespace-nowrap ml-4">0.10 USDC</span>
        </div>
        <div class="bg-gray-900 border border-gray-700 rounded-lg p-4 flex items-center justify-between opacity-70">
          <div>
            <code class="text-gray-400 text-sm">GET /health</code>
            <p class="text-gray-500 text-sm mt-1">Health check &mdash; server status, version, network</p>
          </div>
          <span class="text-gray-500 font-mono whitespace-nowrap ml-4">Free</span>
        </div>
      </div>
    </section>

    <!-- X402 Payment Flow -->
    <section class="mb-16">
      <h2 class="text-2xl font-semibold text-white mb-6">X402 Payment Flow</h2>
      <div class="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <pre class="text-sm text-gray-300 font-mono leading-relaxed overflow-x-auto">
  Client                           ContentVerify API
    |                                      |
    |  POST /verify/plagiarism             |
    |  (no X-Payment header)               |
    |  ----------------------------------&gt; |
    |                                      |
    |  402 Payment Required                |
    |  {                                   |
    |    "accepts": [{                     |
    |      "scheme": "exact",              |
    |      "network": "base-sepolia",      |
    |      "maxAmountRequired": "10000",   |
    |      "asset": "USDC",               |
    |      "payTo": "0x9998..."            |
    |    }]                                |
    |  }                                   |
    |  &lt;---------------------------------- |
    |                                      |
    |  Sign USDC payment with wallet       |
    |  ...                                 |
    |                                      |
    |  POST /verify/plagiarism             |
    |  X-Payment: &lt;signed_payment&gt;        |
    |  ----------------------------------&gt; |
    |                                      |
    |  200 OK                              |
    |  { "passed": true, "score": 15 }     |
    |  &lt;---------------------------------- |
        </pre>
      </div>
      <p class="text-gray-500 text-sm mt-3">
        Learn more at <a href="https://x402.org" class="text-emerald-400 hover:underline">x402.org</a>
      </p>
    </section>

    <!-- Try It -->
    <section class="mb-16">
      <h2 class="text-2xl font-semibold text-white mb-6">Try It</h2>

      <div class="space-y-4">
        <div>
          <p class="text-gray-400 text-sm mb-2">1. Health check (free):</p>
          <pre class="bg-gray-900 border border-gray-800 rounded-lg p-4 text-sm text-emerald-300 overflow-x-auto">curl https://verify.jaakkola.xyz/health</pre>
        </div>

        <div>
          <p class="text-gray-400 text-sm mb-2">2. Request without payment (get pricing):</p>
          <pre class="bg-gray-900 border border-gray-800 rounded-lg p-4 text-sm text-emerald-300 overflow-x-auto">curl -X POST https://verify.jaakkola.xyz/verify/ai-detection \\
  -H "Content-Type: application/json" \\
  -d '{"content": "Your text here..."}'</pre>
        </div>

        <div>
          <p class="text-gray-400 text-sm mb-2">3. Request with payment:</p>
          <pre class="bg-gray-900 border border-gray-800 rounded-lg p-4 text-sm text-emerald-300 overflow-x-auto">curl -X POST https://verify.jaakkola.xyz/verify/ai-detection \\
  -H "Content-Type: application/json" \\
  -H "X-Payment: &lt;signed_payment&gt;" \\
  -d '{"content": "Your text here..."}'</pre>
        </div>
      </div>
    </section>

    <!-- Agent Discovery -->
    <section class="mb-16">
      <h2 class="text-2xl font-semibold text-white mb-6">Agent Discovery</h2>
      <div class="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <p class="text-gray-400 mb-3">AI agents can auto-discover this service via MCP manifest:</p>
        <pre class="text-sm text-emerald-300 overflow-x-auto">GET https://verify.jaakkola.xyz/.well-known/mcp.json</pre>
        <p class="text-gray-500 text-sm mt-3">
          Returns tool definitions with input/output schemas and pricing for all endpoints.
        </p>
      </div>
    </section>

    <!-- Footer -->
    <footer class="border-t border-gray-800 pt-8 text-gray-600 text-sm">
      <div class="flex items-center justify-between">
        <span>Powered by <a href="https://x402.org" class="text-gray-400 hover:text-emerald-400 transition">X402 Protocol</a></span>
        <span>Base Sepolia (testnet)</span>
      </div>
    </footer>
  </div>
</body>
</html>`;
