export const landingHTML = `<!DOCTYPE html>
<html>
<head>
  <title>ContentVerify API</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: system-ui, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; background: #0a0a0a; color: #fff; }
    h1 { color: #00ff88; }
    code { background: #1a1a1a; padding: 2px 8px; border-radius: 4px; }
    pre { background: #1a1a1a; padding: 16px; border-radius: 8px; overflow-x: auto; }
    .endpoint { background: #111; padding: 12px; border-radius: 8px; margin: 8px 0; border-left: 3px solid #00ff88; }
    .price { color: #00ff88; font-weight: bold; }
    a { color: #00ff88; }
  </style>
</head>
<body>
  <h1>🔍 ContentVerify API</h1>
  <p>X402-powered content verification for AI agents. Pay per check with USDC on Base.</p>
  
  <h2>Endpoints</h2>
  <div class="endpoint">
    <code>GET /health</code> - Free health check
  </div>
  <div class="endpoint">
    <code>POST /verify/plagiarism</code> - <span class="price">0.01 USDC</span><br>
    Check for plagiarism
  </div>
  <div class="endpoint">
    <code>POST /verify/ai-detection</code> - <span class="price">0.02 USDC</span><br>
    Detect AI-generated content
  </div>
  <div class="endpoint">
    <code>POST /verify/facts</code> - <span class="price">0.03 USDC</span><br>
    Verify factual claims
  </div>
  <div class="endpoint">
    <code>POST /verify/full</code> - <span class="price">0.05 USDC</span><br>
    All checks combined
  </div>
  <div class="endpoint">
    <code>POST /humanize</code> - <span class="price">0.10 USDC</span><br>
    Rewrite to pass AI detection
  </div>

  <h2>How it works</h2>
  <p>1. Send a request without payment → get <code>402 Payment Required</code></p>
  <p>2. Sign payment with your wallet</p>
  <p>3. Resend with <code>X-Payment</code> header</p>
  <p>4. Get verification results</p>

  <h2>Network</h2>
  <p>Base Sepolia (testnet) • <a href="/health">Check status</a></p>
  
  <p style="margin-top: 40px; color: #666;">Powered by X402 Protocol</p>
</body>
</html>`;
