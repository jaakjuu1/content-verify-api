# ContentVerify API

X402-powered content verification service for AI agents. Verifies that AI-generated content passes plagiarism checks, AI detection, and fact verification — all with USDC micropayments on Base.

**Live:** [verify.jaakkola.xyz](https://verify.jaakkola.xyz)

## Features

- **Plagiarism Detection** — Semantic similarity (v2) or Jaccard word-overlap (v1 fallback)
- **AI Detection** — Multi-signal analysis with 6+ statistical signals
- **Fact Checking** — Claim extraction and verification with source attribution
- **Humanization** — Rewrite AI content to pass detection (casual / formal / academic)
- **X402 Payments** — Pay-per-use with USDC on Base, no API keys or subscriptions
- **MCP Discovery** — AI agents auto-discover endpoints via `/.well-known/mcp.json`
- **OpenAPI Docs** — Interactive Swagger UI at `/docs`
- **Usage Analytics** — Per-endpoint tracking with SQLite
- **Rate Limiting** — 100 req/min (paid), 10 req/min (free)
- **Security** — Helmet headers, CORS, request size limits

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env
# Edit .env with your values

# Run development server
npm run dev
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `PORT` | Server port (default: 3000) | No |
| `NETWORK` | `base-sepolia` or `base-mainnet` | No |
| `WALLET_ADDRESS` | EVM wallet for receiving payments | Yes |
| `BRAVE_API_KEY` | Brave Search API key | No* |
| `OPENAI_API_KEY` | OpenAI API key for semantic embeddings | No** |
| `ANTHROPIC_API_KEY` | Claude API key for fact checking | No* |
| `GPTZERO_API_KEY` | GPTZero API key for enhanced AI detection | No*** |
| `PLAGIARISM_THRESHOLD` | Similarity threshold 0-1 (default: 0.75) | No |
| `AI_DETECTION_THRESHOLD` | AI score threshold 0-100 (default: 50) | No |
| `ADMIN_API_KEY` | API key for `/admin/stats` endpoint | No |

\* Required for full functionality. Without these, mock/partial results are returned.
\*\* Required for v2 semantic plagiarism detection. Falls back to Jaccard (v1) without it.
\*\*\* Optional. Adds GPTZero as an additional signal in AI detection.

## API Endpoints

| Endpoint | Price | Description |
|----------|-------|-------------|
| `GET /` | Free | Landing page |
| `GET /docs` | Free | Interactive API docs (Swagger UI) |
| `GET /health` | Free | Health check |
| `GET /.well-known/mcp.json` | Free | MCP tool manifest for agent discovery |
| `GET /admin/stats?key=KEY` | Free | Usage statistics (requires ADMIN_API_KEY) |
| `POST /verify/plagiarism` | 0.01 USDC | Plagiarism detection |
| `POST /verify/ai-detection` | 0.02 USDC | AI content detection |
| `POST /verify/facts` | 0.03 USDC | Fact checking |
| `POST /verify/full` | 0.05 USDC | All checks combined |
| `POST /humanize` | 0.10 USDC | Content humanization |

### POST /verify/plagiarism (0.01 USDC)

Check content for plagiarism using semantic similarity (v2) or word-overlap (v1 fallback).

**v2 (semantic)** uses OpenAI `text-embedding-3-small` embeddings with cosine similarity to detect paraphrased content. Content is chunked into ~500 char segments and compared against web sources via Brave Search. Embeddings are cached with a 1-hour TTL. Falls back to jaccard-v1 when `OPENAI_API_KEY` is not set.

Cost per check: ~$0.003-0.005 (embeddings + search), well under the 0.01 USDC price.

```bash
curl -X POST https://verify.jaakkola.xyz/verify/plagiarism \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your text here..."}'
```

Response:
```json
{
  "passed": true,
  "overallScore": 15,
  "threshold": 75,
  "method": "semantic-v2",
  "chunks": [
    {
      "text": "First 100 chars...",
      "highestSimilarity": 42,
      "matches": [
        {
          "sourceUrl": "https://example.com",
          "sourceText": "Matching text from source...",
          "similarity": 42,
          "matchType": "semantic"
        }
      ]
    }
  ]
}
```

### POST /verify/ai-detection (0.02 USDC)

Detect AI-generated content using multi-signal analysis (v2). Method: `multi-signal-v2`.

**Signals:** sentenceVariance (0.20), burstiness (0.20), vocabularyDiversity (0.15), repetition (0.15), transitions (0.10), perplexityProxy (0.10), gptzero (0.10, optional).

Content passes when `overallScore < AI_DETECTION_THRESHOLD` (default: 50). Confidence: `high` (5+), `medium` (3-4), `low` (1-2 signals). If a signal fails at runtime, it is excluded and listed in `failedSignals`.

```bash
curl -X POST https://verify.jaakkola.xyz/verify/ai-detection \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your text here..."}'
```

Response:
```json
{
  "passed": true,
  "overallScore": 35,
  "threshold": 50,
  "confidence": "high",
  "method": "multi-signal-v2",
  "signals": {
    "sentenceVariance": { "score": 30 },
    "vocabularyDiversity": { "score": 25 },
    "burstiness": { "score": 40 },
    "repetition": { "score": 20 },
    "transitions": { "score": 15 },
    "perplexityProxy": { "score": 45 }
  }
}
```

### POST /verify/facts (0.03 USDC)

Extract and verify factual claims.

```bash
curl -X POST https://verify.jaakkola.xyz/verify/facts \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "The Eiffel Tower was built in 1889..."}'
```

### POST /verify/full (0.05 USDC)

Run all verification checks in parallel.

```bash
curl -X POST https://verify.jaakkola.xyz/verify/full \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your text here..."}'
```

### POST /humanize (0.10 USDC)

Rewrite content to pass AI detection. Styles: `casual`, `formal`, `academic`.

```bash
curl -X POST https://verify.jaakkola.xyz/humanize \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your AI text...", "style": "casual"}'
```

## X402 Payment Flow

```
1. POST /verify/plagiarism (no payment) → 402 Payment Required + pricing
2. Sign USDC payment with your wallet
3. POST /verify/plagiarism + X-Payment header → 200 OK + result
```

See [x402.org](https://x402.org) for protocol details.

## Agent Discovery (MCP)

AI agents can auto-discover this service:

```bash
curl https://verify.jaakkola.xyz/.well-known/mcp.json
```

Returns tool definitions with input/output schemas and pricing for all endpoints.

## Client Examples

See the `examples/` directory for runnable examples:

- **Node.js/TypeScript:** `npx tsx examples/node-client.ts`
- **Python:** `python examples/python-client.py`
- **curl:** `bash examples/curl.sh`

## X402 Template

Want to build your own X402 service? See `template/` for a minimal boilerplate with payment middleware, one example endpoint, and deployment instructions.

## Deployment

```bash
bash scripts/deploy.sh
```

Builds TypeScript, rsyncs to server, restarts PM2, and verifies health check.

## Development

```bash
npm run dev      # Development server with hot reload
npm run build    # Build TypeScript
npm test         # Run tests
```

## License

MIT
