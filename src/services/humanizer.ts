/**
 * Content humanization service
 * Rewrites AI-generated content to appear more human-like
 */

import { checkAIDetection } from './ai-detection.js';

interface HumanizeResult {
  originalAiScore: number;
  humanizedContent: string;
  newAiScore: number;
  passed: boolean;
}

const STYLE_PROMPTS: Record<string, string> = {
  casual: `Rewrite this text in a casual, conversational tone. Use contractions, informal words, and vary sentence length. Add some personality. Don't change the meaning.`,
  
  formal: `Rewrite this text in a professional but natural tone. Vary sentence structure, use specific examples, and avoid repetitive phrasing. Don't change the meaning.`,
  
  academic: `Rewrite this text for an academic audience. Use varied vocabulary, complex sentence structures, and maintain scholarly tone while being engaging. Don't change the meaning.`
};

export async function humanizeContent(content: string, style: string = 'casual'): Promise<HumanizeResult> {
  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  
  // Get original AI score
  const originalResult = await checkAIDetection(content);
  const originalAiScore = originalResult.aiProbability;
  
  if (!ANTHROPIC_API_KEY) {
    // Without API key, return original with warning
    console.warn('ANTHROPIC_API_KEY not set, cannot humanize content');
    return {
      originalAiScore,
      humanizedContent: content,
      newAiScore: originalAiScore,
      passed: false
    };
  }
  
  const stylePrompt = STYLE_PROMPTS[style] || STYLE_PROMPTS.casual;
  
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 4096,
        messages: [{
          role: 'user',
          content: `${stylePrompt}\n\nOriginal text:\n${content}\n\nRewritten text:`
        }]
      })
    });
    clearTimeout(timeout);
    
    if (!response.ok) {
      const error = await response.text();
      console.error('Anthropic API error:', error);
      return {
        originalAiScore,
        humanizedContent: content,
        newAiScore: originalAiScore,
        passed: false
      };
    }
    
    const data = await response.json();
    const humanizedContent = data.content?.[0]?.text || content;
    
    // Check the new AI score
    const newResult = await checkAIDetection(humanizedContent);
    const newAiScore = newResult.aiProbability;
    
    return {
      originalAiScore,
      humanizedContent,
      newAiScore,
      passed: newAiScore < 60
    };
    
  } catch (error) {
    console.error('Humanize error:', error);
    return {
      originalAiScore,
      humanizedContent: content,
      newAiScore: originalAiScore,
      passed: false
    };
  }
}
