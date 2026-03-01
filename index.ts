import express, { Request, Response, NextFunction } from 'express';
import { paymentRequired } from './middleware/x402.js';

// Services
import { checkPlagiarism } from './services/plagiarism.js';
import { detectAI } from './services/ai-detection.js';
import { checkFacts } from './services/fact-check.js';
import { humanizeContent } from './services/humanizer.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 3000;
const NETWORK = (process.env.NETWORK || 'base-sepolia') as 'base-sepolia' | 'base-mainnet';
const WALLET_ADDRESS = process.env.WALLET_ADDRESS || '0x0000000000000000000000000000000000000000';

// Pricing in USDC smallest units (6 decimals)
const PRICES = {
  plagiarism: '10000',      // 0.01 USDC
  aiDetection: '20000',     // 0.02 USDC
  facts: '30000',           // 0.03 USDC
  full: '50000',            // 0.05 USDC
  humanize: '100000',       // 0.10 USDC
};

// Health check (free)
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    network: NETWORK,
    wallet: WALLET_ADDRESS,
    timestamp: new Date().toISOString()
  });
});

// Plagiarism check
app.post('/verify/plagiarism',
  paymentRequired({ price: PRICES.plagiarism, walletAddress: WALLET_ADDRESS, network: NETWORK }),
  async (req: Request, res: Response) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required' });
      }
      if (content.length > 50000) {
        return res.status(400).json({ error: 'Content too long (max 50000 chars)' });
      }
      
      const result = await checkPlagiarism(content);
      res.json(result);
    } catch (error) {
      console.error('Plagiarism check error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// AI Detection check
app.post('/verify/ai-detection',
  paymentRequired({ price: PRICES.aiDetection, walletAddress: WALLET_ADDRESS, network: NETWORK }),
  async (req: Request, res: Response) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required' });
      }
      
      const result = await detectAI(content);
      res.json(result);
    } catch (error) {
      console.error('AI detection error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Fact check
app.post('/verify/facts',
  paymentRequired({ price: PRICES.facts, walletAddress: WALLET_ADDRESS, network: NETWORK }),
  async (req: Request, res: Response) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required' });
      }
      
      const result = await checkFacts(content);
      res.json(result);
    } catch (error) {
      console.error('Fact check error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Full verification (all checks)
app.post('/verify/full',
  paymentRequired({ price: PRICES.full, walletAddress: WALLET_ADDRESS, network: NETWORK }),
  async (req: Request, res: Response) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required' });
      }

      // Run all checks in parallel — don't let one failure kill the whole request
      const [plagiarismResult, aiDetectionResult, factsResult] = await Promise.allSettled([
        checkPlagiarism(content),
        detectAI(content),
        checkFacts(content)
      ]);

      const warnings: string[] = [];

      const plagiarism = plagiarismResult.status === 'fulfilled'
        ? plagiarismResult.value
        : { passed: true, warnings: [], error: 'Plagiarism check unavailable' };
      const aiDetection = aiDetectionResult.status === 'fulfilled'
        ? aiDetectionResult.value
        : { passed: true, warnings: [], error: 'AI detection unavailable' };
      const facts = factsResult.status === 'fulfilled'
        ? factsResult.value
        : { passed: true, warnings: [], error: 'Fact check unavailable' };

      if (plagiarismResult.status === 'rejected') {
        warnings.push(`Plagiarism check failed: ${plagiarismResult.reason instanceof Error ? plagiarismResult.reason.message : 'unknown error'}`);
      }
      if (aiDetectionResult.status === 'rejected') {
        warnings.push(`AI detection failed: ${aiDetectionResult.reason instanceof Error ? aiDetectionResult.reason.message : 'unknown error'}`);
      }
      if (factsResult.status === 'rejected') {
        warnings.push(`Fact check failed: ${factsResult.reason instanceof Error ? factsResult.reason.message : 'unknown error'}`);
      }

      // Only count results from checks that actually ran
      const passed = (plagiarismResult.status !== 'fulfilled' || plagiarism.passed)
        && (aiDetectionResult.status !== 'fulfilled' || aiDetection.passed)
        && (factsResult.status !== 'fulfilled' || facts.passed);

      res.json({
        passed,
        warnings,
        plagiarism,
        aiDetection,
        facts
      });
    } catch (error) {
      console.error('Full verification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Humanize content
app.post('/humanize',
  paymentRequired({ price: PRICES.humanize, walletAddress: WALLET_ADDRESS, network: NETWORK }),
  async (req: Request, res: Response) => {
    try {
      const { content, style } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required' });
      }
      
      const result = await humanizeContent(content, style || 'casual');
      res.json(result);
    } catch (error) {
      console.error('Humanize error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`ContentVerify API running on port ${PORT}`);
  console.log(`Network: ${NETWORK}`);
  console.log(`Wallet: ${WALLET_ADDRESS}`);
  console.log(`\nEndpoints:`);
  console.log(`  GET  /health           - Free health check`);
  console.log(`  POST /verify/plagiarism   - 0.01 USDC`);
  console.log(`  POST /verify/ai-detection - 0.02 USDC`);
  console.log(`  POST /verify/facts        - 0.03 USDC`);
  console.log(`  POST /verify/full         - 0.05 USDC`);
  console.log(`  POST /humanize            - 0.10 USDC`);
});
