# ContentVerify API

X402-powered content verification service for AI agents. Verifies that AI-generated content passes plagiarism checks, AI detection, and fact verification.

## Tech Stack
- TypeScript, Express, x402-express, viem

## Context
AI agents produce content that gets rejected due to plagiarism, AI detection, and factual errors. This API lets agents verify content before submission using micropayments.

## Tasks

- [ ] **Project Setup**: Initialize TypeScript project with Express. Install dependencies: express, x402-express, viem, typescript, @types/express, tsx. Create tsconfig.json and src/index.ts with basic Express server on port 3000.

- [ ] **X402 Payment Middleware**: Configure x402-express middleware for payment handling. Set up wallet using viem. Configure pricing: /verify/plagiarism (0.01 USDC), /verify/ai-detection (0.02 USDC), /verify/facts (0.03 USDC), /verify/full (0.05 USDC), /humanize (0.10 USDC). Use Base Sepolia testnet.

- [ ] **Health Endpoint**: Create GET /health endpoint returning {status: "ok", version: "1.0.0", network: "base-sepolia"}. This endpoint should be free (no payment required).

- [ ] **Plagiarism Service**: Create src/services/plagiarism.ts. Extract key phrases, search web using fetch, calculate text similarity. Create POST /verify/plagiarism endpoint returning {passed, score, matches[]}.

- [ ] **AI Detection Service**: Create src/services/ai-detection.ts. Implement heuristics: sentence length variance, vocabulary diversity, perplexity estimation. Create POST /verify/ai-detection endpoint returning {passed, ai_probability, human_probability}.

- [ ] **Fact Check Service**: Create src/services/fact-check.ts. Use Claude API to extract claims, Brave Search to find sources, Claude to verify. Create POST /verify/facts endpoint returning {passed, claims_found, claims_verified, details[]}.

- [ ] **Full Verification Endpoint**: Create POST /verify/full that runs plagiarism, AI detection, and fact checks in parallel using Promise.all(). Return combined report with overall pass/fail.

- [ ] **Humanizer Service**: Create src/services/humanizer.ts. Use Claude to paraphrase content with human-like style. Run AI detection on result. Create POST /humanize returning {original_ai_score, humanized_content, new_ai_score, passed}.

- [ ] **Error Handling**: Add input validation (max 50000 chars), try-catch blocks, proper HTTP status codes (400, 402, 500), request logging with timestamps.

- [ ] **Documentation**: Create README.md with setup instructions, API docs, curl examples. Create .env.example with WALLET_PRIVATE_KEY, PORT, ANTHROPIC_API_KEY, BRAVE_API_KEY.

- [ ] **Docker Setup**: Create Dockerfile (node:20-alpine base). Create docker-compose.yml with environment variables. Add healthcheck.

- [ ] **Client Example**: Create examples/client.ts showing how to make X402 payments to the API using fetch and viem for signing.
