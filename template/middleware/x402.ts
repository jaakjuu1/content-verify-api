/**
 * X402 Payment Middleware
 * Implements HTTP 402 Payment Required protocol.
 *
 * When no X-Payment header is present, returns 402 with payment requirements.
 * When header is present, accepts the payment (testnet — add real verification for production).
 */

import { Request, Response, NextFunction } from 'express';

export interface PaymentConfig {
  price: string;  // Price in USDC smallest units (6 decimals)
  walletAddress: string;
  network: 'base-sepolia' | 'base-mainnet';
}

export function paymentRequired(config: PaymentConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const paymentHeader = req.headers['x-payment'] as string;

    // No payment header — return 402 with pricing
    if (!paymentHeader) {
      return res.status(402).json({
        error: 'Payment Required',
        x402Version: '1',
        accepts: [{
          scheme: 'exact',
          network: config.network,
          maxAmountRequired: config.price,
          resource: req.path,
          description: 'X402 Service',
          mimeType: 'application/json',
          payTo: config.walletAddress,
          maxTimeoutSeconds: 60,
          asset: 'USDC',
        }],
      });
    }

    try {
      // TODO: Verify payment signature for production
      // const isValid = await facilitator.verify(paymentHeader);
      console.log('Payment received:', paymentHeader.slice(0, 50) + '...');
      next();
    } catch (error) {
      console.error('Payment verification error:', error);
      res.status(402).json({
        error: 'Payment verification failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };
}
