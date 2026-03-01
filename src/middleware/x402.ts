/**
 * X402 Payment Middleware
 * Implements HTTP 402 Payment Required protocol
 */

import { Request, Response, NextFunction } from 'express';
import { facilitator } from '@coinbase/x402';

export interface PaymentConfig {
  price: string;  // Price in USDC smallest units (6 decimals)
  walletAddress: string;
  network: 'base-sepolia' | 'base-mainnet';
}

export function paymentRequired(config: PaymentConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const paymentHeader = req.headers['x-payment'] as string;
    
    // If no payment header, return 402 with payment requirements
    if (!paymentHeader) {
      return res.status(402).json({
        error: 'Payment Required',
        x402Version: '1',
        accepts: [{
          scheme: 'exact',
          network: config.network,
          maxAmountRequired: config.price,
          resource: req.path,
          description: 'Content verification service',
          mimeType: 'application/json',
          payTo: config.walletAddress,
          maxTimeoutSeconds: 60,
          asset: 'USDC',
          extra: {
            name: 'ContentVerify API',
            version: '1.0.0'
          }
        }]
      });
    }
    
    // Verify payment using facilitator (in production)
    // For MVP, we'll accept the payment header as-is
    // TODO: Implement full payment verification with CDP
    
    try {
      // In production, you would verify the payment signature here
      // const isValid = await facilitator.verify(paymentHeader);
      
      // For now, accept any payment header (testnet only!)
      console.log('Payment received:', paymentHeader.slice(0, 50) + '...');
      next();
    } catch (error) {
      console.error('Payment verification error:', error);
      res.status(402).json({
        error: 'Payment verification failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}
