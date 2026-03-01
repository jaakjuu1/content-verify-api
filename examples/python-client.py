"""
ContentVerify API — Python Client Example

Usage:
    python examples/python-client.py

Requires: pip install requests

This demonstrates the X402 payment flow:
1. Send request without payment -> get 402 with pricing
2. Sign payment (stubbed here - use x402 SDK in production)
3. Resend with X-Payment header -> get result
"""

import json
import os
import requests

API_BASE = os.environ.get("API_URL", "https://verify.jaakkola.xyz")


def api_request(path: str, body: dict, payment_header: str | None = None) -> dict:
    """Send a request to the ContentVerify API."""
    headers = {"Content-Type": "application/json"}
    if payment_header:
        headers["X-Payment"] = payment_header

    resp = requests.post(f"{API_BASE}{path}", json=body, headers=headers)
    return {"status": resp.status_code, "data": resp.json()}


def main():
    print("ContentVerify API — Python Client Example\n")
    print(f"API: {API_BASE}\n")

    # Step 1: Health check
    print("--- Health Check ---")
    health = requests.get(f"{API_BASE}/health").json()
    print(json.dumps(health, indent=2))

    # Step 2: Request without payment (get pricing)
    print("\n--- Request without payment (402) ---")
    result = api_request("/verify/ai-detection", {
        "content": "The quick brown fox jumps over the lazy dog."
    })
    print(f"Status: {result['status']}")
    accepts = result["data"].get("accepts", [{}])
    if accepts:
        print(f"Payment info: {json.dumps(accepts[0], indent=2)}")

    # Step 3: Request with payment header
    # For testnet, any non-empty header is accepted.
    # In production, sign an actual USDC payment.
    print("\n--- Request with payment ---")
    result = api_request(
        "/verify/ai-detection",
        {"content": "The quick brown fox jumps over the lazy dog."},
        payment_header="testnet-payment-stub",
    )
    print(f"Status: {result['status']}")
    print(f"Result: {json.dumps(result['data'], indent=2)}")

    # Step 4: Plagiarism check
    print("\n--- Plagiarism Check ---")
    result = api_request(
        "/verify/plagiarism",
        {"content": "Original content that should not be plagiarized."},
        payment_header="testnet-payment-stub",
    )
    print(f"Result: {json.dumps(result['data'], indent=2)}")

    # Step 5: Fact check
    print("\n--- Fact Check ---")
    result = api_request(
        "/verify/facts",
        {"content": "The Eiffel Tower was built in 1889 in Paris, France."},
        payment_header="testnet-payment-stub",
    )
    print(f"Result: {json.dumps(result['data'], indent=2)}")


if __name__ == "__main__":
    main()
