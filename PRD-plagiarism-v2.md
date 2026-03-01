# Plagiarism Detection Service v2

Upgrade the plagiarism detection from basic Jaccard similarity to production-quality semantic similarity with embeddings.

## Current State
- Uses Brave Search to find similar content
- Jaccard word-overlap similarity (primitive)
- Misses paraphrased content and LLM rewrites

## Target State
- Semantic similarity using OpenAI embeddings
- Chunked content analysis for long texts
- Source URL verification
- Confidence scoring with detailed reports

## Tech Stack
- OpenAI text-embedding-3-small (cheap, good quality)
- Cosine similarity for vector comparison
- Brave Search for source discovery
- PostgreSQL + pgvector for optional content indexing (future)

## Architecture

```
Input Text
    ↓
[Chunk into segments ~500 chars]
    ↓
[Generate embeddings for each chunk]
    ↓
[Search web for key phrases]
    ↓
[Fetch & embed search results]
    ↓
[Compare embeddings - cosine similarity]
    ↓
[Return matches with similarity scores]
```

## API Response Format

```json
{
  "passed": true,
  "overallScore": 15,
  "method": "semantic-v2",
  "chunks": [
    {
      "text": "First 100 chars of chunk...",
      "highestSimilarity": 0.82,
      "matches": [
        {
          "sourceUrl": "https://...",
          "sourceText": "Matching text from source...",
          "similarity": 0.82,
          "matchType": "semantic"
        }
      ]
    }
  ],
  "summary": {
    "chunksAnalyzed": 5,
    "chunksWithMatches": 1,
    "uniqueSources": 3
  }
}
```

## Environment Variables
- OPENAI_API_KEY - For embeddings
- BRAVE_API_KEY - For web search

## Cost Estimate
- Embeddings: ~$0.00002 per 1K tokens
- Brave Search: ~$0.001 per query
- Total per check: ~$0.003-0.005 (well under 0.01 USDC price)

---

## Tasks

- [ ] **Create embedding utility**: Create `src/utils/embeddings.ts` with function `generateEmbedding(text: string): Promise<number[]>` using OpenAI text-embedding-3-small model. Handle errors gracefully. Add retry logic with exponential backoff.

- [ ] **Create text chunker**: Create `src/utils/chunker.ts` with function `chunkText(text: string, maxChars: number = 500): string[]` that splits text into overlapping chunks at sentence boundaries. Overlap should be ~50 chars to catch cross-boundary matches.

- [ ] **Create similarity calculator**: Create `src/utils/similarity.ts` with function `cosineSimilarity(a: number[], b: number[]): number` that calculates cosine similarity between two embedding vectors. Return value 0-1.

- [ ] **Create web content fetcher**: Create `src/utils/fetcher.ts` with function `fetchAndExtract(url: string): Promise<string>` that fetches a URL and extracts main text content. Use cheerio or similar. Handle timeouts (5s max). Return empty string on failure.

- [ ] **Refactor plagiarism service**: Rewrite `src/services/plagiarism.ts` to use the new utilities. Flow: chunk input → search key phrases with Brave → fetch top 3 results per phrase → embed all content → compare with cosine similarity → aggregate results.

- [ ] **Add detailed response format**: Update plagiarism service to return the new response format with chunks, matches, and summary. Include `method: "semantic-v2"` to distinguish from v1.

- [ ] **Add similarity threshold config**: Add configurable threshold (default 0.75) for what counts as a "match". Scores above threshold are flagged. Add to response.

- [ ] **Add caching for embeddings**: Create simple in-memory cache (Map) for embeddings of fetched URLs to avoid re-embedding same sources across requests. Cache key = URL, TTL = 1 hour.

- [ ] **Update tests**: Create `src/services/plagiarism.test.ts` with test cases: original content (should pass), copied Wikipedia paragraph (should fail), paraphrased content (should detect), mixed original+copied (should flag copied parts).

- [ ] **Update README**: Document the new plagiarism detection method, response format, and accuracy improvements in README.md.

- [ ] **Fallback to v1**: If OPENAI_API_KEY is not set, fall back to the original Jaccard-based method with `method: "jaccard-v1"` in response.

- [ ] **Error handling**: Add proper error handling for: OpenAI API failures, Brave API failures, fetch timeouts. Return partial results when possible rather than failing completely.
