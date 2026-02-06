# ContentVerify API

X402-powered content verification service for AI agents. Verifies that AI-generated content passes plagiarism checks, AI detection, and fact verification - all with micropayments.

## Features

- **Plagiarism Detection** - Check content against web sources
- **AI Detection** - Determine if content was AI-generated
- **Fact Checking** - Verify factual claims in content
- **Humanization** - Rewrite content to pass AI detection
- **X402 Payments** - Pay-per-use with USDC on Base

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
| `WALLET_ADDRESS` | Your EVM wallet address for receiving payments | Yes |
| `BRAVE_API_KEY` | Brave Search API key | No* |
| `OPENAI_API_KEY` | OpenAI API key for semantic embeddings | No** |
| `ANTHROPIC_API_KEY` | Claude API key | No* |
| `PLAGIARISM_THRESHOLD` | Similarity threshold 0-1 (default: 0.75) | No |

*Required for full functionality. Without these, mock results are returned.

**Required for v2 semantic plagiarism detection. Without it, the service falls back to basic Jaccard word-overlap similarity (v1).

## API Endpoints

### GET /health (Free)

Health check endpoint.

```bash
curl http://localhost:3000/health
```

### POST /verify/plagiarism (0.01 USDC)

Check content for plagiarism using semantic similarity (v2) or word-overlap (v1 fallback).

**v2 (semantic)** uses OpenAI `text-embedding-3-small` embeddings with cosine similarity to detect paraphrased and rewritten content that basic word matching would miss. Content is chunked into ~500 character segments and compared against web sources found via Brave Search. Embeddings are cached in-memory with a 1-hour TTL.

**v1 (jaccard)** uses Jaccard word-overlap similarity (`method: "jaccard-v1"`). Active when `OPENAI_API_KEY` is not set. Only detects near-verbatim matches.

Cost per check: ~$0.003-0.005 (embeddings + search), well under the 0.01 USDC price.

```bash
curl -X POST http://localhost:3000/verify/plagiarism \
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
      "text": "First 100 chars of chunk...",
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

Check if content appears AI-generated.

```bash
curl -X POST http://localhost:3000/verify/ai-detection \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your text here..."}'
```

Response:
```json
{
  "passed": true,
  "aiProbability": 35,
  "humanProbability": 65,
  "details": {
    "sentenceVariance": 42,
    "vocabularyDiversity": 68,
    "repetitionScore": 80,
    "formality": 30
  }
}
```

### POST /verify/facts (0.03 USDC)

Verify factual claims in content.

```bash
curl -X POST http://localhost:3000/verify/facts \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "The Eiffel Tower was built in 1889..."}'
```

Response:
```json
{
  "passed": true,
  "claimsFound": 3,
  "claimsVerified": 3,
  "claimsFailed": 0,
  "details": [
    {
      "claim": "The Eiffel Tower was built in 1889",
      "verified": true,
      "source": "https://en.wikipedia.org/wiki/Eiffel_Tower",
      "correction": null
    }
  ]
}
```

### POST /verify/full (0.05 USDC)

Run all verification checks at once.

```bash
curl -X POST http://localhost:3000/verify/full \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your text here..."}'
```

### POST /humanize (0.10 USDC)

Rewrite content to pass AI detection.

```bash
curl -X POST http://localhost:3000/humanize \
  -H "Content-Type: application/json" \
  -H "X-Payment: <payment_signature>" \
  -d '{"content": "Your AI text here...", "style": "casual"}'
```

Styles: `casual`, `formal`, `academic`

Response:
```json
{
  "originalAiScore": 78,
  "humanizedContent": "Hey, so basically...",
  "newAiScore": 32,
  "passed": true
}
```

## X402 Payment Flow

1. Client requests a protected endpoint without payment
2. Server responds with `402 Payment Required` and payment details
3. Client signs a payment using their wallet
4. Client retries request with `X-Payment` header
5. Server verifies payment and returns result

See [x402.org](https://x402.org) for more details.

## License

MIT
