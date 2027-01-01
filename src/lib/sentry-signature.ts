export type SignatureCheck = "ok" | "invalid" | "unconfigured"

const HEX_SHA256 = /^[0-9a-f]{64}$/i

// Sentry signs the raw request body with the integration's client secret (HMAC-SHA256, hex).
export async function checkSentrySignature(
  rawBody: string,
  signature: string | null,
  secret: string | undefined,
): Promise<SignatureCheck> {
  if (!secret) return "unconfigured"
  if (!signature || !HEX_SHA256.test(signature)) return "invalid"

  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  )
  const expected = Uint8Array.from(signature.match(/../g) ?? [], (pair) => parseInt(pair, 16))
  // subtle.verify compares in constant time.
  const matches = await crypto.subtle.verify("HMAC", key, expected, encoder.encode(rawBody))
  return matches ? "ok" : "invalid"
}
