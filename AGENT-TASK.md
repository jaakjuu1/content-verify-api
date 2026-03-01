# Task: ContentVerify → Agent Economy Reference Implementation

Transform this X402-powered API from a proof-of-concept into a polished reference implementation that can serve as a template for all future agent economy services.

## Context
- This is an Express.js API running on Hetzner at verify.jaakkola.xyz (port 4402)
- It has 5 paid endpoints (plagiarism, ai-detection, facts, full, humanize) using X402 micropayments
- Currently on base-sepolia (testnet). Services work with API keys (Brave, OpenAI, Anthropic, GPTZero)
- The X402 middleware currently accepts any payment header (no real verification)

## What to Build (in order)

### 1. OpenAPI Spec + Auto-generated Docs
- Create `openapi.yaml` at project root with full API spec (all endpoints, schemas, examples)
- Add `swagger-ui-express` to serve interactive docs at `GET /docs`
- Include X402 payment flow in the spec (402 response schema, X-Payment header)

### 2. Landing Page
- Add `GET /` route that serves a clean HTML landing page (inline, no build step)
- Content: what ContentVerify does, pricing table, endpoint list, link to /docs
- Include a "Try it" section showing curl examples
- Include X402 payment flow diagram (text-based)
- Design: dark theme, clean, developer-focused. Use Tailwind CDN.
- All content in English (this is for the global agent economy)

### 3. MCP Server Manifest
- Add `GET /.well-known/mcp.json` endpoint
- Return MCP-compatible tool manifest describing all endpoints
- Each tool: name, description, inputSchema (JSON Schema), pricing
- This lets AI agents auto-discover the service

### 4. Usage Analytics
- Create `services/analytics.ts`
- Track per-endpoint: request count, success/failure, response time, payment amounts
- Store in a local SQLite file (`data/analytics.db`) using `better-sqlite3`
- Add `GET /admin/stats` endpoint (protected with a simple API key from env `ADMIN_API_KEY`)
- Return: total requests, revenue (USDC), per-endpoint breakdown, last 24h / 7d / 30d

### 5. Rate Limiting + Security
- Add `express-rate-limit`: 100 req/min per IP for paid endpoints, 10/min for free endpoints
- Add request size validation (already have 1mb limit, fine)
- Add CORS headers for browser-based agents
- Add `helmet` for security headers

### 6. Client SDK Example
- Create `examples/` directory
- `examples/node-client.ts` — TypeScript example using fetch + X402 payment
- `examples/python-client.py` — Python example using requests + X402 payment
- `examples/curl.sh` — curl examples for each endpoint
- Each example should be self-contained and runnable

### 7. X402 Template Boilerplate
- Create `template/` directory with a minimal X402 service template
- `template/README.md` — "How to build your own X402 agent service in 10 minutes"
- `template/index.ts` — minimal Express + X402 middleware + 1 example endpoint
- `template/middleware/x402.ts` — copy of our X402 middleware
- This is the "fork this" starting point for new services

### 8. Deploy Script
- Create `scripts/deploy.sh` that:
  - Builds TypeScript
  - Rsyncs to teppo-server:/home/clawdbot/apps/content-verify-api/
  - Restarts PM2 process (the PM2 process name is the one listening on port 4402)
  - Verifies health check
- DON'T change the port (4402) or any existing working configuration

## Rules
- Don't break existing endpoints — they must continue working
- Don't change the X402 middleware behavior (testnet, payment verification is TODO)
- Keep the existing test files working
- TypeScript strict mode
- All new files should have clear comments
- Update README.md to reflect all new features
- Use existing dependencies where possible, minimize new ones

## Definition of Done
- `GET /` shows landing page
- `GET /docs` shows Swagger UI
- `GET /.well-known/mcp.json` returns valid MCP manifest
- `GET /admin/stats` returns usage data (with ADMIN_API_KEY)
- `examples/` directory has working Node, Python, curl examples
- `template/` directory has boilerplate for new services
- All existing tests still pass
- `npm run build` succeeds
- README.md updated
- Everything committed and pushed to GitHub

When finished, run: `git add -A && git commit -m "Reference implementation: docs, landing, MCP, analytics, SDK examples, template" && git push`
