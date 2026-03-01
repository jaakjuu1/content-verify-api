# X402 Service Template

Build your own X402-powered agent service in 10 minutes.

## What You Get

- Express.js server with X402 payment middleware
- One example paid endpoint (`POST /api/example`)
- Health check endpoint (`GET /health`)
- TypeScript, strict mode
- Ready to deploy

## Quick Start

```bash
# Copy this template
cp -r template/ my-x402-service/
cd my-x402-service/

# Install dependencies
npm init -y
npm install express @coinbase/x402 tsx typescript @types/express @types/node

# Configure
export WALLET_ADDRESS=0xYourWalletAddress
export NETWORK=base-sepolia
export PORT=3000

# Run
npx tsx index.ts
```

## Add Your Own Endpoint

1. Open `index.ts`
2. Add a new route with `paymentRequired()` middleware:

```typescript
app.post('/api/my-service',
  paymentRequired({ price: '50000', walletAddress: WALLET, network: NETWORK }),
  async (req, res) => {
    const { input } = req.body;
    // Your service logic here
    const result = await doSomething(input);
    res.json({ result });
  }
);
```

3. Set the price in USDC smallest units (6 decimals):
   - `'10000'` = 0.01 USDC
   - `'100000'` = 0.10 USDC
   - `'1000000'` = 1.00 USDC

## Deploy

```bash
# Build TypeScript
npx tsc

# Run with Node
node dist/index.js

# Or use PM2
pm2 start dist/index.js --name my-service
```

## Going to Production

1. Change `NETWORK` to `base-mainnet`
2. Implement proper payment verification in `middleware/x402.ts`
3. Add rate limiting, helmet, CORS
4. Set up monitoring and logging

## Learn More

- [X402 Protocol](https://x402.org)
- [ContentVerify API](https://verify.jaakkola.xyz) — reference implementation
- [@coinbase/x402](https://www.npmjs.com/package/@coinbase/x402) — payment SDK
