#!/usr/bin/env bash
# ContentVerify API — curl Examples
#
# Usage:
#   bash examples/curl.sh
#
# Set API_URL to override the default endpoint:
#   API_URL=http://localhost:4402 bash examples/curl.sh

API="${API_URL:-https://verify.jaakkola.xyz}"

echo "=== ContentVerify API — curl Examples ==="
echo "API: $API"
echo ""

# Health check (free)
echo "--- Health Check ---"
curl -s "$API/health" | python3 -m json.tool 2>/dev/null || curl -s "$API/health"
echo ""
echo ""

# AI Detection — without payment (get 402 pricing)
echo "--- AI Detection: 402 Payment Required ---"
curl -s -X POST "$API/verify/ai-detection" \
  -H "Content-Type: application/json" \
  -d '{"content": "The quick brown fox jumps over the lazy dog."}' \
  | python3 -m json.tool 2>/dev/null || echo "(raw response above)"
echo ""
echo ""

# AI Detection — with payment header (testnet)
echo "--- AI Detection: With Payment ---"
curl -s -X POST "$API/verify/ai-detection" \
  -H "Content-Type: application/json" \
  -H "X-Payment: testnet-payment-stub" \
  -d '{"content": "The quick brown fox jumps over the lazy dog."}' \
  | python3 -m json.tool 2>/dev/null || echo "(raw response above)"
echo ""
echo ""

# Plagiarism check
echo "--- Plagiarism Check ---"
curl -s -X POST "$API/verify/plagiarism" \
  -H "Content-Type: application/json" \
  -H "X-Payment: testnet-payment-stub" \
  -d '{"content": "Original content that should not match any existing web source."}' \
  | python3 -m json.tool 2>/dev/null || echo "(raw response above)"
echo ""
echo ""

# Fact check
echo "--- Fact Check ---"
curl -s -X POST "$API/verify/facts" \
  -H "Content-Type: application/json" \
  -H "X-Payment: testnet-payment-stub" \
  -d '{"content": "The Eiffel Tower was built in 1889 in Paris, France."}' \
  | python3 -m json.tool 2>/dev/null || echo "(raw response above)"
echo ""
echo ""

# Full verification
echo "--- Full Verification ---"
curl -s -X POST "$API/verify/full" \
  -H "Content-Type: application/json" \
  -H "X-Payment: testnet-payment-stub" \
  -d '{"content": "The Eiffel Tower was built in 1889 in Paris, France."}' \
  | python3 -m json.tool 2>/dev/null || echo "(raw response above)"
echo ""
echo ""

# Humanize
echo "--- Humanize Content ---"
curl -s -X POST "$API/humanize" \
  -H "Content-Type: application/json" \
  -H "X-Payment: testnet-payment-stub" \
  -d '{"content": "AI-generated text to rewrite.", "style": "casual"}' \
  | python3 -m json.tool 2>/dev/null || echo "(raw response above)"
echo ""
