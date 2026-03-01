/**
 * MCP (Model Context Protocol) Server Manifest
 * Describes all endpoints as tools that AI agents can auto-discover.
 */

export const mcpManifest = {
  schema_version: '1.0',
  name: 'content-verify',
  description: 'X402-powered content verification API. Checks plagiarism, AI detection, facts, and humanizes content. Pay with USDC on Base.',
  url: 'https://verify.jaakkola.xyz',
  payment: {
    protocol: 'x402',
    network: 'base-sepolia',
    asset: 'USDC',
  },
  tools: [
    {
      name: 'check_plagiarism',
      description: 'Check text content for plagiarism against web sources. Uses semantic similarity (v2) or Jaccard word-overlap (v1 fallback). Returns similarity scores and matched sources.',
      endpoint: '/verify/plagiarism',
      method: 'POST',
      pricing: { amount: '0.01', currency: 'USDC' },
      inputSchema: {
        type: 'object',
        required: ['content'],
        properties: {
          content: {
            type: 'string',
            description: 'Text content to check for plagiarism (max 50,000 characters)',
            maxLength: 50000,
          },
        },
      },
      outputSchema: {
        type: 'object',
        properties: {
          passed: { type: 'boolean', description: 'Whether the content passed the plagiarism check' },
          overallScore: { type: 'number', description: 'Plagiarism score 0-100 (higher = more plagiarized)' },
          threshold: { type: 'number' },
          method: { type: 'string', enum: ['semantic-v2', 'jaccard-v1'] },
          chunks: { type: 'array', description: 'Per-chunk similarity results with matched sources' },
        },
      },
    },
    {
      name: 'detect_ai',
      description: 'Detect whether text was AI-generated using multi-signal analysis. Combines 6+ statistical signals (sentence variance, vocabulary diversity, burstiness, repetition, transitions, perplexity proxy). Returns 0-100 score (0=human, 100=AI).',
      endpoint: '/verify/ai-detection',
      method: 'POST',
      pricing: { amount: '0.02', currency: 'USDC' },
      inputSchema: {
        type: 'object',
        required: ['content'],
        properties: {
          content: {
            type: 'string',
            description: 'Text content to analyze for AI generation',
          },
        },
      },
      outputSchema: {
        type: 'object',
        properties: {
          passed: { type: 'boolean', description: 'Whether the content appears human-written' },
          overallScore: { type: 'number', description: 'AI score 0-100 (0=human, 100=AI)' },
          confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
          signals: { type: 'object', description: 'Individual signal scores' },
        },
      },
    },
    {
      name: 'check_facts',
      description: 'Extract and verify factual claims from text content. Uses Brave Search to find sources and Claude to verify claims. Returns per-claim verification with sources and corrections.',
      endpoint: '/verify/facts',
      method: 'POST',
      pricing: { amount: '0.03', currency: 'USDC' },
      inputSchema: {
        type: 'object',
        required: ['content'],
        properties: {
          content: {
            type: 'string',
            description: 'Text content containing factual claims to verify',
          },
        },
      },
      outputSchema: {
        type: 'object',
        properties: {
          passed: { type: 'boolean' },
          claimsFound: { type: 'number' },
          claimsVerified: { type: 'number' },
          claimsFailed: { type: 'number' },
          details: { type: 'array', description: 'Per-claim verification results' },
        },
      },
    },
    {
      name: 'verify_full',
      description: 'Run all verification checks at once: plagiarism detection, AI detection, and fact checking. Runs checks in parallel. Individual failures do not block other checks.',
      endpoint: '/verify/full',
      method: 'POST',
      pricing: { amount: '0.05', currency: 'USDC' },
      inputSchema: {
        type: 'object',
        required: ['content'],
        properties: {
          content: {
            type: 'string',
            description: 'Text content to verify with all checks',
          },
        },
      },
      outputSchema: {
        type: 'object',
        properties: {
          passed: { type: 'boolean' },
          plagiarism: { type: 'object' },
          aiDetection: { type: 'object' },
          facts: { type: 'object' },
        },
      },
    },
    {
      name: 'humanize_content',
      description: 'Rewrite AI-generated content to pass AI detection. Supports casual, formal, and academic writing styles. Returns original score, humanized text, and new score.',
      endpoint: '/humanize',
      method: 'POST',
      pricing: { amount: '0.10', currency: 'USDC' },
      inputSchema: {
        type: 'object',
        required: ['content'],
        properties: {
          content: {
            type: 'string',
            description: 'AI-generated text to humanize',
          },
          style: {
            type: 'string',
            enum: ['casual', 'formal', 'academic'],
            description: 'Writing style for the output (default: casual)',
          },
        },
      },
      outputSchema: {
        type: 'object',
        properties: {
          originalAiScore: { type: 'number' },
          humanizedContent: { type: 'string' },
          newAiScore: { type: 'number' },
          passed: { type: 'boolean' },
        },
      },
    },
  ],
};
