// Next.js reads the nonce from the policy on the incoming request and stamps it
// on its own scripts. Setting the policy only on the response blocks them all.
export function withCspRequestHeaders(headers: Headers, nonce: string): Headers {
  const requestHeaders = new Headers(headers)
  requestHeaders.set("x-nonce", nonce)
  requestHeaders.set("Content-Security-Policy", buildCsp(nonce))
  return requestHeaders
}

export function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    // No nonce here: a nonce makes browsers ignore 'unsafe-inline', which blocks
    // the style attributes React renders (progress bar widths).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.pexels.com https://*.supabase.co",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ")
}
