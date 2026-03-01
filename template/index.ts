/**
 * X402 Service Template
 * Minimal Express server with X402 micropayment middleware.
 *
 * Usage:
 *   WALLET_ADDRESS=0x... npx tsx index.ts
 */

import express, { Request, Response, NextFunction } from 'express';
import { paymentRequired } from './middleware/x402.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 3000;
const NETWORK = (process.env.NETWORK || 'base-sepolia') as 'base-sepolia' | 'base-mainnet';
const WALLET = process.env.WALLET_ADDRESS || '0x0000000000000000000000000000000000000000';

// Free health check
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    network: NETWORK,
    wallet: WALLET,
    timestamp: new Date().toISOString(),
  });
});

// Example paid endpoint — 0.01 USDC
app.post('/api/example',
  paymentRequired({ price: '10000', walletAddress: WALLET, network: NETWORK }),
  async (req: Request, res: Response) => {
    try {
      const { input } = req.body;
      if (!input || typeof input !== 'string') {
        return res.status(400).json({ error: 'input is required' });
      }

      // --- Replace with your service logic ---
      const result = {
        processed: true,
        input: input.slice(0, 100),
        length: input.length,
        timestamp: new Date().toISOString(),
      };

      res.json(result);
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Error handler
app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`X402 Service running on port ${PORT}`);
  console.log(`Network: ${NETWORK}`);
  console.log(`Wallet: ${WALLET}`);
  console.log(`\nEndpoints:`);
  console.log(`  GET  /health       - Free`);
  console.log(`  POST /api/example  - 0.01 USDC`);
});
